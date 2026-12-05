#!/usr/bin/env node
/**
 * Build-time only: creates a production release with minified JavaScript and
 * CSS. The repository keeps readable source; deploy the release instead.
 *
 *   npm install esbuild --prefix /tmp/gps-build
 *   node tools/build-release.mjs /tmp/gps-build/node_modules/esbuild [output-dir]
 *
 * Output: <output-dir>/github-profile-studio/ (default: ./release) and, when the
 * `zip` command is available, <output-dir>/github-profile-studio.zip.
 * Each file is minified on its own, so ES module imports and paths stay intact.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esbuildDir = process.argv[2];
if (!esbuildDir) { console.error('Pass the path to the esbuild package.'); process.exit(1); }
const esbuild = await import(pathToFileURL(path.join(path.resolve(esbuildDir), 'lib/main.js')).href);
const outRoot = path.resolve(process.argv[3] || path.join(root, 'release'));
const out = path.join(outRoot, 'github-profile-studio');

// Not shipped in a release: development files, docs images, local config and runtime data.
const SKIP = [
  /^\.git(\/|$)/, /^node_modules(\/|$)/, /^release(\/|$)/, /^tools(\/|$)/, /^tests(\/|$)/, /^docs(\/|$)/,
  /^config\/config\.php$/, /^storage\/(cache|logs|counters|sessions|admin|backups)\/(?!\.gitkeep$|\.htaccess$)/,
  /^storage\/\.salt$/, /(^|\/)\.DS_Store$/,
];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const stats = { js: [0, 0, 0, 0], css: [0, 0, 0, 0], files: 0 }; // raw before/after, gzip before/after
const gz = buf => zlib.gzipSync(buf, { level: 9 }).length;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const rel = path.relative(root, abs).split(path.sep).join('/');
    if (SKIP.some(re => re.test(rel))) continue;
    if (entry.isDirectory()) { walk(abs); continue; }
    const dest = path.join(out, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const isVendor = rel.includes('/vendor/');
    const ext = path.extname(rel);
    if (!isVendor && (ext === '.js' || ext === '.css') && rel.startsWith('public/')) {
      const src = fs.readFileSync(abs, 'utf8');
      const loader = ext === '.js' ? 'js' : 'css';
      // Keep license-style comments; target browsers the app supports.
      const result = esbuild.transformSync(src, { loader, minify: true, legalComments: 'inline', target: loader === 'js' ? 'es2020' : ['chrome100', 'firefox100', 'safari15'] });
      fs.writeFileSync(dest, result.code);
      const s = stats[loader];
      s[0] += src.length; s[1] += result.code.length; s[2] += gz(src); s[3] += gz(result.code);
    } else {
      fs.copyFileSync(abs, dest);
    }
    stats.files++;
  }
}
walk(root);

const kb = n => (n / 1024).toFixed(1) + ' KB';
console.log(`Release written to ${out} (${stats.files} files)`);
for (const k of ['js', 'css']) {
  const [a, b, c, d] = stats[k];
  console.log(`  ${k.toUpperCase()}: ${kb(a)} → ${kb(b)} raw, ${kb(c)} → ${kb(d)} gzipped (−${Math.round((1 - d / c) * 100)}%)`);
}

try {
  const zipFile = path.join(outRoot, 'github-profile-studio.zip');
  fs.rmSync(zipFile, { force: true });
  execFileSync('zip', ['-qr', zipFile, 'github-profile-studio'], { cwd: outRoot });
  console.log(`  ZIP: ${zipFile}`);
} catch {
  console.log('  (zip command not found — compress the folder yourself)');
}
