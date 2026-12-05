#!/usr/bin/env node
/**
 * Build-time only: merges tools/i18n/keys.json (English source strings) with
 * tools/i18n/<lang>.txt (numbered translations, "index|text" or "P<index>|text"
 * for patterns) into public/data/i18n/<lang>.json, and validates them.
 *
 *   node tools/build-i18n.mjs            # all languages
 *   node tools/build-i18n.mjs es fr      # selected languages
 *
 * Adding a language: copy en → <lang>.txt lines from an existing file, translate the
 * text after "|", add its native name to NAMES below, and run this script.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'tools/i18n');
const NAMES = { es: 'Español', fr: 'Français', de: 'Deutsch', 'pt-BR': 'Português (Brasil)' };
const { keys, patterns } = JSON.parse(fs.readFileSync(path.join(dir, 'keys.json'), 'utf8'));
const langs = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(dir).filter(f => f.endsWith('.txt')).map(f => f.slice(0, -4));

const placeholders = s => (s.match(/\{\w+\}/g) || []).sort().join(',');
const leading = s => (s.match(/^(\+ |[^\p{L}\p{N}\s"«“„(¡¿…]+\s)/u) || [''])[0];
let failed = false;

for (const lang of langs) {
  const lines = fs.readFileSync(path.join(dir, lang + '.txt'), 'utf8').split('\n').filter(l => l.trim());
  const strings = {};
  const pats = {};
  const seen = new Set();
  const errors = [];
  for (const line of lines) {
    const m = line.match(/^(P?)(\d+)\|(.*)$/);
    if (!m) { errors.push(`bad line: ${line.slice(0, 60)}`); continue; }
    const [, p, num, raw] = m;
    const i = Number(num);
    const text = raw.replace(/\\n/g, '\n');
    const id = p + i;
    if (seen.has(id)) errors.push(`duplicate ${id}`);
    seen.add(id);
    if (p) {
      const key = patterns[i];
      if (key === undefined) { errors.push(`unknown pattern ${id}`); continue; }
      if (placeholders(key) !== placeholders(text)) errors.push(`${id}: placeholders differ (${placeholders(key)} vs ${placeholders(text)})`);
      pats[key] = text;
    } else {
      const key = keys[i];
      if (key === undefined) { errors.push(`unknown key ${id}`); continue; }
      if ((key.match(/\n/g) || []).length !== (text.match(/\n/g) || []).length) errors.push(`${id}: line breaks differ`);
      const lead = leading(key);
      if (lead && !text.startsWith(lead)) errors.push(`${id}: should start with "${lead}"`);
      for (const url of key.match(/https?:\/\/\S+?(?=[)\s]|$)/g) || []) if (!text.includes(url)) errors.push(`${id}: missing ${url}`);
      if (text.trim()) strings[key] = text;
    }
  }
  const missingKeys = keys.map((k, i) => (seen.has(String(i)) ? null : i)).filter(x => x !== null);
  const missingPats = patterns.map((k, i) => (seen.has('P' + i) ? null : 'P' + i)).filter(Boolean);
  if (missingKeys.length) errors.push(`missing keys: ${missingKeys.slice(0, 20).join(', ')}${missingKeys.length > 20 ? '…' : ''}`);
  if (missingPats.length) errors.push(`missing patterns: ${missingPats.join(', ')}`);
  if (errors.length) { failed = true; console.error(`✗ ${lang}:\n  ` + errors.slice(0, 30).join('\n  ')); continue; }
  const out = { name: NAMES[lang] || lang, dir: 'ltr', strings, patterns: pats };
  fs.mkdirSync(path.join(root, 'public/data/i18n'), { recursive: true });
  fs.writeFileSync(path.join(root, 'public/data/i18n', lang + '.json'), JSON.stringify(out));
  console.log(`✓ ${lang}: ${Object.keys(strings).length} strings, ${Object.keys(pats).length} patterns`);
}
process.exit(failed ? 1 : 0);
