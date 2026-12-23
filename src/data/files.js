// Reads CSV, TSV, JSON, JSONL and Excel (.xlsx) files, loose or inside a .zip or .gz.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename, extname, relative } from 'node:path';
import { readXlsx } from './xlsx.js';
import { inflateRawSync, gunzipSync } from 'node:zlib';

const MAX_BYTES = 600 * 1024 * 1024;
export const IMAGE = /\.(jpe?g|png|webp|avif)$/i;
const TABLE = /\.(csv|tsv|jsonl|ndjson|json)$/i;

function* unzip(buf) {
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a readable zip file');
  let at = buf.readUInt32LE(end + 16);
  for (let i = buf.readUInt16LE(end + 10); i > 0; i--) {
    if (buf.readUInt32LE(at) !== 0x02014b50) throw new Error('damaged zip file');
    const method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20), full = buf.readUInt32LE(at + 24);
    const nameLen = buf.readUInt16LE(at + 28), skip = nameLen + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42), name = buf.toString('utf8', at + 46, at + 46 + nameLen);
    at += 46 + skip;
    if (name.endsWith('/') || /(^|\/)(__MACOSX|\.)/.test(name)) continue;
    yield { name, read() {
      if (full > MAX_BYTES) throw new Error(`${basename(name)} is too large`);
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const raw = buf.subarray(start, start + size);
      if (method === 0) return raw;
      if (method === 8) return inflateRawSync(raw, { maxOutputLength: MAX_BYTES });
      throw new Error(`${basename(name)} uses an unsupported zip compression`);
    } };
  }
}

export function parseDelimited(text, sep) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = []; let row = [], i = 0;
  const n = text.length;
  while (i < n) {
    let cell;
    if (text[i] === '"') {
      let j = i + 1, parts = '';
      for (;;) {
        const q = text.indexOf('"', j);
        if (q < 0) { parts += text.slice(j); i = n; break; }
        parts += text.slice(j, q);
        if (text[q + 1] === '"') { parts += '"'; j = q + 2; } else { i = q + 1; break; }
      }
      cell = parts;
      while (i < n && text[i] !== sep && text[i] !== '\n' && text[i] !== '\r') i++;
    } else {
      let j = i;
      while (j < n && text[j] !== sep && text[j] !== '\n' && text[j] !== '\r') j++;
      cell = text.slice(i, j); i = j;
    }
    row.push(cell);
    if (text[i] === sep) { i++; if (i === n) row.push(''); continue; }
    if (text[i] === '\r') i++;
    if (text[i] === '\n') i++;
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
  }
  if (row.length) rows.push(row);
  const columns = (rows.shift() ?? []).map((h) => h.trim());
  return { columns, rows };
}

function fromObjects(list) {
  const columns = [...list.slice(0, 200).reduce((s, o) => { Object.keys(o ?? {}).forEach((k) => s.add(k)); return s; }, new Set())];
  return { columns, rows: list.map((o) => columns.map((c) => o?.[c] ?? '')) };
}
function parseJson(text) {
  const data = JSON.parse(text);
  if (Array.isArray(data)) return typeof data[0] === 'object' ? fromObjects(data) : null;
  const inner = Object.values(data).find((v) => Array.isArray(v) && v[0] && typeof v[0] === 'object' && !Array.isArray(v[0]));
  if (inner) return fromObjects(inner);
  const entries = Object.entries(data);
  // { "query": ["id", "id"] } or { "id": { ...fields } }
  if (entries.length && entries.every(([, v]) => Array.isArray(v))) return { columns: ['query', 'product_ids'], rows: entries };
  if (entries.length > 1 && entries.every(([, v]) => v && typeof v === 'object')) return fromObjects(entries.map(([id, v]) => ({ id, ...v })));
  return null;
}
export function parseTable(name, buf) {
  const text = buf.toString('utf8').replace(/^\ufeff/, ''), ext = extname(name).toLowerCase();
  if (ext === '.json') return parseJson(text);
  if (ext === '.jsonl' || ext === '.ndjson') return fromObjects(text.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)));
  const first = text.slice(0, text.indexOf('\n') + 1 || undefined);
  const sep = ext === '.tsv' ? '\t' : [',', '\t', ';', '|'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  return parseDelimited(text, sep);
}

const walk = (dir, depth = 0) => readdirSync(dir).filter((f) => !f.startsWith('.')).flatMap((f) => {
  const path = join(dir, f), s = statSync(path);
  return s.isDirectory() ? (depth < 5 ? walk(path, depth + 1) : []) : [path];
});

export function readFolder(dir) {
  const tables = [], images = new Map(), problems = [], others = [];
  let found = 0;
  const table = (name, read) => {
    try { const t = parseTable(name, read()); if (t?.columns.length) tables.push({ name, ...t }); else others.push(name); }
    catch (e) { problems.push(`${basename(name)}: ${e instanceof SyntaxError ? 'could not be parsed' : e.message}`); }
  };
  const workbook = (name, read) => {
    try {
      const sheets = readXlsx([...unzip(read())]).filter((s) => s.columns.some(Boolean));
      for (const { sheet, ...t } of sheets) tables.push({ name: sheets.length > 1 ? `${name}#${sheet}` : name, ...t });
    } catch (e) { problems.push(`${basename(name)}: ${e.message}`); }
  };
  for (const path of walk(dir)) {
    const name = relative(dir, path);
    if (IMAGE.test(path)) { images.set(basename(path).replace(/\.[^.]+$/, '').toLowerCase(), path); images.set(basename(path).toLowerCase(), path); continue; }
    if (/^(readme.*|mapping\.json)$/i.test(name)) continue;
    found++;
    if (/\.zip$/i.test(path)) {
      try {
        for (const e of unzip(readFileSync(path))) {
          if (TABLE.test(e.name)) table(e.name, e.read);
          else if (/\.xlsx$/i.test(e.name)) workbook(e.name, e.read);
          else others.push(e.name);
        }
      } catch (e) { problems.push(`${name}: ${e.message}`); }
    } else if (/\.xlsx$/i.test(path)) workbook(name, () => readFileSync(path));
    else if (TABLE.test(path)) table(name, () => readFileSync(path));
    else if (/\.(csv|tsv|jsonl?|ndjson)\.gz$/i.test(path)) table(name.slice(0, -3), () => gunzipSync(readFileSync(path), { maxOutputLength: MAX_BYTES }));
    else others.push(name);
  }
  return { found, tables, images, problems, others };
}
