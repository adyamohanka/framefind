// Prints file names, column names, row counts and coverage. Never prints row values.
import { resolve } from 'node:path';
import { loadData } from '../src/data/load.js';
import { mapCatalogue, mapQueries } from '../src/data/mapping.js';
const d = loadData(resolve(process.env.FRAMEFIND_DATA ?? 'data'));
console.log(`Status: ${d.status}. ${d.message}\n`);
for (const t of d.tables) {
  console.log(`${t.name}  [${t.role}]  ${t.rows.length.toLocaleString('en-IN')} rows`);
  console.log(`  columns: ${t.columns.join(', ')}`);
  const m = t.role === 'catalogue' ? mapCatalogue(t.columns, d.override?.catalogue?.[t.name]) : ['labels', 'queries'].includes(t.role) ? mapQueries(t.columns, d.override?.queries?.[t.name]) : {};
  const used = Object.entries(m).filter(([, i]) => (Array.isArray(i) ? i.length : i >= 0)).map(([f, i]) => `${f} <- ${[i].flat().map((j) => t.columns[j]).join(' + ')}`);
  if (used.length) console.log(`  used as: ${used.join(', ')}`);
  console.log();
}
if (d.others?.length) console.log(`Not read: ${d.others.length} other files (${[...new Set(d.others.map((f) => f.split('.').at(-1)))].join(', ')})`);
if (d.problems.length) console.log(`Problems: ${d.problems.join('; ')}`);
if (d.status === 'loaded') console.log('Coverage:', Object.entries(d.index.coverage).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}%`).join(', '));
