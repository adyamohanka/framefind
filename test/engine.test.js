import test from 'node:test';
import assert from 'node:assert/strict';
import { interpret, cleanIntent } from '../src/core/interpret.js';
import { buildIndex } from '../src/core/catalog.js';
import { search } from '../src/core/search.js';
import { DEMO_CATALOGUE } from '../demo/catalogue.js';

const index = buildIndex(DEMO_CATALOGUE);
const read = (q) => interpret(q, index), run = (q, o) => search(index, read(q), o);

test('the core demo query is fully understood', () => {
  const it = read('Translucent warm-pink frames, kind of between round and square, for a wide face, under ₹2,500.');
  assert.deepEqual([it.colours, it.tones, it.finish, it.shapes, it.shapeMode, it.budget.max, it.fit], [['pink'], ['warm'], 'translucent', ['round', 'square'], 'blend', 2500, 'wide']);
  assert.deepEqual(it.unused, []);
});
test('the core demo query returns full matches first, all inside the limits', () => {
  const r = run('Translucent warm-pink frames, kind of between round and square, for a wide face, under ₹2,500.', { limit: 60 });
  assert.ok(r.fullCount >= 1 && r.results[0].full);
  for (const x of r.results) { assert.ok(x.price <= 2500); assert.ok(['wide', 'extra-wide'].includes(x.fit)); }
});
test('budgets are read in the ways people write them', () => {
  for (const [q, min, max] of [['below 2k', null, 2000], ['Rs. 1,500 max', null, 1500], ['between 1000 and 2000', 1000, 2000], ['1k to 2k', 1000, 2000], ['above 3000', 3000, null], ['around ₹2000', 1600, 2400], ['2500 budget', null, 2500]]) {
    assert.deepEqual(read(`black frames ${q}`).budget, { min, max }, q);
  }
});
test('a face shape is not mistaken for a frame shape', () => {
  const it = read('square frames for a round face');
  assert.deepEqual([it.shapes, it.faceShape], [['square'], 'round']);
});
test('spelling, synonyms and exclusions', () => {
  assert.deepEqual(read('rectange frames').shapes, ['rectangle']);
  assert.equal(read('transperent frames').finish, 'transparent');
  assert.deepEqual(read('cateye').shapes, ['cat-eye']);
  assert.deepEqual(read('gold frames, not black').exclude.colours, ['black']);
  assert.deepEqual(read('blue cut lenses').colours, []);
});
test('missing data is reported, never guessed', () => {
  const ix = buildIndex([{ id: 'a', name: 'Plain', shape: 'Round', price: 900 }]);
  const r = search(ix, interpret('translucent round', ix));
  assert.equal(r.fullCount, 0);
  assert.match(r.results[0].caveats.join(' '), /Transparency isn’t listed/);
});
test('a frame with no listed size is left out of a fit search', () => {
  const ix = buildIndex([{ id: 'a', shape: 'Round' }, { id: 'b', shape: 'Round', size: 'Wide' }]);
  assert.deepEqual(search(ix, interpret('round for wide face', ix)).results.map((r) => r.id), ['b']);
});
test('relaxing offers real alternatives and never breaks a limit by itself', () => {
  const r = run('gold aviator for a wide face');
  assert.equal(r.fullCount, 0);
  assert.ok(r.relax.some((x) => x.key === 'colour') && r.relax.some((x) => x.key === 'fit'));
  const none = run('black frames under 300');
  assert.equal(none.total, 0); assert.equal(none.relax[0].key, 'budget');
});
test('filters narrow results and hostile input is cleaned', () => {
  assert.ok(run('pink', { filters: { shapes: ['panto'] } }).results.every((r) => r.shapes.includes('panto')));
  for (const bad of [null, 5, { colours: 'x', budget: 'y' }, { shapes: ['zzz'], fit: 'constructor', finish: '<b>' }, { colours: ['constructor'], shapes: ['toString'], category: 'valueOf' }]) search(index, cleanIntent(bad), { filters: bad });
});
test('Hinglish, build, measured face width and "like this" searches', () => {
  const it = read('halka kala chashma gol chehre ke liye');
  assert.deepEqual([it.build, it.colours, it.faceShape, it.shapes], ['light', ['black'], 'round', []]);
  assert.deepEqual(read('my face is 140 mm wide').fitRange, { min: 135, max: 145 });
  const like = interpret('but matte black', index, { reference: 'DEMO-034' });
  assert.deepEqual([like.shapes, like.colours, like.tones], [['aviator'], ['black'], ['matte']]);
  assert.ok(search(index, like, { limit: 60 }).results.every((r) => r.id !== 'DEMO-034'));
});
