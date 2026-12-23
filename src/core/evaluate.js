// Scores the ranker against the public labels, reporting totals only.
import { interpret } from './interpret.js';
import { rankIds } from './search.js';
import { normalise } from './text.js';
import { mapQueries } from '../data/mapping.js';

const MIN_QUERIES = 20;
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
const idList = (v) => {
  if (Array.isArray(v)) return v.map((x) => String(x?.product_id ?? x?.id ?? x));
  const s = String(v ?? '').trim();
  if (s.startsWith('[')) { try { return idList(JSON.parse(s.replace(/'/g, '"'))); } catch { /* fall through */ } }
  return s.replace(/[[\]'"{}]/g, '').split(/[,;|\s]+/).filter(Boolean);
};

export function collectLabels({ labels, queries, override = {} }) {
  const text = new Map(), context = new Map(), parent = new Map(), rel = new Map();
  for (const t of [...queries, ...labels]) {
    const m = mapQueries(t.columns, override.queries?.[t.name]);
    if (m.qid >= 0 && m.text >= 0) for (const r of t.rows) {
      text.set(String(r[m.qid]), String(r[m.text]));
      // The shopper's measured face and the reference frame are part of the question, not the answer.
      context.set(String(r[m.qid]), { reference: r[m.reference] || null, shopper: r[m.faceWidth] ? { faceWidth: +r[m.faceWidth], gender: { male: 'men', female: 'women' }[String(r[m.shopperGender]).toLowerCase()] } : null });
      if (m.parent >= 0 && r[m.parent]) parent.set(String(r[m.qid]), String(r[m.parent]));
    }
  }
  for (const t of labels) {
    const m = mapQueries(t.columns, override.queries?.[t.name]);
    const graded = m.grade >= 0 && m.grade !== m.pids && t.rows.slice(0, 500).every((r) => /^(-?\d+(\.\d+)?|true|false|)$/i.test(String(r[m.grade])));
    for (const r of t.rows) {
      if (graded && (Number(r[m.grade]) <= 0 || /^false$/i.test(r[m.grade]))) continue;
      const q = m.qid >= 0 ? String(r[m.qid]) : String(r[m.text]);
      const ids = m.pids >= 0 ? idList(r[m.pids]) : [String(r[m.pid])];
      if (!q || !ids.length) continue;
      if (!rel.has(q)) rel.set(q, new Set());
      for (const id of ids) rel.get(q).add(normalise(id));
      if (m.qid < 0) { text.set(q, q); if (m.parent >= 0 && r[m.parent]) parent.set(q, String(r[m.parent])); }
    }
  }
  return [...rel].filter(([q]) => text.has(q)).map(([q, ids]) => {
    const words = text.get(q);
    // Variants of one search must land on the same side of the split.
    const root = parent.has(q) ? text.get(parent.get(q)) ?? parent.get(q) : words;
    return { context: context.get(q) ?? {}, text: words, ids, group: normalise(root).split(' ').sort().join(' ') };
  });
}

export const splitOf = (group) => (hash(`framefind:${group}`) % 2 ? 'heldout' : 'dev');

export async function evaluate(data, split = 'heldout') {
  const none = (reason) => ({ configured: false, reason });
  if (data.status !== 'loaded') return none('The demo catalogue has no labelled queries.');
  if (!data.labels.length) return none('No labelled query file was found in data/.');
  const all = collectLabels(data), { index } = data;
  if (!all.length) return none('Labels were found, but could not be joined to query text.');
  const chosen = all.filter((q) => splitOf(q.group) === split)
    .map((q) => ({ ...q, ids: new Set([...q.ids].filter((id) => index.byId.has(id))) }));
  const usable = chosen.filter((q) => q.ids.size);
  if (usable.length < MIN_QUERIES) return none(`Only ${usable.length} usable queries in this split; at least ${MIN_QUERIES} are needed.`);

  let recall = 0, capped = 0, hit = 0; const times = [], sizes = [];
  for (let i = 0; i < usable.length; i++) {
    const { text, ids, context } = usable[i], t0 = performance.now();
    const top = rankIds(index, interpret(text, index, context), 10);
    times.push(performance.now() - t0);
    const got = top.filter((id) => ids.has(normalise(id))).length;
    recall += got / ids.size; capped += got / Math.min(10, ids.size); hit += got > 0; sizes.push(ids.size);
    if (i % 10 === 0) await new Promise((r) => setTimeout(r)); // keep search responsive
  }
  const n = usable.length, mid = (a, q) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)];
  return {
    configured: true, split, queries: n, skipped: chosen.length - n, labelled: all.length,
    recallAt10: recall / n, cappedRecallAt10: capped / n, hitAt10: hit / n,
    medianRelevant: mid(sizes, 0.5), p50ms: mid(times, 0.5), p95ms: mid(times, 0.95),
  };
}
