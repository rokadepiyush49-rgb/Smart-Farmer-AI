// Standalone Smart Farmer AI server: the same API as `npm run dev`, plus the built app from dist/.
// Usage: npm run build && npm start   (PORT defaults to 3000, HOST to 127.0.0.1)
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root); // so .env.server.local is found however the server is started
const { apiMiddleware } = await import('./app.mjs');
const { closeWorkflowDb, workflowDb } = await import('./workflow.mjs');

const dist = join(root, 'dist');
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '127.0.0.1';
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

async function fileAt(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  const path = normalize(join(dist, decoded));
  if (path !== dist && !path.startsWith(dist + sep)) return null;
  const info = await stat(path).catch(() => null);
  return info?.isFile() ? { path, size: info.size } : null;
}

async function serveStatic(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname.startsWith('/api/')) { res.writeHead(404, { 'Content-Type': 'application/json' }).end('{"error":"Not found."}'); return; }
  // Unknown paths without a file extension are app routes (/farm, /expert, ...), so they get index.html.
  const found = await fileAt(pathname);
  if (!found && extname(pathname)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found.'); return; }
  const file = found || await fileAt('/index.html');
  if (!file) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }).end('The app is not built yet. Run "npm run build", then restart the server.');
    return;
  }
  const isAsset = pathname.startsWith('/assets/') && file.path !== join(dist, 'index.html');
  res.writeHead(200, {
    'Content-Type': types[extname(file.path).toLowerCase()] || 'application/octet-stream',
    'Content-Length': file.size,
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(file.path).pipe(res);
}

const server = createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  apiMiddleware(req, res, (error) => {
    if (error) {
      console.error('Request failed:', error instanceof Error ? error.message : 'Unknown error');
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end('{"error":"Server error."}');
      return;
    }
    serveStatic(req, res).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
  });
});

server.listen(port, host, () => {
  console.log(`Smart Farmer AI is running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`);
  workflowDb().then(() => console.log('MongoDB connected.')).catch((error) => console.warn(`MongoDB is not reachable yet (${error?.name || 'Error'}: ${String(error?.message || error).replace(/mongodb(\+srv)?:\/\/[^\s@]*@/g, 'mongodb$1://***@')}). Check MONGODB_URI and the database's network access, then reload the page.`));
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close();
    closeWorkflowDb().finally(() => process.exit(0));
  });
}
