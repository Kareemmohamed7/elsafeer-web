// ============================================================================
// سيرفر تطوير محلي / local development server
// ----------------------------------------------------------------------------
// بيشغّل نفس كود الـAPI اللي بيروح Vercel، مع قاعدة بيانات محلية (PGlite)
// وبيخدم ملفات الواجهة المبنية من dist. مفيد للتجربة والاختبار.
// Runs the same API code that ships to Vercel, against a local embedded
// PostgreSQL (PGlite), and serves the built front-end from dist.
// التشغيل: PGLITE_DIR=/tmp/elsafeer-db node server/dev.mjs
// ============================================================================
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(new URL('..', import.meta.url).pathname);

process.env.PGLITE_DIR = process.env.PGLITE_DIR || '/tmp/elsafeer-db';
process.env.APP_SECRET = process.env.APP_SECRET || 'local-dev-secret-please-change-123456';
process.env.OWNER_USERNAME = process.env.OWNER_USERNAME || 'kareem';
process.env.OWNER_PASSWORD = process.env.OWNER_PASSWORD || 'LocalDev12345!';

const { seed } = await import(path.join(root, 'scripts/seed.mjs'));
const handler = require(path.join(root, 'api/[...path].js'));

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

await seed();

const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/api')) {
    handler(req, res);
    return;
  }
  // ملفات الواجهة مع fallback لـ index.html / static files with SPA fallback
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  let filePath = path.join(root, 'dist', urlPath);
  if (!filePath.startsWith(path.join(root, 'dist'))) { res.statusCode = 403; res.end('forbidden'); return; }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(root, 'dist', 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
  res.end(fs.readFileSync(filePath));
});

const port = Number(process.env.PORT || 5173);
server.listen(port, () => console.log(`EL SAFEER dev server: http://localhost:${port}`));
