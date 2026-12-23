import { LEXICON, MAX_NGRAM, FUZZY_TERMS, STOPWORDS } from './vocab.js';

export function normalise(s) {
  return String(s ?? '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/₹|\brs\.?(?=\s*\d)|\binr\b/g, ' rs ')
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9.|]+/g, ' ')
    .replace(/\.(?!\d)|(?<!\d)\./g, ' ')
    .replace(/\s+/g, ' ').trim();
}
export const tokens = (s) => normalise(s).split(' ').filter((t) => t && t !== '|');

// Edit distance counting swaps as one edit, abandoned once it passes max.
export function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], prev2[j - 2] + 1);
      if (row[j] < low) low = row[j];
    }
    if (low > max) return max + 1;
    prev2 = prev; prev = row;
  }
  return prev[b.length];
}
export function correct(word, extra = []) {
  if (word.length < 4 || STOPWORDS.has(word) || /\d/.test(word)) return null;
  const max = word.length >= 8 ? 2 : 1;
  let best = null, bestD = max + 1;
  for (const t of [...FUZZY_TERMS, ...extra]) {
    if (t[0] !== word[0] || (word.length === 4 && t.length !== 5)) continue; // four letters: only a dropped one
    const d = editDistance(word, t, max);
    if (d < bestD) { best = t; bestD = d; }
  }
  return best;
}
// Longest phrase in the vocabulary starting at position i.
export function lookup(toks, i) {
  for (let n = Math.min(MAX_NGRAM, toks.length - i); n > 0; n--) {
    const term = toks.slice(i, i + n).join(' ');
    const meaning = LEXICON.get(term);
    if (meaning) return { term, n, meaning };
  }
  return null;
}
// Vocabulary terms in a piece of catalogue text. No spelling correction here:
// a catalogue value is either recognised or left alone.
export function concepts(text) {
  const toks = tokens(text), out = [];
  for (let i = 0; i < toks.length;) {
    const hit = lookup(toks, i);
    if (hit) { out.push(hit); i += hit.n; } else i++;
  }
  return out;
}
export const uniq = (a) => [...new Set(a)];
