import { bandFromWidth, FIT_ACCEPTS } from './vocab.js';
import { concepts, normalise, tokens, uniq } from './text.js';

const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const m = String(v).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return m && +m[0] > 0 ? +m[0] : null;
};
const str = (v) => {
  const s = Array.isArray(v) ? v.join(', ') : String(v ?? '').trim();
  return s && !/^(nan|null|none|n\/?a|undefined|-|unknown|not available)$/i.test(s) ? s : null;
};
const pick = (list, key) => uniq(list.flatMap((c) => c.meaning[key] ?? []));

function sizeBand(raw) {
  const s = normalise(raw);
  if (/^(xs|s|small|narrow|extra narrow|extra small)$/.test(s)) return 'narrow';
  if (/^(m|medium|regular)$/.test(s)) return 'medium';
  if (/^(l|large|wide)$/.test(s)) return 'wide';
  if (/^(xl|xxl|extra large|extra wide)$/.test(s)) return 'extra-wide';
  if (/teen/.test(s)) return null;
  return concepts(s).find((c) => c.meaning.z)?.meaning.z ?? null;
}

// Turn one mapped row into searchable attributes. An attribute the row does not
// state stays null or empty: it is never guessed.
export function toProduct(row) {
  const name = str(row.name), colourRaw = str(row.colour), shapeRaw = str(row.shape);
  const colourC = concepts(colourRaw ?? ''), nameC = concepts(name ?? ''), finishC = concepts(row.finish ?? '');
  const colourSrc = colourC.some((c) => c.meaning.c || c.meaning.f) ? colourC : nameC;
  const shapeC = concepts(shapeRaw ?? '');
  // Colours named only on the temples, or in the name or title, count as accents.
  const accentC = [...concepts(row.templeColour ?? ''), ...nameC, ...concepts(row.text ?? '')];
  const finishFlag = /^(yes|true|1|y)$/i.test(row.finish ?? '') ? 'transparent' : null;
  const finishHit = [finishC, colourC, nameC].map((l) => l.find((c) => c.meaning.f)).find(Boolean);
  let width = num(row.width), size = str(row.size);
  // Some files put millimetres in the "size" column.
  if (size && /^\d{3}(\.\d+)?\s*(mm)?$/i.test(size)) { width ??= num(size); size = null; }
  const labelled = size ? sizeBand(size) : null;
  const find = (raw, key) => concepts(raw ?? '').find((c) => c.meaning[key])?.meaning[key] ?? null;

  const p = {
    id: String(row.id).trim(), name: name ?? `Frame ${row.id}`, brand: str(row.brand), price: num(row.price),
    image: str(row.image), imageSide: str(row.imageSide), colourRaw, shapeRaw, sizeRaw: size, materialRaw: str(row.material), rimRaw: str(row.rim),
    categoryRaw: str(row.category), genderRaw: str(row.gender),
    colours: pick(colourSrc, 'c'), tones: uniq([...pick(colourSrc, 't'), ...pick(finishC, 't'), ...pick([...nameC, ...concepts(row.text ?? '')], 't').filter((t) => t === 'matte' || t === 'glossy')]),
    finish: finishFlag ?? finishHit?.meaning.f ?? null,
    accents: pick(accentC, 'c'), accentFinish: accentC.find((c) => c.meaning.f)?.meaning.f ?? null,
    shapes: pick(shapeC, 's').length ? pick(shapeC, 's') : pick(nameC, 's'),
    material: find(row.material, 'm') ?? find(name, 'm'), rim: find(row.rim, 'r') ?? find(row.shape, 'r') ?? find(name, 'r'),
    category: find(row.category, 'g') ?? find(name, 'g'), gender: find(row.gender, 'x'),
    fit: labelled ?? (width && width >= 90 && width <= 190 ? bandFromWidth(width) : null),
    fitSource: labelled ? 'label' : width ? 'width' : null,
    weight: num(row.weight), lightLabel: /light/i.test(row.weightGroup ?? ''), width, lens: num(row.lens), bridge: num(row.bridge), temple: num(row.temple),
    popularity: num(row.popularity) ?? 0, demo: !!row.demo,
  };
  if (/\bkid|\bjunior/i.test(`${row.gender ?? ''} ${row.category ?? ''}`)) p.gender = 'kids';
  p.text = new Set([name, str(row.templeColour), p.brand, p.id, colourRaw, shapeRaw, p.materialRaw, p.rimRaw, p.categoryRaw, p.genderRaw, str(row.text)]
    .filter(Boolean).flatMap(tokens));
  return p;
}

export function buildIndex(rows, meta = {}) {
  const products = [], byId = new Map(), brands = new Map(), vocab = new Map();
  for (const row of rows) {
    if (row.id === undefined || row.id === null || row.id === '') continue;
    const p = toProduct(row), key = normalise(p.id);
    if (byId.has(key)) continue;
    byId.set(key, p); products.push(p);
    if (p.brand) brands.set(normalise(p.brand), p.brand);
    for (const t of p.text) vocab.set(t, (vocab.get(t) ?? 0) + 1);
  }
  const maxPop = products.reduce((m, p) => Math.max(m, p.popularity), 0);
  for (const p of products) p.pop = maxPop ? Math.log1p(p.popularity) / Math.log1p(maxPop) : 0;
  const share = (f) => (products.length ? products.filter(f).length / products.length : 0);
  return {
    products, byId, vocab, meta, brandWords: [...new Set([...brands.keys()].flatMap((b) => b.split(' ')))].filter((w) => w.length >= 5), hasPopularity: maxPop > 0,
    coverage: {
      price: share((p) => p.price), width: share((p) => p.width), fit: share((p) => p.fit), colours: share((p) => p.colours.length),
      shapes: share((p) => p.shapes.length), finish: share((p) => p.finish), image: share((p) => p.image),
    },
    brandAt(toks, i) {
      for (let n = Math.min(4, toks.length - i); n > 0; n--) {
        const name = brands.get(toks.slice(i, i + n).join(' '));
        if (name) return { name, n };
      }
      return null;
    },
  };
}
export const fitsShopper = (p, it) => (it.fitRange ? p.width !== null && p.width >= it.fitRange.min && p.width <= it.fitRange.max : (FIT_ACCEPTS[it.fit] ?? []).includes(p.fit));
