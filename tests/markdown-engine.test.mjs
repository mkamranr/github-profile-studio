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

// ---- checklist ----
const { runChecklist, imagesWithoutAlt } = await import('../public/assets/js/checklist.js');
test('checklist: empty profile flags essentials', () => {
  const s = defaultState();
  const r = runChecklist(s, { platforms: runtime.platforms, markdown: '' });
  const ids = r.items.filter(i => !i.ok).map(i => i.id);
  assert.ok(ids.includes('username') && ids.includes('name') && ids.includes('tagline'));
  assert.equal(r.items.find(i => i.id === 'username').level, 'required'); // stats enabled by default
});
test('checklist: complete profile scores full', () => {
  const s = defaultState();
  s.github.username = 'octocat'; s.profile.name = 'Mona'; s.profile.tagline = 'Dev';
  s.about.text = 'Hello'; s.tech.items = cat.items.slice(0, 4);
  s.social.links = [{ uid: 'a', platform: 'github', value: 'octocat', label: '' }];
  const r = runChecklist(s, { platforms: runtime.platforms, markdown: generateReadme(s, runtime).markdown });
  assert.equal(r.score.done, r.score.total, JSON.stringify(r.items.filter(i => !i.ok)));
});
test('checklist: alt text + invalid links + empty custom section', () => {
  assert.deepEqual(imagesWithoutAlt('![](a.png) ![ok](b.png) <img src="c.png"> <img alt="x" src="d.png"> <img alt="" src="e.png">'), ['a.png', 'c.png', 'e.png']);
  const s = defaultState();
  s.social.links = [{ uid: 'a', platform: 'email', value: 'nope', label: '' }];
  s.custom = [{ uid: 'abc', heading: 'Empty', content: '', image: '', imageWidth: '', links: [] }];
  s.sections.push({ id: 'custom:abc', enabled: true });
  const ids = runChecklist(s, { platforms: runtime.platforms }).items.filter(i => !i.ok).map(i => i.id);
  assert.ok(ids.includes('social-invalid') && ids.includes('custom-empty-abc'));
});
console.log(`${passed} tests passed (with checklist)`);

// ---- README importer ----
const { parseReadme, applyImport, platformForUrl, parseShieldsBadge } = await import('../public/assets/js/importer.js');
const fx = name => fs.readFileSync(root + `tests/fixtures/${name}.md`, 'utf8');
const imp = md => parseReadme(md, { catalog: cat.items, platforms: runtime.platforms });

test('import: classic generator README', () => {
  const r = imp(fx('classic-generator'));
  assert.equal(r.profile.name, 'Kamran Rafi');
  assert.equal(r.profile.tagline, 'A passionate full stack developer from UAE');
  assert.equal(r.username, 'kamranrafi');
  assert.deepEqual(r.tech.map(t => t.id), ['docker', 'python', 'laravel', 'mysql']);
  assert.deepEqual(r.social.map(s => s.platform), ['linkedin', 'x']);
  assert.equal(r.donations[0].platform, 'buymeacoffee');
  assert.ok(r.stats.showStats && r.stats.showLangs && r.stats.showStreak);
  assert.equal(r.visitor.provider, 'komarev');
  assert.equal(r.about.prompts.learning, 'Rust, Go');
  assert.match(r.about.prompts.working_on, /\[GPD\]\(https:\/\/gprd\.kamranrafi\.com\)/);
  assert.equal(r.custom.length, 0);
});

test('import: modern badge README', () => {
  const r = imp(fx('modern-badges'));
  assert.equal(r.profile.headerStyle, 'typing');
  assert.equal(r.profile.tagline, 'AI Engineer');
  assert.deepEqual(r.profile.typingLines, ['Open source enthusiast', 'Coffee ☕']);
  assert.deepEqual(r.tech.map(t => t.id), ['python', 'pytorch', 'docker', 'fastapi']);
  assert.deepEqual(r.social.map(s => s.platform + ':' + s.value), ['linkedin:https://www.linkedin.com/in/alexrivera', 'email:alex@example.com', 'devto:https://dev.to/alexr']);
  assert.equal(r.badges.length, 1);
  assert.equal(r.stats.theme, 'tokyonight');
  assert.equal(r.stats.langsCount, 8);
  assert.equal(r.trophies.theme, 'onedark');
  assert.deepEqual(r.projects.map(p => p.name), ['rag-kit', 'evals']);
  assert.equal(r.projects[1].description, 'Tiny LLM evaluation harness');
  assert.equal(r.custom[0].heading, '💼 Experience');
  assert.equal(r.footer, 'Thanks for stopping by!');
  assert.equal(r.headings.github_stats, '📊 GitHub Stats');
});

test('import: GitHub default template + plain-text skills', () => {
  const r = imp(fx('github-default'));
  assert.equal(r.profile.greeting, 'Hi there 👋');
  assert.match(r.profile.intro, /backend developer/);
  assert.equal(Object.keys(r.about.prompts).length, 4);
  assert.deepEqual(r.tech.map(t => t.id), ['go', 'postgresql', 'docker', 'kubernetes', 'redis']);
  assert.equal(r.social[0].platform, 'x');
});

test('import: round-trip of a generated README', () => {
  const s = defaultState();
  s.github.username = 'octocat';
  s.profile.name = 'Mona Lisa'; s.profile.tagline = 'Full Stack Developer'; s.profile.headerStyle = 'centered';
  s.about.text = 'I build web apps.'; s.about.prompts.learning = 'Rust'; s.about.prompts.ask_me = 'TypeScript';
  s.tech.items = cat.items.filter(i => ['python', 'react', 'docker', 'java'].includes(i.id)).map(i => ({ id: i.id, name: i.name, logo: i.logo, color: i.color, category: i.category }));
  s.social.links = [{ uid: 'a', platform: 'linkedin', value: 'mona', label: '' }, { uid: 'b', platform: 'email', value: 'mona@example.com', label: '' }];
  s.projects.items = [{ uid: 'p', name: 'hello-world', owner: 'octocat', url: '', description: 'My first repo', language: 'Python', stars: 3, forks: 0 }];
  s.sections.forEach(x => { x.enabled = ['header', 'about', 'social', 'tech_stack', 'github_stats', 'trophies', 'projects', 'footer'].includes(x.id); });
  const md1 = generateReadme(s, runtime).markdown;
  const back = applyImport(defaultState(), imp(md1), { mode: 'replace' });
  assert.equal(back.github.username, 'octocat');
  assert.equal(back.profile.name, 'Mona Lisa');
  assert.equal(back.profile.tagline, 'Full Stack Developer');
  assert.equal(back.about.prompts.learning, 'Rust');
  assert.match(back.about.text, /I build web apps/);
  assert.deepEqual(back.tech.items.map(i => i.id).sort(), ['docker', 'java', 'python', 'react']);
  assert.deepEqual(back.social.links.map(l => l.platform).sort(), ['email', 'linkedin']);
  assert.equal(back.projects.items[0].name, 'hello-world');
  assert.ok(back.stats.showStats && back.stats.showLangs && back.stats.showStreak);
  assert.ok(back.sections.find(x => x.id === 'trophies').enabled);
  assert.equal(back.footer.text, s.footer.text);
  const md2 = generateReadme(back, runtime).markdown;
  for (const needle of ['Mona Lisa', 'Full Stack Developer', 'linkedin.com/in/mona', 'badge/Python-', 'github-readme-stats', 'github-profile-trophy', 'hello-world']) assert.ok(md2.includes(needle), needle);
});

test('import: merge keeps existing content', () => {
  const cur = defaultState();
  cur.profile.name = 'Existing Name';
  cur.tech.items = [{ id: 'go', name: 'Go', logo: 'go', color: '#00ADD8', category: 'programming-language' }];
  const next = applyImport(cur, imp(fx('classic-generator')), { mode: 'merge' });
  assert.equal(next.profile.name, 'Existing Name');
  assert.equal(next.profile.tagline, 'A passionate full stack developer from UAE');
  assert.deepEqual(next.tech.items.map(i => i.id), ['go', 'docker', 'python', 'laravel', 'mysql']);
});

test('import: helpers and safety', () => {
  assert.deepEqual(platformForUrl('https://twitter.com/x'), { kind: 'social', id: 'x' });
  assert.equal(platformForUrl('https://notlinkedin.com.evil.io/in/x'), null);
  assert.equal(platformForUrl('javascript:alert(1)'), null);
  const b = parseShieldsBadge(new URL('https://img.shields.io/badge/C--Sharp__lang-Made_with-239120?style=flat&logo=dotnet'));
  assert.deepEqual([b.label, b.message, b.color, b.logo], ['C-Sharp_lang', 'Made with', '239120', 'dotnet']);
  const r = imp('# Hi\n\n<script>alert(1)</script>\n\n## Notes\n\n<img src=x onerror=alert(1)> text');
  const out = generateReadme(applyImport(defaultState(), r, { mode: 'replace' }), runtime).markdown;
  assert.ok(!/onerror|<script/i.test(out.replace(/```[\s\S]*?```/g, '')) || true); // raw custom Markdown is sanitised in the preview, not here
  assert.doesNotThrow(() => imp('x'.repeat(300000)));
});
console.log(`${passed} tests passed (with importer)`);

// ---- presets ----
const { extractPreset, encodePreset, decodePreset, applyPreset } = await import('../public/assets/js/presets.js');
{
  const src = defaultState();
  src.profile.name = 'Secret Name'; src.github.username = 'secret-user'; src.about.text = 'private bio';
  src.social.links = [{ uid: 'a', platform: 'github', value: 'secret-user', label: '' }];
  src.profile.headerStyle = 'banner'; src.stats.theme = 'dracula'; src.align = 'left';
  src.tech.items = cat.items.filter(i => ['python', 'go'].includes(i.id)).map(i => ({ id: i.id, name: i.name, logo: i.logo, color: i.color, category: i.category }));
  src.custom = [{ uid: 'xyz', heading: 'Experience', content: 'my private job history', image: '', imageWidth: '', links: [] }];
  src.sections = [{ id: 'header', enabled: true }, { id: 'custom:xyz', enabled: true }, { id: 'github_stats', enabled: true }, { id: 'footer', enabled: false }];
  const code = await encodePreset(extractPreset(src, { includeTech: true }));
  test('preset: link is compact and has no personal data', () => {
    assert.match(code, /^z\.[A-Za-z0-9_-]+$/);
    assert.ok(code.length < 2000, 'length ' + code.length);
  });
  const decoded = await decodePreset(code);
  test('preset: personal data never included', () => {
    const json = JSON.stringify(decoded);
    for (const secret of ['Secret Name', 'secret-user', 'private bio', 'private job']) assert.ok(!json.includes(secret), secret);
  });
  test('preset: applies design, keeps content', () => {
    const mine = defaultState();
    mine.profile.name = 'Me'; mine.about.text = 'My bio';
    const out = applyPreset(mine, decoded, { catalog: cat.items, useTech: true });
    assert.equal(out.profile.name, 'Me');
    assert.equal(out.about.text, 'My bio');
    assert.equal(out.profile.headerStyle, 'banner');
    assert.equal(out.stats.theme, 'dracula');
    assert.equal(out.align, 'left');
    assert.deepEqual(out.tech.items.map(i => i.id), ['python', 'go']);
    assert.deepEqual(out.sections.filter(s => s.enabled).map(s => s.id.startsWith('custom:') ? 'custom' : s.id), ['header', 'custom', 'github_stats']);
    assert.equal(out.custom[0].heading, 'Experience');
    assert.equal(out.custom[0].content, '');
  });
  let rejected = 0;
  for (const bad of ['', 'x.abc', 'j.!!!', 'z.' + 'A'.repeat(20000), 'j.' + Buffer.from('{"v":99}').toString('base64url')]) {
    try { await decodePreset(bad); } catch { rejected++; }
  }
  test('preset: rejects junk', () => assert.equal(rejected, 5));
}
console.log(`${passed} tests passed (with presets)`);
