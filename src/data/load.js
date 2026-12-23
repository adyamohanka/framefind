import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildIndex } from '../core/catalog.js';
import { DEMO_CATALOGUE } from '../../demo/catalogue.js';
import { readFolder } from './files.js';
import { mapCatalogue, roleOf } from './mapping.js';

const demoIndex = () => buildIndex(DEMO_CATALOGUE, { source: 'demo' });

function rowsFrom(table, map) {
  const byId = new Map(), fields = Object.entries(map);
  for (const r of table.rows) {
    const id = String(r[map.id] ?? '').trim();
    if (!id) continue;
    const seen = byId.get(id);
    // One row per purchase: keep the product once, and count how often it sold.
    if (seen) { seen.times++; continue; }
    const row = { times: 1 };
    for (const [f, i] of fields) row[f] = Array.isArray(i) ? i.map((j) => r[j]).join(' ') : r[i];
    row.id = id;
    byId.set(id, row);
  }
  const repeated = table.rows.length > byId.size * 1.5;
  for (const row of byId.values()) { if (repeated && row.popularity === undefined) row.popularity = row.times; delete row.times; }
  return byId;
}

export function loadData(dir) {
  const done = (status, message, index, extra = {}) => ({ status, message, index, labels: [], queries: [], images: new Map(), tables: [], problems: [], ...extra });
  if (!dir || !existsSync(dir)) return done('demo', 'No dataset found. Showing a small fictional demo catalogue.', demoIndex());
  let folder, override = {};
  try {
    const m = join(dir, 'mapping.json');
    if (existsSync(m)) override = JSON.parse(readFileSync(m, 'utf8'));
    folder = readFolder(dir);
  } catch (e) {
    return done('unavailable', `The data folder could not be read (${e.message}). Showing the fictional demo catalogue instead.`, demoIndex(), { problems: [e.message] });
  }
  const { tables, images, problems, others } = folder;
  if (!folder.found) return done('demo', 'No dataset found. Showing a small fictional demo catalogue.', demoIndex());
  for (const t of tables) t.role = override.roles?.[t.name] ?? roleOf(t);
  const extra = { images, tables, problems, others, override, labels: tables.filter((t) => t.role === 'labels'), queries: tables.filter((t) => t.role === 'queries') };

  try {
    const cats = tables.filter((t) => t.role === 'catalogue').map((t) => ({ t, rows: rowsFrom(t, mapCatalogue(t.columns, override.catalogue?.[t.name] ?? {})) }))
      .sort((a, b) => b.rows.size - a.rows.size);
    if (!cats.length || !cats[0].rows.size) {
      return done('unavailable', 'Files were found in data/, but none looked like a catalogue. Showing the fictional demo catalogue instead. Run “npm run inspect” to see why.', demoIndex(), extra);
    }
    // The largest file is the catalogue. Others only fill its gaps for the same product ID.
    const main = cats[0].rows;
    for (const { rows } of cats.slice(1)) for (const [id, row] of rows) {
      const target = main.get(id);
      if (target) for (const [f, v] of Object.entries(row)) if ((target[f] ?? '') === '') target[f] = v;
    }
    const index = buildIndex(main.values(), { source: 'local' });
    return done('loaded', `Local catalogue loaded: ${index.products.length.toLocaleString('en-IN')} frames.`, index, extra);
  } catch (e) {
    return done('unavailable', `The catalogue could not be loaded (${e.message}). Showing the fictional demo catalogue instead.`, demoIndex(), { ...extra, problems: [...problems, e.message] });
  }
}
