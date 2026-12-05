/**
 * ASENSE Production Static Builder (scripts/build-dist.mjs)
 * - Verifies Node.js syntax of server-side API endpoints
 * - Assembles clean `dist/` output directory for Vercel static hosting (preserving /public/* and /vendor/supabase.js)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

// 1. Syntax-check critical JS modules
for (const file of ['scripts/dev-server.mjs', 'api/aisense.js', 'api/config.js', 'i18n.js', 'i18n-en.js', 'auth.js', 'script.js']) {
  execFileSync(process.execPath, ['--check', path.join(ROOT, file)], { stdio: 'inherit' });
}

// 2. Clean and recreate dist/
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

const ALLOWED_EXT = new Set(['.html', '.css', '.js', '.png', '.jpg', '.jpeg', '.svg', '.webp', '.ico', '.webmanifest', '.json']);
const SKIP_FILES = new Set(['package.json', 'package-lock.json', 'vercel.json', 'server.mjs']);

for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  if (entry.name.startsWith('.') || SKIP_FILES.has(entry.name)) continue;
  const ext = path.extname(entry.name).toLowerCase();
  if (!ALLOWED_EXT.has(ext)) continue;
  fs.copyFileSync(path.join(ROOT, entry.name), path.join(DIST, entry.name));
}

// 3. Copy public/ (HDRI, PBR textures, GLB models) -> dist/public/
const pubSrc = path.join(ROOT, 'public');
if (fs.existsSync(pubSrc)) {
  fs.cpSync(pubSrc, path.join(DIST, 'public'), { recursive: true });
}

// 4. Copy @supabase/supabase-js UMD bundle -> dist/vendor/supabase.js
const sbUmd = path.join(ROOT, 'node_modules', '@supabase', 'supabase-js', 'dist', 'umd', 'supabase.js');
if (fs.existsSync(sbUmd)) {
  fs.mkdirSync(path.join(DIST, 'vendor'), { recursive: true });
  fs.copyFileSync(sbUmd, path.join(DIST, 'vendor', 'supabase.js'));
}

console.log('ASENSE dist/ build complete:', fs.readdirSync(DIST).length, 'top-level entries');
