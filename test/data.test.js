// Uses invented files shaped like the handbook's description. No real data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync, crc32 } from 'node:zlib';
import { createApp } from '../server.js';
import { loadData } from '../src/data/load.js';
import { evaluate, collectLabels, splitOf } from '../src/core/evaluate.js';
import { interpret } from '../src/core/interpret.js';
import { search } from '../src/core/search.js';
import { parseDelimited } from '../src/data/files.js';

function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), z = deflateRawSync(raw), n = Buffer.from(name), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc32(raw), 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, z); dir.push(c, n); at += 30 + n.length + z.length;
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}
const folder = (t, files) => { const d = mkdtempSync(join(tmpdir(), 'ff-')); t.after(() => rmSync(d, { recursive: true })); for (const [n, b] of Object.entries(files)) writeFileSync(join(d, n), b); return d; };

const SH = ['Round', 'Square', 'Rectangle', 'Cat Eye', 'Aviator'], CO = ['Black', 'Transparent Pink', 'Gold', 'Navy Blue', 'Tortoise'], SZ = ['Narrow', 'Medium', 'Wide'];
const N = 10000;
const catalogue = `product_id,product_name,brand,frame_shape,frame_colour,frame_size,lenskart_price\n${Array.from({ length: N }, (_, i) => `${100000 + i},"Fake, model ${i}",Brand${i % 7},${SH[i % 5]},${CO[Math.floor(i / 5) % 5]},${SZ[i % 3]},${500 + (i % 50) * 100}`).join('\n')}`;
const Q = SH.flatMap((s, a) => CO.flatMap((c, b) => SZ.map((z, k) => ({ s, c, z, a, b, k }))));
const queries = `query_id,query\n${Q.map((q, i) => `q${i},${q.c} ${q.s} ${q.z}`).join('\n')}`;
const matches = `query_id,product_id\n${Q.flatMap((q, i) => Array.from({ length: N }, (_, j) => j).filter((j) => j % 5 === q.a && Math.floor(j / 5) % 5 === q.b && j % 3 === q.k).map((j) => `q${i},${100000 + j}`)).join('\n')}`;
const pack = () => zip({ 'pack/catalogue.csv': catalogue, 'pack/queries.csv': queries, 'pack/matches.csv': matches, 'pack/README.md': '# x' });

test('quoted CSV cells, Windows line endings and blank trailing cells', () => {
  assert.deepEqual(parseDelimited('a,b\r\n"x, ""y""",\r\n1,"2\n3"', ',').rows, [['x, "y"', ''], ['1', '2\n3']]);
});
test('a zipped 10,000-frame pack loads, searches quickly and evaluates', async (t) => {
  const d = loadData(folder(t, { 'track5.zip': pack() }));
  assert.equal(d.status, 'loaded'); assert.equal(d.index.products.length, N);
  const it = interpret('transparent pink round wide frames under 2000', d.index);
  for (let i = 0; i < 20; i++) search(d.index, it);
  const t0 = performance.now(); const r = search(d.index, it); const ms = performance.now() - t0;
  assert.ok(r.fullCount > 0 && ms < 150, `${ms} ms`);
  const e = await evaluate(d);
  assert.ok(e.configured && e.queries >= 20 && e.queries < 75);
  assert.ok(e.cappedRecallAt10 > 0.95 && e.recallAt10 < e.cappedRecallAt10);
  assert.ok(!JSON.stringify(e).includes('Round'), 'totals only');
});
test('variants of one search never straddle the split', () => {
  const rows = [['1', 'red round', '', 'a'], ['2', 'round frames in red please', '1', 'a']];
  const l = collectLabels({ labels: [{ name: 'l', columns: ['query_id', 'query', 'parent_query_id', 'product_id'], rows }], queries: [] });
  assert.equal(splitOf(l[0].group), splitOf(l[1].group));
});
test('one-row-per-purchase files: product kept once, buyer columns ignored, mm sizes used', (t) => {
  const d = loadData(folder(t, { 'odin.csv': 'customer_id,gender,face_shape,product_id,product_name,frame_shape,colour,frame_width_mm,lenskart_price\nc1,Female,Round,p1,A,Square,Black,142,900\nc2,Male,Oval,p1,A,Square,Black,142,900\nc3,Male,Oval,p1,A,Square,Black,142,900\nc4,Male,Oval,p2,B,Oval,Gold,125,800' }));
  assert.equal(d.index.products.length, 2);
  const p = d.index.products[0];
  assert.deepEqual([p.gender, p.shapes, p.fit, p.popularity], [null, ['square'], 'wide', 3]);
});
test('unreadable data falls back to the demo and says so', (t) => {
  assert.equal(loadData(folder(t, { 'bad.zip': 'nope' })).status, 'unavailable');
  assert.equal(loadData('/does/not/exist').status, 'demo');
});
test('the server never serves the data folder', async (t) => {
  const { server } = createApp(folder(t, { 'c.csv': catalogue }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const p of ['/data/c.csv', '/..%2fdata%2fREADME.md', '/src/core/..%2f..%2fserver.js', '/%2e%2e/package.json', '/package.json']) assert.equal((await fetch(base + p)).status, 404, p);
  const post = (b) => fetch(`${base}/api/search`, { method: 'POST', body: b });
  assert.equal((await post('{bad')).status, 400);
  const ok = await (await post(JSON.stringify({ query: 'gold round' }))).json();
  assert.ok(ok.results.length > 0 && ok.results.length <= 60);
});
test('git ignores everything in data/ except its README', () => {
  const ignored = (f) => { try { execFileSync('git', ['check-ignore', '--no-index', '-q', f]); return true; } catch { return false; } };
  try { execFileSync('git', ['rev-parse'], { stdio: 'ignore' }); } catch { return; }
  for (const f of ['data/track5_for_teams.zip', 'data/a/b.csv', 'data/x.json', 'track5_for_teams.zip', '.env']) assert.ok(ignored(f), f);
  assert.ok(!ignored('data/README.md'));
});
