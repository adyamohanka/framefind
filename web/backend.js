// Talks to the local server. On a static host with no server, it runs the same
// search code in the browser over the fictional demo catalogue.
let mode = null, local = null;

async function call(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!(r.headers.get('content-type') ?? '').includes('json')) throw Object.assign(new Error('no server'), { noServer: true });
  if (!r.ok) throw new Error('The search server returned an error.');
  return r.json();
}
export async function status() {
  try { const s = await call('./api/status'); mode = 'server'; return s; } catch (e) {
    if (!e.noServer) throw e;
    const [c, i, s, d] = await Promise.all([import('./src/core/catalog.js'), import('./src/core/interpret.js'), import('./src/core/search.js'), import('./demo/catalogue.js')]);
    local = { ...i, ...s, index: c.buildIndex(d.DEMO_CATALOGUE) }; mode = 'browser';
    return { status: 'demo', message: 'Fictional demo catalogue.', frames: local.index.products.length };
  }
}
export async function find(request) {
  if (mode !== 'browser') return call('./api/search', request);
  const t0 = performance.now();
  const intent = typeof request.query === 'string' ? local.interpret(request.query, local.index, { reference: request.reference }) : local.cleanIntent(request.intent);
  return { intent, ...local.search(local.index, intent, request), ms: performance.now() - t0 };
}
export async function relevance() {
  return mode === 'browser' ? { configured: false, reason: 'The demo catalogue has no labelled queries.' } : call('./api/evaluation', {});
}
