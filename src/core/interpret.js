import { FACE_SHAPES, STOPWORDS, FACE_TOLERANCE_MM, BUILDS, COLOURS, TONES, FINISHES, SHAPES, FITS, RIMS, MATERIALS, CATEGORIES, GENDERS } from './vocab.js';
import { normalise, lookup, correct, uniq } from './text.js';

export const emptyIntent = () => ({
  query: '', colours: [], colourMode: 'all', tones: [], finish: null, shapes: [], shapeMode: 'any',
  budget: { min: null, max: null }, fit: null, fitRange: null, build: null, colourTerms: [], reference: null, faceShape: null, materials: [], rims: [],
  category: null, gender: null, brands: [], productId: null, keywords: [],
  exclude: { colours: [], shapes: [], materials: [], rims: [], finishes: [] },
  unused: [], corrections: [],
});

const NUM = '(?:rs\\s*)?(\\d+(?:\\.\\d+)?)\\s*(k)?(?:\\s*rs)?(?!\\s*mm|\\d)\\b';
const money = (n, k) => Math.round(parseFloat(n) * (k ? 1000 : 1));
const BUDGET_RULES = [
  [new RegExp(`(?:between|from)\\s+${NUM}\\s*(?:and|to|-)\\s*${NUM}`), (m) => ({ min: money(m[1], m[2] || (m[4] && +m[1] < 100)), max: money(m[3], m[4]) })],
  [new RegExp(`${NUM}\\s*to\\s*${NUM}`), (m) => ({ min: money(m[1], m[2] || (m[4] && +m[1] < 100)), max: money(m[3], m[4]) })],
  [new RegExp(`(?:under|below|less than|within|up ?to|max(?:imum)?|not more than|no more than|cheaper than|at most|budget(?: of| is)?)\\s+${NUM}`), (m) => ({ min: null, max: money(m[1], m[2]) })],
  [new RegExp(`${NUM}\\s*(?:budget|max|or less|or under|se kam|tak)\\b`), (m) => ({ min: null, max: money(m[1], m[2]) })],
  [new RegExp(`(?:above|over|more than|at least|min(?:imum)?|starting(?: from)?)\\s+${NUM}`), (m) => ({ min: money(m[1], m[2]), max: null })],
  [new RegExp(`(?:around|about|approx|near|roughly)\\s+${NUM}`), (m) => { const v = money(m[1], m[2]); return { min: Math.round(v * 0.8), max: Math.round(v * 1.2) }; }],
  [/rs\s*(\d+(?:\.\d+)?)\s*(k)?\b/, (m) => ({ min: null, max: money(m[1], m[2]) })],
];
const FACE_SIZE = { wide: 'wide', broad: 'wide', big: 'wide', large: 'wide', narrow: 'narrow', small: 'narrow', slim: 'narrow', thin: 'narrow', petite: 'narrow', medium: 'medium', average: 'medium', normal: 'medium', regular: 'medium' };
const FACE_FORM = { ...Object.fromEntries(Object.keys(FACE_SHAPES).map((k) => [k, k])), rectangular: 'oblong', long: 'oblong', gol: 'round' };
const FACE_WORD = [...Object.keys(FACE_SIZE), ...Object.keys(FACE_FORM)].join('|');
const NEGATORS = new Set(['no', 'not', 'without', 'avoid', 'except', 'hate', 'never', 'non', 'dont', 'nor', 'excluding']);
const BLEND = /\b(between|mix|hybrid|cross|blend|meets|halfway|half way|not quite|part|combination|crossover)\b/;

export function interpret(query, index = null, { reference = null, shopper = null } = {}) {
  const intent = emptyIntent();
  intent.query = String(query ?? '').slice(0, 300);
  let text = ` ${normalise(intent.query).replace(/\b(chehra|chehre|chehera|muh|munh)\b/g, 'face')} `;

  // An exact product ID is the most specific request there is.
  if (index) for (const t of text.trim().split(' ')) if (t.length >= 4 && /\d/.test(t) && index.byId.has(t)) {
    intent.productId = index.byId.get(t).id; text = text.replace(` ${t} `, ' | ');
  }
  // Face width in mm, then face words, so "round face" never becomes a round frame.
  text = text.replace(/\b(\d{3})\s*mm\b/, (m, mm) => { if (+mm >= 100 && +mm <= 180) intent.fitRange = { min: +mm - FACE_TOLERANCE_MM, max: +mm + FACE_TOLERANCE_MM }; return ' | '; });
  for (const [re, make] of BUDGET_RULES) {
    const m = text.match(re);
    if (m) { intent.budget = make(m); text = text.replace(m[0], ' | '); break; }
  }
  // "Cheap" needs a number. ₹1,000 is an assumption, shown as an editable budget.
  if (intent.budget.max === null && intent.budget.min === null && /\b(cheap|sasta|saste|sasti|affordable|budget)\b/.test(text)) intent.budget.max = 1000;
  text = text.replace(/\b(sasta|saste|sasti)\b/g, ' ');
  const readFace = (words) => words.split(' ').forEach((w) => {
    if (FACE_SIZE[w] && !intent.fit) intent.fit = FACE_SIZE[w];
    if (FACE_FORM[w]) intent.faceShape = FACE_FORM[w];
  });
  const faceBefore = new RegExp(`\\b((?:(?:very|quite|bit|slightly|and|extra|${FACE_WORD})\\s+)*(?:${FACE_WORD}))\\s+(?:shaped? |cut )?(?:face|faces|head|faced)\\b`);
  const faceAfter = new RegExp(`\\b(?:face|head)\\s+(?:shape\\s+)?(?:is|thats|which is)\\s+((?:(?:very|quite|bit|a|slightly|and|${FACE_WORD})\\s+)*(?:${FACE_WORD}))\\b`);
  for (const re of [faceBefore, faceAfter]) text = text.replace(re, (m, words) => { readFace(words); return ' | '; });

  const blend = BLEND.test(text);
  const toks = text.trim().split(/\s+/).filter(Boolean);
  let negated = 0, saidOr = false;
  const leftovers = [];

  const apply = (meaning, term, isNeg) => {
    const ex = intent.exclude;
    if (meaning.k) { leftovers.push(term); return; }
    if (isNeg) {
      if (meaning.c) ex.colours.push(...meaning.c);
      if (meaning.s) ex.shapes.push(...meaning.s);
      if (meaning.m) ex.materials.push(meaning.m);
      if (meaning.r) ex.rims.push(meaning.r);
      if (meaning.f) ex.finishes.push(meaning.f);
      if (meaning.t && !meaning.c) {
        if (meaning.t[0] === 'glossy') intent.tones.push('matte');
        else if (meaning.t[0] === 'matte') intent.tones.push('glossy');
        else intent.unused.push(`not ${term}`);
      }
      return;
    }
    if (meaning.b) intent.build = meaning.b;
    if (meaning.c) { intent.colourTerms.push(term); intent.colours.push(...meaning.c); if (meaning.any) intent.colourMode = 'any'; }
    if (meaning.t) intent.tones.push(...meaning.t);
    if (meaning.f) intent.finish = meaning.f;
    if (meaning.s) { intent.shapes.push(...meaning.s); if (meaning.blend) intent.shapeMode = 'blend'; }
    if (meaning.z && !intent.fit) intent.fit = meaning.z;
    if (meaning.m) intent.materials.push(meaning.m);
    if (meaning.r) intent.rims.push(meaning.r);
    if (meaning.g) intent.category = meaning.g;
    if (meaning.x) intent.gender = meaning.x;
  };

  for (let i = 0; i < toks.length;) {
    const t = toks[i];
    if (t === '|') { negated = 0; i++; continue; }
    if (t === 'not' && toks[i + 1] === 'quite') { i += 2; continue; }
    const hit = lookup(toks, i);
    if (hit) { apply(hit.meaning, hit.term, negated > 0); i += hit.n; if (negated) negated = 2; continue; }
    const brand = index?.brandAt(toks, i);
    if (brand) { intent.brands.push(brand.name); i += brand.n; negated = 0; continue; }
    if (NEGATORS.has(t)) { negated = 3; i++; continue; }
    if (t === 'or') saidOr = true;
    if (t === 'but') negated = 0;
    if (negated) negated--;
    if (!STOPWORDS.has(t) && t.length > 1) {
      // A word the catalogue itself uses is not a typo.
      const fixed = index?.vocab.has(t) ? null : correct(t, index?.brandWords);
      if (fixed) {
        intent.corrections.push([t, fixed]);
        toks[i] = fixed;
        continue;
      }
      leftovers.push(t);
    }
    i++;
  }

  for (const k of ['colours', 'tones', 'shapes', 'materials', 'rims', 'brands']) intent[k] = uniq(intent[k]);
  for (const k of Object.keys(intent.exclude)) intent.exclude[k] = uniq(intent.exclude[k]);
  applyContext(intent, index, reference, shopper);
  if (saidOr && intent.colours.length > 1) intent.colourMode = 'any';
  if (intent.shapes.length === 2 && blend) intent.shapeMode = 'blend';
  if (intent.shapes.length !== 2) intent.shapeMode = 'any';
  for (const w of uniq(leftovers)) {
    const known = index && w.split(' ').every((p) => index.vocab.has(p));
    (known ? intent.keywords : intent.unused).push(w);
  }
  return intent;
}

// A frame to start from ("like this, but matte") and a measured shopper.
// Whatever the sentence says wins over both.
function applyContext(intent, index, reference, shopper) {
  const p = reference && index?.byId.get(normalise(reference));
  if (p) {
    intent.reference = p.id;
    if (!intent.shapes.length) intent.shapes = [...p.shapes];
    if (!intent.colours.length && !intent.finish) { intent.colours = [...p.colours]; intent.finish = p.finish; }
    intent.category ??= p.category; intent.gender ??= p.gender;
  }
  if (shopper?.faceWidth >= 100 && shopper.faceWidth <= 180) intent.fitRange ??= { min: shopper.faceWidth - FACE_TOLERANCE_MM, max: shopper.faceWidth + FACE_TOLERANCE_MM };
  if (shopper?.gender) intent.gender ??= shopper.gender;
  if (intent.fitRange) intent.fit = null;
}

// Anything that arrives over HTTP goes through here before it reaches the ranker.
export function cleanIntent(raw) {
  const base = emptyIntent(), r = raw && typeof raw === 'object' ? raw : {};
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 12).map((x) => x.slice(0, 80)) : []);
  const str = (v) => (typeof v === 'string' && v ? v.slice(0, 300) : null);
  const num = (v) => (v === null || v === '' || v === undefined || !Number.isFinite(+v) || +v < 0 ? null : +v);
  for (const k of ['colours', 'tones', 'shapes', 'materials', 'rims', 'brands', 'keywords', 'unused', 'colourTerms']) base[k] = uniq(list(r[k]));
  for (const k of ['finish', 'fit', 'faceShape', 'category', 'gender', 'productId', 'reference']) base[k] = str(r[k]);
  for (const k of Object.keys(base.exclude)) base.exclude[k] = list(r.exclude?.[k]);
  // Keep only values the vocabulary knows.
  const lists = { colours: COLOURS, tones: TONES, shapes: SHAPES, materials: MATERIALS, rims: RIMS };
  for (const [k, dict] of Object.entries(lists)) base[k] = base[k].filter((v) => Object.hasOwn(dict, v));
  const single = { finish: FINISHES, fit: FITS, faceShape: FACE_SHAPES, category: CATEGORIES, gender: GENDERS };
  for (const [k, dict] of Object.entries(single)) if (!Object.hasOwn(dict, base[k] ?? '')) base[k] = null;
  base.query = str(r.query) ?? '';
  base.colourMode = r.colourMode === 'any' ? 'any' : 'all';
  base.shapeMode = r.shapeMode === 'blend' && base.shapes.length === 2 ? 'blend' : 'any';
  const lo = num(r.fitRange?.min), hi = num(r.fitRange?.max);
  base.fitRange = lo !== null && hi !== null ? { min: lo, max: hi } : null;
  base.build = Object.hasOwn(BUILDS, r.build ?? '') ? r.build : null;
  base.budget = { min: num(r.budget?.min), max: num(r.budget?.max) };
  return base;
}
