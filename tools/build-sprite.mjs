#!/usr/bin/env node
// Build-time only: bundles the Lucide icons the UI uses into one SVG sprite.
// Usage: node tools/build-sprite.mjs /path/to/node_modules/lucide-static
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(process.argv[2], 'icons');
const names = ['user','layout-template','layers','code-xml','chart-column','share-2','award','trophy','folder-git-2','heart','smile','eye','file-plus-2','settings','sun','moon','copy','download','search','x','plus','trash-2','grip-vertical','chevron-up','chevron-down','undo-2','redo-2','upload','rotate-ccw','sparkles','zap','rocket','play','external-link','menu','check','circle-alert','info','loader-circle','refresh-cw','panel-right','blocks','badge','star','git-fork','book-open','arrow-right','list-ordered','pencil','shield-check','gauge','smartphone','lock','image','link','globe','map-pin','mail','quote','monitor','file-code-2','wand-sparkles','palette','hand-heart','house'];
let out = '<svg xmlns="http://www.w3.org/2000/svg"><!-- Lucide icons, ISC License (c) Lucide Contributors -->';
for (const n of names) {
  const svg = fs.readFileSync(path.join(dir, n + '.svg'), 'utf8');
  const inner = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s*\n\s*/g, '');
  out += `<symbol id="i-${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</symbol>`;
}
// GitHub mark from Simple Icons (CC0), as a filled symbol
const gh = fs.readFileSync(path.join(root, 'public/assets/icons/social/github.svg'), 'utf8').match(/<path d="([^"]+)"/)[1];
out += `<symbol id="i-github" viewBox="0 0 24 24"><path fill="currentColor" d="${gh}"/></symbol></svg>`;
fs.writeFileSync(path.join(root, 'public/assets/icons/general/sprite.svg'), out);
fs.copyFileSync(path.join(process.argv[2], 'LICENSE'), path.join(root, 'public/assets/icons/general/LUCIDE-LICENSE.txt'));
console.log('sprite symbols:', names.length + 1, 'bytes:', out.length);
