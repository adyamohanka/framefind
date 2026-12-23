import { status, find, relevance } from './backend.js';
import { illustrate, stage } from './illustration.js';
import { COLOURS, TONES, FINISHES, SHAPES, FITS, BUILDS, RIMS, MATERIALS, CATEGORIES, GENDERS } from './src/core/vocab.js';

const $ = (id) => document.getElementById(id);
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const plural = (n, w) => `${n.toLocaleString('en-IN')} ${w}${n === 1 ? '' : 's'}`;
const noFilters = () => ({ maxPrice: null, shapes: [], colours: [], sizes: [] });

const EXAMPLES = [
  'Translucent warm-pink frames, kind of between round and square, for a wide face, under ₹2,500',
  'Gold aviator for a wide face',
  'Tortoise panto, not metal, under 2.5k',
  'Clear square frames for a round face',
];
const state = { intent: null, filters: noFilters(), limit: 12, data: null, seq: 0, searched: false };

// ---- searching ------------------------------------------------------------
async function run(request, { keepLimit } = {}) {
  const seq = ++state.seq;
  if (!keepLimit) state.limit = 12;
  $('results').setAttribute('aria-busy', 'true');
  try {
    const data = await find({ ...request, filters: state.filters, limit: state.searched ? state.limit : 60 });
    if (seq !== state.seq) return;
    state.data = data; state.intent = data.intent;
    render();
  } catch {
    if (seq !== state.seq) return;
    setStatus('unavailable', 'Data unavailable');
    $('summary').innerHTML = ''; $('filters').innerHTML = '';
    setStars([]); $('list').innerHTML = `<div class="empty"><h2>The search server isn’t responding.</h2><p>Check that <code>npm start</code> is still running, then try again.</p><button class="ghost" data-act="retry">Try again</button></div>`;
  } finally { if (seq === state.seq) $('results').removeAttribute('aria-busy'); }
}
const searchText = (q) => {
  state.filters = noFilters(); state.searched = !!q.trim(); document.body.classList.toggle('searched', state.searched);
  const url = new URL(location.href); if (q.trim()) url.searchParams.set('q', q); else url.searchParams.delete('q');
  history.replaceState(null, '', url);
  return run({ query: q });
};
const again = (opts) => run({ intent: state.intent }, opts);

function setStatus(kind, text) { $('status').dataset.kind = kind; $('status').textContent = text; }

// ---- intent panel ---------------------------------------------------------
const select = (id, dict, value, label) => `<select id="${id}" aria-label="${label}">${value ? '' : `<option value="">Add</option>`}${Object.entries(dict).map(([k, v]) => `<option value="${k}"${k === value ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
const chip = (id, dict, value, label, dot) => `<span class="chip">${dot ?? ''}${select(id, dict, value, label)}<button type="button" data-drop="${id}" aria-label="Remove ${h(dict[value] ?? value)}">×</button></span>`;
const adder = (id, dict, label) => `<span class="chip add">${select(id, dict, null, label)}</span>`;
const tag = (id, text) => `<span class="chip fixed"><span>${h(text)}</span><button type="button" data-drop="${id}" aria-label="Remove ${h(text)}">×</button></span>`;
const row = (name, body) => `<div class="row"><h3>${name}</h3><div class="chips">${body}</div></div>`;
const without = (dict, used) => Object.fromEntries(Object.entries(dict).filter(([k]) => !used.includes(k)));

function renderIntent() {
  const it = state.intent, focus = document.activeElement?.id;
  const list = (key, dict, label) => it[key].map((v, i) => chip(`${key}.${i}`, dict, v, label, key === 'colours' ? `<i class="dot" data-c="${h(v)}"></i>` : '')).join('') + adder(`${key}.+`, without(dict, it[key]), `Add ${label.toLowerCase()}`);
  const one = (key, dict, label) => (it[key] ? chip(key, dict, it[key], label) : adder(key, dict, `Add ${label.toLowerCase()}`));
  const money = (k, label) => `<label class="money"><span>${label}</span><b>₹</b><input id="budget.${k}" inputmode="numeric" pattern="[0-9]*" value="${it.budget[k] ?? ''}" placeholder="any"></label>`;
  const more = [
    it.reference && tag('reference', `Like ${it.reference}`), it.fitRange && tag('fitRange', `Frame ${it.fitRange.min}–${it.fitRange.max} mm wide`), it.build && tag('build', BUILDS[it.build]),
    ...it.materials.map((v, i) => tag(`materials.${i}`, MATERIALS[v] ?? v)), ...it.rims.map((v, i) => tag(`rims.${i}`, RIMS[v] ?? v)),
    it.category && tag('category', CATEGORIES[it.category] ?? it.category), it.gender && tag('gender', GENDERS[it.gender] ?? it.gender),
    ...it.brands.map((v, i) => tag(`brands.${i}`, v)), it.productId && tag('productId', it.productId), it.faceShape && tag('faceShape', `${it.faceShape} face`),
    ...it.keywords.map((v, i) => tag(`keywords.${i}`, `“${v}”`)),
    ...Object.entries(it.exclude).flatMap(([k, l]) => l.map((v, i) => tag(`exclude.${k}.${i}`, `Not ${({ ...COLOURS, ...SHAPES, ...MATERIALS, ...RIMS, ...FINISHES }[v] ?? v).toLowerCase()}`))),
  ].filter(Boolean).join('');
  const blend = it.shapes.length === 2 ? `<button type="button" class="toggle" id="blend" aria-pressed="${it.shapeMode === 'blend'}">${it.shapeMode === 'blend' ? 'A blend of the two' : 'Either one'}</button>` : '';

  $('intent').innerHTML = `<details open><summary><h2>${state.searched ? 'What we understood' : 'Your preferences'}</h2></summary><div class="rows">
    ${row('Colour', list('colours', COLOURS, 'Colour'))}
    ${row('Shade', list('tones', TONES, 'Shade'))}
    ${row('Transparency', one('finish', FINISHES, 'Transparency'))}
    ${row('Shape', list('shapes', SHAPES, 'Shape') + blend)}
    ${row('Budget', money('min', 'From') + money('max', 'Up to'))}
    ${row('Fits a face that is', one('fit', FITS, 'Fit'))}
    ${more ? row('Also noticed', more) : ''}</div>
    ${it.corrections?.length ? `<p class="aside">Read ${it.corrections.map(([a, b]) => `“${h(a)}” as “${h(b)}”`).join(', ')}.</p>` : ''}
    ${it.unused?.length ? `<p class="aside">Not used: ${it.unused.map((w) => `“${h(w)}”`).join(', ')}. Nothing in this catalogue’s fields matches.</p>` : ''}
  </details>`;
  if (matchMedia('(max-width: 900px)').matches && !state.searched) $('intent').firstElementChild.open = false;
  if (focus && $('intent').querySelector(`[id="${CSS.escape(focus)}"]`)) document.getElementById(focus)?.focus();
}
function setIntent(id, value) {
  const it = structuredClone(state.intent), path = id.split('.');
  if (path[0] === 'budget') {
    const n = parseInt(String(value).replace(/\D/g, ''), 10);
    it.budget[path[1]] = Number.isFinite(n) ? n : null;
  } else if (path[0] === 'exclude') it.exclude[path[1]].splice(+path[2], 1);
  else if (path.length === 2) {
    const l = it[path[0]];
    if (path[1] === '+') l.push(value); else if (value) l[+path[1]] = value; else l.splice(+path[1], 1);
    if (path[0] === 'shapes' && l.length !== 2) it.shapeMode = 'any';
  } else it[id] = value || null;
  state.intent = it; again();
}
$('intent').addEventListener('change', (e) => { if (e.target.id) setIntent(e.target.id, e.target.value); });
$('intent').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'blend') { state.intent.shapeMode = state.intent.shapeMode === 'blend' ? 'any' : 'blend'; again(); } else if (b.dataset.drop) setIntent(b.dataset.drop, null);
});

// ---- filters --------------------------------------------------------------
function renderFilters() {
  const { facets } = state.data, f = state.filters, open = [...$('filters').querySelectorAll('details[open]')].map((d) => d.dataset.key), focus = document.activeElement?.id;
  const menu = (key, label, items) => `<details class="menu" data-key="${key}"${open.includes(key) ? ' open' : ''}><summary id="sum-${key}">${label}${f[key].length ? ` <b>${f[key].length}</b>` : ''}</summary><div class="pop">${items.length ? items.map((o) => `<label><input type="checkbox" id="f-${key}-${o.value}" data-key="${key}" value="${o.value}"${f[key].includes(o.value) ? ' checked' : ''}><span>${o.label}</span><small>${o.count}</small></label>`).join('') : '<p>Nothing to filter by here.</p>'}</div></details>`;
  const { price } = facets, step = 50, lo = price && Math.floor(price.min / step) * step, hi = price && Math.ceil(price.max / step) * step;
  const now = f.maxPrice ? Math.min(f.maxPrice, hi) : hi;
  $('filters').innerHTML = `<span class="lead">Filter</span>
    ${menu('shapes', 'Shape', facets.shapes)}${menu('colours', 'Colour', facets.colours)}${menu('sizes', 'Size', facets.sizes)}
    ${price && hi > lo ? `<label class="range"><span>Up to <output id="priceOut">${rupees(now)}</output></span><input type="range" id="price" min="${lo}" max="${hi}" step="${step}" value="${now}" aria-label="Highest price"></label>` : ''}
    ${f.maxPrice || f.shapes.length || f.colours.length || f.sizes.length ? '<button type="button" class="link" data-act="clear">Clear all</button>' : ''}`;
  if (focus && $('filters').querySelector(`[id="${CSS.escape(focus)}"]`)) document.getElementById(focus)?.focus();
}
$('filters').addEventListener('input', (e) => { if (e.target.id === 'price') $('priceOut').textContent = rupees(e.target.value); });
$('filters').addEventListener('change', (e) => {
  const t = e.target, f = state.filters;
  if (t.id === 'price') f.maxPrice = +t.value >= +t.max ? null : +t.value;
  else f[t.dataset.key] = t.checked ? [...f[t.dataset.key], t.value] : f[t.dataset.key].filter((v) => v !== t.value);
  again();
});
document.addEventListener('click', (e) => document.querySelectorAll('.menu[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.menu[open]').forEach((d) => { d.open = false; d.querySelector('summary').focus(); }); });

// ---- results --------------------------------------------------------------
const MARK = { match: '✓', near: '≈', miss: '✕', unknown: '?' };
const SAY = { match: 'matches', near: 'close', miss: 'does not match', unknown: 'not listed' };
const tinted = (r) => ({ ...r, tint: /sun/i.test(r.listed.type ?? '') });
const cut = (r) => `<img class="cut" src="./renders/${encodeURIComponent(r.id)}.webp" alt="3D render of ${h(r.name)}, a fictional frame" draggable="false"><div class="fallback" hidden>${illustrate(tinted(r))}</div>`;
// A real product on the stage: its front photo, with the side photo waiting behind it.
const turntable = (r) => `<div class="turn" title="Drag to turn"><img class="front" src="${h(r.image)}" alt="${h(r.name)}, front" draggable="false" referrerpolicy="no-referrer"><div class="fallback" hidden>${illustrate(tinted(r))}</div>${r.imageSide ? `<img class="side" src="${h(r.imageSide)}" alt="${h(r.name)}, side" draggable="false" referrerpolicy="no-referrer">` : ''}</div>`;
const picture = (r, opts) => (r.demo ? cut(r) : r.image ? `<img src="${h(r.image)}" alt="${h(r.name)}" referrerpolicy="no-referrer"><div class="fallback" hidden>${illustrate(tinted(r), opts)}</div>` : illustrate(tinted(r), opts));

// ---- the stage: one big frame, on a colour taken from that frame ----------
const show = { list: [], at: 0, timer: null, paused: matchMedia('(prefers-reduced-motion: reduce)').matches };
function setStars(results) {
  // Before a search: one frame per colour. After: the top matches, best first.
  const seen = new Set();
  const list = state.searched ? results.slice(0, 6) : results.filter((r) => !seen.has(r.colours[0]) && seen.add(r.colours[0])).slice(0, 8);
  const same = list.map((r) => r.id).join() === show.list.map((r) => r.id).join();
  show.list = list; if (!same) show.at = 0;
  star(!same);
  if (list[0]) document.documentElement.style.setProperty('--band', stage(list[0])[1]);
}
// The 3D viewer loads only when a fictional demo frame is on the stage.
let viewer = null;
const stage3d = () => (viewer ??= import('./viewer3d.js').then((m) => m.createViewer($('spin'))));
function star(moved = true) {
  clearTimeout(show.timer);
  const r = show.list[show.at], box = $('star'), focus = document.activeElement?.id;
  if (!r) { box.innerHTML = $('left').innerHTML = $('right').innerHTML = $('next').innerHTML = ''; title(null); return; }
  const [a, b] = stage(r); $('stage').style.setProperty('--a', a); $('stage').style.setProperty('--b', b);
  if (moved && r.demo && viewer !== false) {
    box.querySelectorAll('.now').forEach((el) => el.remove());
    const token = r.id;
    stage3d().then((v) => v.show(tinted(r))).then(() => box.classList.add('live')).catch(() => { viewer = false; box.classList.remove('live'); if (show.list[show.at]?.id === token) star(); });
  } else if (moved) {
    box.classList.remove('live');
    box.querySelectorAll('.now').forEach((el) => { el.className = 'out'; setTimeout(() => el.remove(), 700); });
    box.insertAdjacentHTML('beforeend', `<div class="now">${!r.demo && r.image ? turntable(r) : picture(r, { hero: true })}</div>`);
    turned.goal = turned.at = 0; spinPhotos();
  }
  title(state.searched ? r.name : null);
  const fit = state.intent.fit;
  $('left').innerHTML = `<p class="kicker">${state.searched ? (r.full ? (show.at ? `Match ${show.at + 1}` : 'Best match') : understood() ? `Closest ${show.at + 1}` : 'Just browsing') : h(r.name)}</p><p>${h(state.searched ? r.why || r.caveats[0] || '' : [r.listed.shape, r.listed.colour, r.listed.material].filter(Boolean).join(', '))}</p>${r.demo ? '<small>Fictional product. Drag to spin it.</small>' : r.image ? `<small>Drag to ${r.imageSide ? 'see the side' : 'tilt it'}.</small>` : '<small>No photo. Illustration only.</small>'}`;
  $('dots').innerHTML = Object.entries(COLOURS).filter(([k]) => k !== 'multicolour').map(([k, v]) => `<button type="button" id="dot-${k}" data-colour="${k}" aria-pressed="${state.intent.colours.includes(k)}" aria-label="${v} frames" title="${v}"><i class="dot" data-c="${k}"></i></button>`).join('');
  $('right').innerHTML = `<p class="big">${r.price === null ? 'No price' : rupees(r.price)}</p><p class="lab" id="fitLab">Your size</p><div class="sizes" role="group" aria-labelledby="fitLab">${Object.entries(FITS).map(([k, v]) => `<button type="button" id="size-${k}" data-fit="${k}" aria-pressed="${fit === k}" aria-label="${v}" title="${v}">${{ narrow: 'N', medium: 'M', wide: 'W', 'extra-wide': 'XW' }[k]}</button>`).join('')}</div>`;
  const n = show.list[(show.at + 1) % show.list.length];
  $('next').innerHTML = show.list.length < 2 ? '' : `<button type="button" id="nextFrame" aria-label="Next frame: ${h(n.name)}">${picture(n)}<span>Next</span></button><button type="button" id="pause">${show.paused ? 'Play' : 'Pause'}</button>`;
  if (/^(size-|dot-|nextFrame|pause)/.test(focus ?? '')) $(focus)?.focus();
  if (!show.paused && show.list.length > 1) show.timer = setTimeout(() => { if (document.activeElement === $('q') || document.hidden || scrollY > innerHeight * 0.7) { star(false); return; } step(); }, 4200);
}
const understood = () => state.data.preferences.length || state.intent.fit || state.intent.fitRange || state.intent.budget.max !== null || state.intent.budget.min !== null || Object.values(state.intent.exclude).some((l) => l.length) || state.intent.productId;
const step = () => { show.at = (show.at + 1) % show.list.length; star(); };
function title(name) {
  const t = $('title'), words = (name ?? '').split(/\s+/), key = name ?? '';
  if (t.dataset.key === key) return;
  t.dataset.key = key;
  // Two lines at most, sized so the longer one fills the width.
  let lines = ['Search by the', 'way you see it'];
  if (name) { let cut = Math.ceil(words.length / 2); lines = words.length > 1 && name.length > 16 ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [name]; }
  t.innerHTML = lines.map((l) => `<span>${h(l)}</span>`).join('');
  t.classList.toggle('one', lines.length === 1);
  t.style.setProperty('--n', Math.max(9, ...lines.map((l) => l.length)));
}
$('stage').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'nextFrame') step();
  if (b.id === 'pause') { show.paused = !show.paused; star(false); }
  if (b.dataset.colour) {
    const c = b.dataset.colour, on = state.intent.colours.includes(c);
    state.intent.colours = on ? [] : [c]; state.intent.colourTerms = []; state.intent.tones = []; state.intent.finish = null; state.intent.reference = null; $('q').value = ''; state.searched = true; show.at = 0; again();
  }
  if (b.dataset.fit) { state.intent.fit = state.intent.fit === b.dataset.fit ? null : b.dataset.fit; state.intent.fitRange = null; again(); }
});

// Drag turns the photo; past halfway it becomes the side view. The pointer adds a slight tilt.
const turned = { at: 0, goal: 0, tiltX: 0, tiltY: 0, x: 0, y: 0, held: false, from: 0, running: false };
function spinPhotos() {
  if (turned.running) return;
  turned.running = true;
  (function frame() {
    const el = $('star').querySelector('.now .turn');
    if (!el) { turned.running = false; return; }
    turned.at += (turned.goal - turned.at) * 0.16; turned.x += (turned.tiltX - turned.x) * 0.1; turned.y += (turned.tiltY - turned.y) * 0.1;
    const side = el.querySelector('.side'), a = turned.at, dir = a < 0 ? -1 : 1, far = Math.abs(a), front = el.querySelector('.front');
    const swap = side ? Math.min(1, Math.max(0, (far - 34) / 18)) : 0;
    if (front) { front.style.transform = `rotateX(${-turned.y}deg) rotateY(${a + turned.x}deg)`; front.style.opacity = 1 - swap; }
    if (side) { side.style.transform = `rotateX(${-turned.y}deg) rotateY(${dir * (far - 80) * 0.8 + turned.x}deg) scaleX(${dir})`; side.style.opacity = swap; }
    requestAnimationFrame(frame);
  })();
}
$('star').addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.turn')) return;
  turned.held = true; turned.from = e.clientX - turned.goal * 4; $('star').setPointerCapture(e.pointerId);
  if (!show.paused) { show.paused = true; star(false); }
});
$('star').addEventListener('pointermove', (e) => { if (turned.held) turned.goal = Math.max(-88, Math.min(88, (e.clientX - turned.from) / 4)); });
for (const type of ['pointerup', 'pointercancel']) $('star').addEventListener(type, () => {
  if (!turned.held) return;
  turned.held = false; // settle on the nearest view that has a photo
  turned.goal = $('star').querySelector('.now .side') && Math.abs(turned.goal) > 38 ? Math.sign(turned.goal) * 80 : 0;
});
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('stage').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { turned.tiltX = (e.clientX / innerWidth - 0.5) * 26; turned.tiltY = (e.clientY / innerHeight - 0.5) * 16; } });
// Grabbing the frame stops the slideshow, so it doesn't slip away.
$('spin').addEventListener('grab', () => { if (!show.paused) { show.paused = true; star(false); } });
document.addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || !show.list.length || scrollY > innerHeight * 0.7) return;
  if (e.key === 'ArrowRight') step();
  if (e.key === 'ArrowLeft') { show.at = (show.at - 1 + show.list.length) % show.list.length; star(); }
});
function putOnStage(id) {
  const r = state.data.results.find((x) => x.id === id); if (!r) return;
  const at = show.list.findIndex((x) => x.id === id);
  if (at < 0) show.list = [r, ...show.list]; show.at = Math.max(0, at); show.paused = true; star(); scrollTo({ top: 0, behavior: 'smooth' });
}

function card(r) {
  const facts = [r.listed.shape, r.listed.colour, r.listed.size && `Size ${r.listed.size}`, r.listed.rim, r.listed.material, r.listed.measurements].filter(Boolean);
  const drawn = illustrate(tinted(r));
  return `<article class="card">
    <div class="photo" data-stage="${h(r.id)}">${r.demo ? `${cut(r)}<small>Fictional · 3D render</small>` : r.image ? `<img src="${h(r.image)}" alt="${h(r.name)}" loading="lazy" referrerpolicy="no-referrer"><div class="fallback" hidden>${drawn}<small>Photo unavailable. Illustration only.</small></div>` : `<div class="fallback">${drawn}<small>${r.demo ? 'Fictional product' : 'No photo. Illustration only.'}</small></div>`}<button type="button" class="lift" data-stage="${h(r.id)}" aria-label="See ${h(r.name)} up close">See it up close</button></div>
    <div class="head"><h3>${h(r.name)}</h3><p class="price">${r.price === null ? 'Price not listed' : rupees(r.price)}</p></div>
    <p class="id">${h([r.demo ? null : r.brand, r.id].filter(Boolean).join(' · '))}</p>
    ${r.why || r.caveats.length ? `<p class="why">${h(r.why)}${r.caveats.length ? ` <span>${h(r.caveats.join('. '))}.</span>` : ''}</p>` : ''}
    ${r.parts.length ? `<ul class="marks">${r.parts.map((p) => `<li data-s="${p.status}"><span aria-hidden="true">${MARK[p.status]}</span> ${h(p.label)}<span class="sr"> ${SAY[p.status]}</span></li>`).join('')}</ul>` : ''}
    <button type="button" class="like" data-like="${h(r.id)}" data-name="${h(r.name)}">More like this</button>
    <p class="facts">${facts.map(h).join(' · ') || 'No other attributes listed'}</p>
  </article>`;
}
function relaxButtons(d) {
  return d.relax.map((r) => {
    const verb = { budget: r.cheapest ? `Raise budget to ${rupees(r.cheapest)}` : 'Drop the budget', fit: 'Show other sizes', 'budget+fit': 'Drop budget and size' }[r.key] ?? `Ignore ${r.label}`;
    return `<button type="button" class="relax" data-relax="${r.key}" data-cheapest="${r.cheapest ?? ''}">${verb}${r.cheapest ? '' : `<small>${plural(r.count, 'frame')}</small>`}</button>`;
  }).join('');
}
function renderResults() {
  const d = state.data, page = d.results.slice(0, state.limit), full = page.filter((r) => r.full), rest = page.filter((r) => !r.full), asked = d.preferences.length > 0;
  const notes = d.notes.map((n) => `<p class="aside">${h(n)}</p>`).join('');
  const buttons = relaxButtons(d);
  if (!d.total) {
    const filtered = d.inPool > 0;
    $('summary').innerHTML = '';
    $('list').innerHTML = `<div class="empty"><h2>${filtered ? 'Your filters rule out every frame.' : 'No frame is inside your limits.'}</h2>
      <p>${filtered ? `${plural(d.inPool, 'frame')} would show without them.` : buttons ? 'Budget and size are never bent without asking. Choose what to relax:' : 'Try removing something from your preferences.'}</p>
      ${filtered ? '<button type="button" class="ghost" data-act="clear">Clear all filters</button>' : `<div class="relaxes">${buttons}</div>`}${notes}</div>`;
    return;
  }
  let head;
  if (state.searched && !understood()) head = `<div class="notice"><h2>We didn’t catch a look in that.</h2><p>${state.intent.unused.length ? `“${h(state.intent.unused.join(', '))}” could mean anything, so nothing has been ranked. ` : ''}Add a colour, shape, size or budget, such as “bold red cat-eye under 2k”. Until then, here is everything.</p></div>`;
  else if (!asked) head = `<h2>${state.searched ? `${plural(d.total, 'frame')} inside your limits` : `Browse ${plural(d.total, 'frame')}`}</h2>`;
  else if (d.fullCount) head = `<h2>${plural(d.fullCount, 'frame')} match${d.fullCount === 1 ? 'es' : ''} everything you asked for</h2>`;
  else {
    const top = d.results[0].parts.filter((p) => p.status !== 'match').map((p) => p.label);
    head = `<div class="notice"><h2>${d.distant ? 'Nothing in the catalogue comes close to all of this.' : 'No frame matches every preference.'}</h2>
      <p>These are the nearest inside your limits. The first one relaxes ${h(top.join(', ').replace(/, ([^,]*)$/, ' and $1'))}. ${buttons ? 'You can choose what to give up instead:' : 'Try removing a few preferences.'}</p>
      <div class="relaxes">${buttons}</div></div>`;
  }
  const banded = asked && full.length;
  $('summary').innerHTML = (banded ? '' : head) + notes;
  const left = d.total - page.length;
  $('list').innerHTML = (banded ? `<div class="band">${head}<div class="grid">${full.map(card).join('')}</div></div>${rest.length ? `<h2 class="sub">Close, but not everything</h2><div class="grid">${rest.map(card).join('')}</div>` : ''}`
    : `<div class="grid">${page.map(card).join('')}</div>`)
    + `<p class="tail">${left > 0 && state.limit < 60 ? `<button type="button" class="ghost" data-act="more">Show more</button>` : ''}<small>Searched in ${d.ms < 1 ? 'under 1' : Math.round(d.ms)} ms</small></p>`;
}
document.addEventListener('error', (e) => { // a photo that won't load becomes an illustration
  if (e.target.classList?.contains('side')) { e.target.remove(); return; }
  if (e.target.tagName === 'IMG' && e.target.nextElementSibling?.classList.contains('fallback')) { e.target.nextElementSibling.hidden = false; e.target.remove(); }
}, true);
$('results').addEventListener('click', (e) => {
  const lift = e.target.closest('[data-stage]'); if (lift) { putOnStage(lift.dataset.stage); return; }
  const b = e.target.closest('button'); if (!b) return;
  const { act, relax, like } = b.dataset, it = state.intent;
  if (like) { state.filters = noFilters(); state.searched = true; $('q').value = ''; scrollTo({ top: 0 }); run({ query: '', reference: like }); }
  if (act === 'clear') { state.filters = noFilters(); again(); }
  if (act === 'more') { state.limit = Math.min(60, state.limit + 24); again({ keepLimit: true }); }
  if (act === 'retry') boot();
  if (relax) {
    const lists = { shape: 'shapes', colour: 'colours', tone: 'tones', material: 'materials', rim: 'rims', brand: 'brands', keywords: 'keywords' };
    for (const key of relax.split('+')) {
      if (lists[key]) it[lists[key]] = [];
      if (['finish', 'category', 'gender', 'faceShape', 'build'].includes(key)) it[key] = null;
    }
    if (relax.includes('fit')) it.fit = it.fitRange = null;
    if (relax.includes('budget')) it.budget = b.dataset.cheapest ? { ...it.budget, max: +b.dataset.cheapest } : { min: null, max: null };
    again(); $('results').focus({ preventScroll: true });
  }
});
function render() { renderIntent(); renderFilters(); renderResults(); setStars(state.data.results); }

// ---- relevance check ------------------------------------------------------
$('runEval').addEventListener('click', async () => {
  const box = $('evalBody'); box.innerHTML = '<p>Checking…</p>';
  try {
    const r = await relevance(), pct = (x) => `${(x * 100).toFixed(1)}%`;
    box.innerHTML = !r.configured ? `<p><strong>Evaluation not configured.</strong> ${h(r.reason)}</p>`
      : `<dl class="score"><div><dt>Recall@10</dt><dd>${pct(r.recallAt10)}</dd></div><div><dt>Recall@10, capped</dt><dd>${pct(r.cappedRecallAt10)}</dd></div><div><dt>At least one hit in 10</dt><dd>${pct(r.hitAt10)}</dd></div><div><dt>Held-out queries</dt><dd>${r.queries}</dd></div><div><dt>Median search time</dt><dd>${r.p50ms.toFixed(1)} ms</dd></div></dl>
        <p>Measured just now on ${r.queries} held-out queries out of ${r.labelled} labelled ones. Variants of the same search stay on one side of the split. The held-out half is for reporting, never for tuning.</p>
        <p>Half the queries have ${r.medianRelevant} or more correct frames. Ten results can’t cover a list longer than ten, so the capped figure divides by 10 for those.${r.skipped ? ` ${plural(r.skipped, 'query').replace('querys', 'queries')} skipped because none of the correct frames are in the catalogue.` : ''}</p>`;
  } catch { box.innerHTML = '<p>The check could not run. Reload the page to try again.</p>'; }
});

// ---- start ----------------------------------------------------------------
$('form').addEventListener('submit', async (e) => {
  e.preventDefault(); clearTimeout(typing); $('q').blur(); scrollTo({ top: 0 }); await searchText($('q').value);
});
// Results follow the typing, once it pauses.
let typing;
$('q').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => { if ($('q').value.trim().length > 2) searchText($('q').value); }, 320); });
for (const q of EXAMPLES) {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: q, title: q });
  b.addEventListener('click', () => { $('q').value = q; $('form').requestSubmit(); });
  $('examples').append(b);
}
async function boot() {
  try {
    const s = await status();
    setStatus(s.status, { loaded: `Local catalogue · ${plural(s.frames, 'frame')}`, demo: `Demo catalogue · ${s.frames} fictional frames`, unavailable: `Data unavailable · showing ${s.frames} fictional frames` }[s.status]);
    $('status').title = s.message;
  } catch { setStatus('unavailable', 'Data unavailable'); }
  const q = new URLSearchParams(location.search).get('q') ?? '';
  $('q').value = q; searchText(q);
}
boot();
