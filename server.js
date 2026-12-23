import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadData } from './src/data/load.js';
import { interpret, cleanIntent } from './src/core/interpret.js';
import { search } from './src/core/search.js';
import { evaluate } from './src/core/evaluate.js';
import { normalise } from './src/core/text.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif' };
// Only these folders are ever served. data/ is not one of them.
const PUBLIC = { '/src/core/': 'src/core', '/demo/': 'demo', '/': 'web' };

const firstUrl = (raw) => String(raw).match(/https?:\/\/[^\s"',\]|]+/)?.[0] ?? null;
function localImage(data, p) {
  const names = [p.id, ...(p.image && !firstUrl(p.image) ? [p.image.split(/[\\/]/).at(-1)] : [])];
  return names.map((n) => data.images.get(String(n).toLowerCase())).find(Boolean) ?? null;
}

export function createApp(dataDir) {
  const data = loadData(dataDir), { index } = data;
  let evaluation = null;
  const withImages = (res) => {
    for (const r of res.results) {
      const p = index.byId.get(normalise(r.id));
      r.image = localImage(data, p) ? `/api/image/${encodeURIComponent(p.id)}` : p.image ? firstUrl(p.image) : null;
      r.imageSide = r.image && p.imageSide ? firstUrl(p.imageSide) : null;
      delete r.hasImage;
    }
    return res;
  };
  const file = (res, path) => {
    res.writeHead(200, { 'content-type': TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    createReadStream(path).on('error', () => res.destroy()).pipe(res);
  };
  const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(body)); };
  const body = async (req) => {
    let s = '';
    for await (const c of req) { s += c; if (s.length > 50_000) throw new Error('too large'); }
    return JSON.parse(s || '{}');
  };

  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (path === '/api/status') return json(res, 200, { status: data.status, message: data.message, frames: index.products.length, coverage: index.coverage });
      if (path === '/api/search' && req.method === 'POST') {
        const b = await body(req), t0 = performance.now();
        const intent = typeof b.query === 'string' ? interpret(b.query, index, { reference: typeof b.reference === 'string' ? b.reference : null }) : cleanIntent(b.intent);
        const out = withImages(search(index, intent, { filters: b.filters, limit: b.limit ?? 24 }));
        return json(res, 200, { intent, ...out, ms: performance.now() - t0 });
      }
      if (path === '/api/evaluation' && req.method === 'POST') return json(res, 200, await (evaluation ??= evaluate(data)));
      if (path.startsWith('/api/image/')) {
        const p = index.byId.get(normalise(path.slice(11))), img = p && localImage(data, p);
        return img ? file(res, img) : json(res, 404, { error: 'No image' });
      }
      if (path.startsWith('/api/')) return json(res, 404, { error: 'Not found' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Method not allowed' });
      const prefix = Object.keys(PUBLIC).find((k) => path.startsWith(k)), base = resolve(ROOT, PUBLIC[prefix]);
      const target = resolve(base, `./${path.slice(prefix.length) || 'index.html'}`);
      if (!target.startsWith(base + sep) || !existsSync(target) || !statSync(target).isFile()) return json(res, 404, { error: 'Not found' });
      return file(res, target);
    } catch (e) {
      return json(res, e instanceof SyntaxError || e instanceof URIError || e.message === 'too large' ? 400 : 500, { error: 'That request could not be handled.' });
    }
  });
  return { server, data };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server, data } = createApp(process.argv.includes('--demo') ? null : resolve(process.env.FRAMEFIND_DATA ?? join(ROOT, 'data')));
  const port = Number(process.env.PORT ?? 5173), host = process.env.HOST ?? '127.0.0.1';
  server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Try: PORT=${port + 1} npm start` : e.message); process.exit(1); });
  server.listen(port, host, () => {
    console.log(`\n  FrameFind  http://localhost:${port}\n  ${data.message}`);
    if (data.problems.length) console.log(`  Problems: ${data.problems.join('; ')}`);
    console.log('  Press Ctrl+C to stop.\n');
  });
}
