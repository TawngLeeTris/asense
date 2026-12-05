/**
 * ASENSE Local Node.js Development & Production Server (server.mjs)
 * - Automatically loads .env.local and .env into process.env
 * - Serves all static HTML/CSS/JS/3D assets with flat path rewrites (/css/*, /script/*, /img/*, /models/*, /html/*)
 * - Runs server-side API endpoints: /api/config, /api/aisense, /support/chat, /explain
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import aisenseHandler from './api/aisense.js';
import configHandler from './api/config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);

function loadEnvFile(filename) {
  const full = path.join(__dirname, filename);
  if (!fs.existsSync(full)) return;
  const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile('.env.local');
loadEnvFile('.env');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.hdr': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.ico': 'image/x-icon',
};

const PREFIX_REWRITES = ['/css/', '/script/', '/img/', '/models/', '/html/'];
const DEMO_WELLS = [
  { id: 'demo-1', type: 'well', name: 'Giếng mẫu 1', lat: 10.46, lng: 105.635, as_ppb: 4, fe_mgl: 1.2, method: 'lab', date: '2026-09-10', note: 'Dữ liệu minh họa' },
  { id: 'demo-2', type: 'well', name: 'Giếng mẫu 2', lat: 10.80, lng: 105.24, as_ppb: 62, fe_mgl: 0.4, method: 'lab', date: '2026-09-12', note: 'Dữ liệu minh họa' },
  { id: 'demo-3', type: 'well', name: 'Giếng mẫu 3', lat: 10.37, lng: 105.43, as_ppb: 23, fe_mgl: 2.1, method: 'ai', date: '2026-09-15', note: 'Dữ liệu minh họa' },
  { id: 'demo-4', type: 'station', name: 'Trạm nước sạch mẫu 1', lat: 10.41, lng: 105.56, as_ppb: null, fe_mgl: null, method: '', date: '', note: 'Dữ liệu minh họa' },
];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  if (pathname === '/api/config') return configHandler(req, res);
  if (pathname === '/api/aisense' || pathname === '/support/chat' || pathname === '/explain') {
    return aisenseHandler(req, res);
  }
  if (pathname === '/api/me') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.statusCode = 200;
    res.end(JSON.stringify({ user: null }));
    return;
  }
  if (pathname === '/wells') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.statusCode = 200;
    res.end(JSON.stringify(DEMO_WELLS));
    return;
  }
  if (pathname === '/vendor/supabase.js') {
    const sbPath = path.join(__dirname, 'node_modules', '@supabase', 'supabase-js', 'dist', 'umd', 'supabase.js');
    if (fs.existsSync(sbPath)) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      fs.createReadStream(sbPath).pipe(res);
      return;
    }
  }

  let relPath = pathname === '/' ? '/index.html' : pathname;
  for (const prefix of PREFIX_REWRITES) {
    if (relPath.startsWith(prefix)) {
      const candidate = '/' + relPath.slice(prefix.length);
      if (fs.existsSync(path.join(__dirname, candidate))) {
        relPath = candidate;
        break;
      }
    }
  }

  // Block direct static access to sensitive files
  const baseName = path.basename(relPath).toLowerCase();
  if (baseName.startsWith('.env') || relPath.startsWith('/supabase/') || relPath.startsWith('/api/')) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  const filePath = path.normalize(path.join(__dirname, relPath));
  if (!filePath.startsWith(__dirname) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.statusCode = 404;
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store');
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`ASENSE server running at http://127.0.0.1:${PORT}`);
});
