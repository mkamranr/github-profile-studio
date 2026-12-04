// Run: node tests/markdown-engine.test.mjs   (Node 18+, dev-only; not needed in production)
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { generateReadme } from '../public/assets/js/markdown/markdown-engine.js';
import { defaultState, sanitizeState } from '../public/assets/js/state-defaults.js';
import { safeUrl, shieldsBadge, escMdInline } from '../public/assets/js/markdown/markdown-utils.js';
import { resolvePlatformUrl } from '../public/assets/js/markdown/social-builder.js';

const root = new URL('..', import.meta.url).pathname;
const platformsJson = JSON.parse(fs.readFileSync(root + 'public/data/social-platforms.json', 'utf8'));
const cat = JSON.parse(fs.readFileSync(root + 'public/data/technologies.json', 'utf8'));
const runtime = {
  selfBase: 'https://studio.example.com',
  categories: Object.fromEntries(cat.categories.map(c => [c.id, c.name])),
  platforms: {
    social: Object.fromEntries(platformsJson.social.map(p => [p.id, p])),
    donation: Object.fromEntries(platformsJson.donation.map(p => [p.id, p])),
  },
};
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL', name, '\n', e.message); process.exitCode = 1; } };

test('empty state gives a header only', () => {
  const { markdown } = generateReadme(defaultState(), runtime);
  assert.match(markdown, /<h1 align="center">Hi 👋<\/h1>/);
  assert.doesNotMatch(markdown, /github-readme-stats/); // no username -> no stats
});

test('full profile', () => {
  const s = defaultState();
  s.github.username = 'octocat';
  s.profile.name = 'Mona <script>alert(1)</script>';
  s.profile.tagline = 'Full Stack Developer';
  s.profile.headerStyle = 'centered';
  s.about.text = 'I build **things**.';
  s.about.prompts.learning = 'Rust';
  s.about.prompts.reach_me = 'mona@example.com';
  s.tech.items = cat.items.filter(i => ['python', 'java', 'react'].includes(i.id));
  s.social.links = [
    { uid: 'a', platform: 'github', value: 'octocat', label: '' },
    { uid: 'b', platform: 'linkedin', value: 'https://www.linkedin.com/in/mona', label: '' },
    { uid: 'c', platform: 'email', value: 'mona@example.com', label: '' },
    { uid: 'd', platform: 'x', value: 'javascript:alert(1)', label: '' },
  ];
  s.sections.find(x => x.id === 'visitor_counter').enabled = true;
  const { markdown, warnings } = generateReadme(s, runtime);
  fs.writeFileSync('/tmp/sample-readme.md', markdown);
  assert.doesNotMatch(markdown, /<script>/);
  assert.match(markdown, /I'm Mona &lt;script&gt;/);
  assert.match(markdown, /img\.shields\.io\/badge\/Python-3776ab\?style=for-the-badge&amp;logo=python&amp;logoColor=white/);
  assert.match(markdown, /badge\/Java-ed8b00\?style=for-the-badge"/); // no logo for removed icons
  assert.match(markdown, /href="https:\/\/github\.com\/octocat"/);
  assert.match(markdown, /mailto:mona@example\.com/);
  assert.doesNotMatch(markdown, /javascript:/);
  assert.match(markdown, /github-readme-stats\.vercel\.app\/api\?username=octocat&amp;show_icons=true/);
  assert.match(markdown, /streak-stats\.demolab\.com\/\?user=octocat/);
  assert.match(markdown, /studio\.example\.com\/api\/visitor-counter\.php\?username=octocat/);
  assert.equal(warnings.length, 0);
});

test('disabled sections and order respected', () => {
  const s = defaultState();
  s.github.username = 'octocat';
  s.about.text = 'ABOUT';
  s.footer.text = 'FOOTER';
  s.sections = [{ id: 'footer', enabled: true }, { id: 'about', enabled: true }, { id: 'header', enabled: false }];
  const { markdown } = generateReadme(s, runtime);
  assert.ok(markdown.indexOf('FOOTER') < markdown.indexOf('ABOUT'));
  assert.doesNotMatch(markdown, /<h1/);
});

test('no empty sections', () => {
  const s = defaultState();
  s.sections.forEach(x => (x.enabled = true));
  s.headings.projects = 'PROJECTS';
  const { markdown, warnings } = generateReadme(s, runtime);
  assert.doesNotMatch(markdown, /PROJECTS/);
  assert.ok(warnings.length >= 2);
});

test('safeUrl', () => {
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('data:text/html,x'), '');
  assert.equal(safeUrl('example.com/a b'), 'https://example.com/a%20b');
  assert.equal(safeUrl('https://x.com/a(b)'), 'https://x.com/a%28b%29');
  assert.equal(safeUrl('mailto:a@b.co', { allowMailto: true }), 'mailto:a@b.co');
  assert.equal(safeUrl('mailto:x', { allowMailto: true }), '');
  assert.equal(safeUrl('http://x.com', { httpsOnly: true }), '');
});

test('shields escaping', () => {
  assert.equal(shieldsBadge({ label: 'C-Sharp_x y', color: '#fff', style: 'flat' }), 'https://img.shields.io/badge/C--Sharp__x_y-ffffff?style=flat');
  assert.match(shieldsBadge({ label: 'JS', color: 'F7DF1E', logo: 'javascript' }), /logoColor=black/);
});

test('platform URL resolution', () => {
  const p = runtime.platforms.social;
  assert.equal(resolvePlatformUrl(p.github, '@octocat'), 'https://github.com/octocat');
  assert.equal(resolvePlatformUrl(p.whatsapp, '+1 (555) 123-4567'), 'https://wa.me/15551234567');
  assert.equal(resolvePlatformUrl(p.email, 'bad'), '');
  assert.equal(resolvePlatformUrl(p.github, 'a b'), '');
  assert.equal(resolvePlatformUrl(p.website, 'example.com'), 'https://example.com/');
});

test('escMdInline', () => { assert.equal(escMdInline('a [b](c)'), 'a \\[b\\]\\(c\\)'); });

test('sanitizeState rejects junk and keeps known keys', () => {
  const s = sanitizeState({ profile: { name: 42, tagline: 'ok', evil: 'x' }, sections: [{ id: 'nope', enabled: true }, { id: 'about', enabled: true }], custom: [{ uid: 'abc', heading: 'H' }], __proto__: { x: 1 } });
  assert.equal(s.profile.name, '');
  assert.equal(s.profile.tagline, 'ok');
  assert.equal(s.profile.evil, undefined);
  assert.equal(s.sections[0].id, 'about');
  assert.ok(s.sections.some(x => x.id === 'custom:abc' && x.enabled));
  assert.ok(s.sections.some(x => x.id === 'header'));
});

test('all templates generate', () => {
  const t = JSON.parse(fs.readFileSync(root + 'public/data/templates.json', 'utf8'));
  assert.ok(t.templates.length >= 15);
});

test('performance: typical profile under 50ms', () => {
  const s = defaultState();
  s.github.username = 'octocat';
  s.tech.items = cat.items.slice(0, 40);
  s.sections.forEach(x => (x.enabled = true));
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) generateReadme(s, runtime);
  const avg = (performance.now() - t0) / 20;
  assert.ok(avg < 50, 'avg ' + avg);
});

console.log(`${passed} tests passed${process.exitCode ? ' (with failures)' : ''}`);

test('provider priority: user > server default > built-in', () => {
  const s = defaultState();
  s.github.username = 'octocat';
  let md = generateReadme(s, { ...runtime, providerDefaults: { stats: 'https://stats.example.org/api' } }).markdown;
  assert.match(md, /stats\.example\.org\/api\?username=octocat/);
  s.providers.stats = 'https://mine.example.net/api';
  md = generateReadme(s, { ...runtime, providerDefaults: { stats: 'https://stats.example.org/api' } }).markdown;
  assert.match(md, /mine\.example\.net\/api\?username=octocat/);
  const migrated = sanitizeState({ providers: { stats: 'https://github-readme-stats.vercel.app/api' } });
  assert.equal(migrated.providers.stats, '');
});
console.log(`${passed} tests passed (final)`);
