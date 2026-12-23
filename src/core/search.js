import {
  COLOURS, TONES, FINISHES, SHAPES, FITS, RIMS, MATERIALS, CATEGORIES, GENDERS,
  COLOUR_NEAR, SHAPE_NEAR, SHAPE_BLENDS, FACE_SHAPES, FIT_ACCEPTS, pairKey,
} from './vocab.js';
import { fitsShopper } from './catalog.js';

// Points each preference is worth. Only the ones the shopper asked for count,
// and the total is rescaled to 100. Set by hand, not fitted to any labels.
export const WEIGHTS = {
  shape: 28, colour: 28, faceShape: 28, build: 14, finish: 20, brand: 20, category: 16, tone: 10, keywords: 12,
  material: 12, rim: 12, gender: 8,
};
const NUDGE = { faceShape: 3, popularity: 1, everyday: 4, exactSize: 3 };
const METALS = ['metal', 'titanium', 'stainless-steel'];
export const LABELS = {
  shape: 'shape', colour: 'colour', finish: 'transparency', brand: 'brand', category: 'product type', tone: 'shade',
  keywords: 'keywords', material: 'material', rim: 'rim', gender: 'gender', faceShape: 'face shape', build: 'build', budget: 'budget', fit: 'size', exclusions: 'exclusions',
};
const near = (table, a, b) => (a === b ? 1 : table[pairKey(a, b)] ?? 0);
const best = (list, f) => list.reduce((m, x) => Math.max(m, f(x)), 0);
const names = (dict, list, join = ' and ') => list.map((k) => (dict[k] ?? k).toLowerCase()).join(join);
const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

// Each scorer returns [score 0..1 or null when the catalogue doesn't say, sentence].
const SCORERS = {
  colour(p, it) {
    if (!p.colours.length && !it.colours.every((c) => p.accents.includes(c))) return [null, p.colourRaw ? `colour is listed only as “${p.colourRaw}”` : 'Colour isn’t listed'];
    const each = it.colours.map((c) => best(p.colours, (x) => near(COLOUR_NEAR, c, x)));
    const s = it.colourMode === 'any' ? Math.max(...each) : each.reduce((a, b) => a + b, 0) / each.length;
    const have = names(COLOURS, p.colours);
    if (s < 1) {
      const all = [...p.colours, ...p.accents], hits = it.colours.filter((c) => all.includes(c));
      if (it.colourMode === 'any' ? hits.length : hits.length === it.colours.length) return [1, `${names(COLOURS, hits)} accents (${have || p.colourRaw || 'unlisted'} front)`, 0.8];
    }
    // "Maroon" should put maroon above other reds, though every red is still a match.
    const named = it.colourTerms.every((t) => t.split(' ').every((w) => p.text.has(w)));
    return [s, s === 1 ? have : `colour is ${have}, not ${names(COLOURS, it.colours, it.colourMode === 'any' ? ' or ' : ' and ')}`, s === 1 && !named ? 0.85 : undefined];
  },
  faceShape(p, it) {
    const ok = p.shapes.some((s) => FACE_SHAPES[it.faceShape].includes(s));
    return [p.shapes.length ? +ok : null, ok ? `${names(SHAPES, p.shapes)} shape, which suits ${it.faceShape} faces` : `${names(SHAPES, p.shapes) || 'its'} shape isn’t one usually suggested for ${it.faceShape} faces`];
  },
  build(p, it) {
    if (it.build === 'light') return [p.weight || p.lightLabel ? +(p.lightLabel || p.weight <= 18) : null, p.weight ? `${p.weight} g` : p.lightLabel ? 'listed as light' : 'Weight isn’t listed'];
    if (!p.material && !p.rim) return [null, 'Build isn’t listed'];
    if (it.build === 'thin') { const ok = METALS.includes(p.material) || ['rimless', 'half'].includes(p.rim); return [+ok, ok ? 'slim build (metal or partly rimless)' : 'build isn’t slim']; }
    const ok = p.material === 'acetate' && p.rim === 'full'; return [+ok, ok ? 'chunky build (full acetate rim)' : 'not a full acetate rim'];
  },
  tone(p, it) {
    const want = names(TONES, it.tones);
    if (!p.tones.length) return [null, `${want} shade isn’t listed`];
    const s = it.tones.reduce((sum, t) => sum + (p.tones.includes(t) ? 1
      : (t === 'pastel' && p.tones.includes('light')) || (t === 'light' && p.tones.includes('pastel')) ? 0.6 : 0), 0) / it.tones.length;
    return [s, s === 1 ? `${want} shade` : `shade is listed as ${names(TONES, p.tones)}, not ${want}`];
  },
  finish(p, it) {
    if (p.finish !== it.finish && p.accentFinish === it.finish) return [1, `${it.finish} parts`, 0.8];
    if (!p.finish) return [null, 'Transparency isn’t listed'];
    if (p.finish === it.finish) return [1, FINISHES[p.finish].toLowerCase()];
    const s = p.finish !== 'opaque' && it.finish !== 'opaque' ? 0.7 : 0;
    return [s, `listed as ${p.finish}, not ${it.finish}`];
  },
  shape(p, it) {
    if (!p.shapes.length) return [null, p.shapeRaw ? `shape is listed only as “${p.shapeRaw}”` : 'Shape isn’t listed'];
    const have = names(SHAPES, p.shapes);
    if (it.shapeMode === 'blend') {
      const [a, b] = it.shapes, pair = `${names(SHAPES, [a])}–${names(SHAPES, [b])}`;
      if (p.shapes.includes(a) && p.shapes.includes(b)) return [1, `${pair} shape`];
      const table = SHAPE_BLENDS[pairKey(a, b)] ?? {};
      const mid = best(p.shapes, (x) => table[x] ?? 0);
      if (mid >= 0.9) return [1, `${have} shape (between ${names(SHAPES, [a])} and ${names(SHAPES, [b])})`, mid];
      if (mid) return [mid, `${have} shape is close to a ${pair} blend`];
      if (p.shapes.includes(a) || p.shapes.includes(b)) return [0.55, `${have} is only one side of the ${pair} blend`];
      return [0.3 * best(p.shapes, (x) => Math.max(near(SHAPE_NEAR, a, x), near(SHAPE_NEAR, b, x))), `shape is ${have}, not a ${pair} blend`];
    }
    const s = best(it.shapes, (w) => best(p.shapes, (x) => near(SHAPE_NEAR, w, x)));
    return [s, s === 1 ? `${have} shape` : s >= 0.5 ? `${have} shape is close to ${names(SHAPES, it.shapes, ' or ')}` : `shape is ${have}, not ${names(SHAPES, it.shapes, ' or ')}`];
  },
  brand: (p, it) => (p.brand ? [it.brands.includes(p.brand) ? 1 : 0, it.brands.includes(p.brand) ? `by ${p.brand}` : `brand is ${p.brand}, not ${it.brands.join(' or ')}`] : [null, 'Brand isn’t listed']),
  category: simple('category', CATEGORIES, 'Product type', (it) => [it.category]),
  material: simple('material', MATERIALS, 'Material', (it) => it.materials),
  rim: simple('rim', RIMS, 'Rim type', (it) => it.rims),
  gender(p, it) {
    if (!p.gender) return [null, 'Gender isn’t listed'];
    const ok = p.gender === it.gender || (p.gender === 'unisex' && it.gender !== 'kids');
    return [ok ? 1 : 0, ok ? `listed for ${p.gender}` : `listed for ${p.gender}, not ${it.gender}`];
  },
  keywords(p, it, idx) {
    const N = idx.products.length;
    let got = 0, all = 0; const hit = [];
    for (const k of it.keywords) {
      const parts = k.split(' ');
      const w = Math.log(1 + N / (idx.vocab.get(parts[0]) ?? 1));
      all += w; if (parts.every((t) => p.text.has(t))) { got += w; hit.push(k); }
    }
    const s = all ? got / all : 0;
    return [s, s === 1 ? `mentions “${hit.join('”, “')}”` : `doesn’t mention “${it.keywords.filter((k) => !hit.includes(k)).join('”, “')}”`];
  },
};
function simple(key, dict, title, want) {
  return (p, it) => {
    if (!p[key]) return [null, `${title} isn’t listed`];
    const ok = want(it).includes(p[key]) || (key === 'material' && want(it).includes('metal') && METALS.includes(p[key]));
    const have = dict[p[key]].toLowerCase();
    return [ok ? 1 : 0, ok ? have : `${title.toLowerCase()} is ${have}, not ${names(dict, want(it), ' or ')}`];
  };
}

function wanted(it) {
  const on = {
    shape: it.shapes.length, colour: it.colours.length, finish: it.finish, brand: it.brands.length, category: it.category,
    tone: it.tones.length, keywords: it.keywords.length, material: it.materials.length, rim: it.rims.length, gender: it.gender,
    faceShape: Object.hasOwn(FACE_SHAPES, it.faceShape ?? '') && !it.shapes.length, build: it.build,
  };
  return Object.keys(on).filter((k) => on[k]);
}

const excluded = (p, ex) => p.colours.some((c) => ex.colours.includes(c)) || p.shapes.some((s) => ex.shapes.includes(s))
  || ex.materials.includes(p.material) || ex.rims.includes(p.rim) || ex.finishes.includes(p.finish);
const inBudget = (p, b) => (b.max === null && b.min === null) || (p.price !== null && (b.max === null || p.price <= b.max) && (b.min === null || p.price >= b.min));

const passesFilters = (p, f, skip) => (skip === 'price' || !f.maxPrice || (p.price !== null && p.price <= f.maxPrice))
  && (skip === 'shapes' || !f.shapes.length || p.shapes.some((s) => f.shapes.includes(s)))
  && (skip === 'colours' || !f.colours.length || p.colours.some((c) => f.colours.includes(c)))
  && (skip === 'sizes' || !f.sizes.length || f.sizes.includes(p.fit));

export function cleanFilters(f = {}) {
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 30) : []);
  return { maxPrice: Number(f?.maxPrice) > 0 ? Number(f.maxPrice) : null, shapes: list(f?.shapes), colours: list(f?.colours), sizes: list(f?.sizes) };
}

export function search(index, it, { filters = {}, limit = 24, minScore = 25 } = {}) {
  const f = cleanFilters(filters), prefs = wanted(it);
  const total = prefs.reduce((s, k) => s + WEIGHTS[k], 0);
  // A catalogue with no sizes at all can't be filtered on size; say so instead.
  const fitCheckable = it.fitRange ? index.coverage.width > 0 : index.coverage.fit > 0, priceCheckable = index.coverage.price > 0;
  const fitAsked = !!it.fitRange || !!FIT_ACCEPTS[it.fit], budgetAsked = it.budget.max !== null || it.budget.min !== null;

  const hits = [], pool = [], almost = { fit: 0, budget: 0 }, blocked = { fit: 0, budget: 0, both: 0 }; let cheapestInFit = null, unknownFit = 0;
  const only = it.productId ? [index.products.find((p) => p.id === it.productId)].filter(Boolean) : index.products;
  for (const p of only) {
    if (p.id === it.reference || excluded(p, it.exclude)) continue;
    const fitOk = !fitAsked || !fitCheckable || fitsShopper(p, it);
    const priceOk = !budgetAsked || !priceCheckable || inBudget(p, it.budget);
    if (!fitOk || !priceOk) {
      blocked[!fitOk && !priceOk ? 'both' : !fitOk ? 'fit' : 'budget']++;
      if (!fitOk && priceOk && !p.fit) unknownFit++;
      if (fitOk && p.price !== null && it.budget.max !== null && p.price > it.budget.max && (cheapestInFit === null || p.price < cheapestInFit)) cheapestInFit = p.price;
      // Would this frame match everything else if one hard limit were lifted?
      if (fitOk !== priceOk && (fitOk || p.fit) && (priceOk || p.price !== null) && prefs.length && passesFilters(p, f) && prefs.every((k) => (SCORERS[k](p, it, index)[0] ?? 0) >= 0.999 || (SCORERS[k](p, it, index)[2] ?? 0) >= 0.9)) almost[fitOk ? 'budget' : 'fit']++;
      continue;
    }
    pool.push(p);
    if (!passesFilters(p, f)) continue;
    let got = 0; const parts = [];
    for (const k of prefs) {
      const [s, text, fine] = SCORERS[k](p, it, index);
      // Unknown earns a little: it might suit, but it can't outrank a stated match.
      got += WEIGHTS[k] * (s === null ? 0.2 : fine ?? s);
      parts.push({ key: k, status: s === null ? 'unknown' : s >= 0.999 ? 'match' : s >= 0.5 ? 'near' : 'miss', text });
    }
    const faceOk = it.faceShape && p.shapes.some((s) => FACE_SHAPES[it.faceShape]?.includes(s));
    const missed = parts.filter((x) => x.status !== 'match');
    hits.push({
      p, parts, missed, faceOk, full: missed.length === 0,
      score: total ? (100 * got) / total : 0, nudge: (faceOk ? NUDGE.faceShape : 0) + (!it.category && p.category === 'eyeglasses' ? NUDGE.everyday : 0) + (it.fit && p.fit === it.fit && !/extra/i.test(it.fit === 'narrow' ? p.sizeRaw ?? '' : '') ? NUDGE.exactSize : 0) + NUDGE.popularity * p.pop,
    });
  }
  hits.sort((a, b) => b.full - a.full || (b.score + b.nudge) - (a.score + a.nudge) || (a.p.id < b.p.id ? -1 : 1));

  // For every preference: how many frames would match everything if it were dropped?
  const relax = [];
  const fullCount = hits.filter((h) => h.full).length;
  if (hits.length && !fullCount) {
    for (const k of prefs) {
      const n = hits.filter((h) => h.missed.every((m) => m.key === k)).length;
      if (n && prefs.length > 1) relax.push({ key: k, label: LABELS[k], count: n });
    }
    for (const k of ['fit', 'budget']) if (almost[k]) relax.push({ key: k, label: LABELS[k], count: almost[k], hard: true });
    relax.sort((a, b) => b.count - a.count);
    if (!relax.length && prefs.length > 2) {
      // No single change works, so offer the pairs that do.
      const pairs = {};
      for (const { missed } of hits) if (missed.length === 2) { const k = missed.map((m) => m.key).join('+'); pairs[k] = (pairs[k] ?? 0) + 1; }
      for (const [k, count] of Object.entries(pairs).sort((a, b) => b[1] - a[1]).slice(0, 3)) relax.push({ key: k, label: k.split('+').map((x) => LABELS[x]).join(' and '), count });
    }
  }
  if (!pool.length) {
    if (budgetAsked && blocked.budget) relax.push({ key: 'budget', label: LABELS.budget, count: blocked.budget, cheapest: cheapestInFit });
    if (fitAsked && blocked.fit) relax.push({ key: 'fit', label: LABELS.fit, count: blocked.fit });
    if (blocked.both && !relax.length) relax.push({ key: 'budget+fit', label: 'budget and size', count: blocked.both });
  }

  // Don't pad the page with frames that share almost nothing with the request.
  const strong = hits.filter((h) => !total || h.score >= minScore);
  const shown = strong.length ? strong : hits.slice(0, 3);

  const facet = (dict, skip, get) => {
    const n = {};
    for (const p of pool) if (passesFilters(p, f, skip)) for (const k of new Set(get(p))) if (k) n[k] = (n[k] ?? 0) + 1;
    return Object.keys(dict).filter((k) => n[k] || f[skip].includes(k)).map((k) => ({ value: k, label: dict[k], count: n[k] ?? 0 }));
  };
  const prices = pool.map((p) => p.price).filter((x) => x !== null);
  const notes = [];
  if (fitAsked && !fitCheckable) notes.push('This catalogue has no size data, so fit could not be checked for any frame.');
  if (fitAsked && fitCheckable && unknownFit) notes.push(`${unknownFit} frame${unknownFit > 1 ? 's' : ''} left out because no size is listed.`);
  if (budgetAsked && !priceCheckable) notes.push('This catalogue has no prices, so the budget could not be applied.');

  return {
    total: shown.length, weak: hits.length - shown.length, distant: !!hits.length && !strong.length, fullCount, preferences: prefs.map((k) => LABELS[k]), relax, notes,
    inPool: pool.length,
    facets: {
      shapes: facet(SHAPES, 'shapes', (p) => p.shapes), colours: facet(COLOURS, 'colours', (p) => p.colours),
      sizes: facet(FITS, 'sizes', (p) => [p.fit]),
      price: prices.length ? { min: prices.reduce((a, b) => Math.min(a, b)), max: prices.reduce((a, b) => Math.max(a, b)) } : null,
    },
    results: shown.slice(0, Math.min(Math.max(1, limit | 0), 60)).map((h) => present(h, it, { fitAsked, fitCheckable, prefs })),
  };
}

const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const join = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '');

function present({ p, parts, faceOk, full, score }, it, { fitAsked, fitCheckable, prefs }) {
  const ok = parts.filter((x) => x.status === 'match').map((x) => x.text);
  const why = [];
  if (ok.length) why.push(`Matches: ${join(ok)}.`);
  const facts = [];
  if (fitAsked && fitCheckable) {
    facts.push(it.fitRange ? `at ${p.width} mm across it is within 5 mm of your face width` : p.fitSource === 'label' ? `size is listed as ${FITS[p.fit].toLowerCase()}, within your ${FITS[it.fit].toLowerCase()} fit band`
      : `at ${p.width} mm across it falls in the ${FITS[p.fit].toLowerCase()} band, within your fit`);
  }
  if (it.budget.max !== null && p.price !== null) facts.push(p.price === it.budget.max ? 'the price is exactly your budget' : `it is ${rupees(it.budget.max - p.price)} under your budget`);
  if (facts.length) why.push(`${cap(join(facts))}.`);
  if (faceOk && !prefs.includes('faceShape')) why.push(`This shape is often suggested for ${it.faceShape} faces.`);
  const caveats = parts.filter((x) => x.status !== 'match').map((x) => cap(x.text));
  if (fitAsked && !fitCheckable) caveats.push('Fit not checked');
  return {
    id: p.id, name: p.name, brand: p.brand, price: p.price, demo: p.demo, hasImage: !!p.image,
    colours: p.colours, tones: p.tones, finish: p.finish, shapes: p.shapes, rim: p.rim, material: p.material, fit: p.fit,
    listed: { shape: p.shapeRaw, colour: p.colourRaw, size: p.sizeRaw ?? (p.width ? `${p.width} mm` : null), material: p.materialRaw, rim: p.rimRaw, type: p.categoryRaw,
      measurements: [p.lens, p.bridge, p.temple].every(Boolean) ? `${p.lens}-${p.bridge}-${p.temple}` : null },
    full: full && prefs.length > 0, score: prefs.length ? Math.round(score) : null,
    parts: parts.map(({ key, status }) => ({ label: LABELS[key], status })), why: why.join(' '), caveats,
  };
}

// Product IDs only, for the evaluation harness.
export const rankIds = (index, intent, k) => search(index, intent, { limit: k, minScore: 0 }).results.map((r) => r.id);
