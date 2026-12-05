/**
 * Editor entry point: creates the store, wires navigation, live preview,
 * GitHub fetching, copy/download and keyboard shortcuts. Panels are loaded
 * on demand with dynamic import() to keep the first load small.
 */
import { Store } from './state-manager.js';
import { defaultState, sanitizeState, SECTION_META, isCustomSection } from './state-defaults.js';
import { generateReadme } from './markdown/markdown-engine.js';
import { createPreview } from './preview.js';
import { h, icon, toast, modal, debounce, setSprite } from './components.js';
import { fetchProfile, fetchRepositories, applyProfile, normalizeUsername } from './github.js';
import { applyTemplate } from './template-engine.js';
import { runChecklist } from './checklist.js';
import { decodePreset, applyPreset, describePreset } from './presets.js';
import { initAccount } from './account.js';
import { currentTheme } from './app.js';

const config = JSON.parse(document.getElementById('gps-config').textContent);
setSprite(config.sprite);

const PANELS = {
  profile: () => import('./panels/profile.js'),
  templates: () => import('./panels/templates.js'),
  import: () => import('./panels/import.js'),
  layout: () => import('./panels/layout.js'),
  about: () => import('./panels/about.js'),
  tech: () => import('./panels/tech.js'),
  social: () => import('./panels/social.js'),
  stats: () => import('./panels/stats.js'),
  trophies: () => import('./panels/trophies.js'),
  projects: () => import('./panels/projects.js'),
  badges: () => import('./panels/badges.js'),
  donations: () => import('./panels/donations.js'),
  fun: () => import('./panels/fun.js'),
  visitor: () => import('./panels/visitor.js'),
  custom: () => import('./panels/custom.js'),
  settings: () => import('./panels/settings.js'),
};

// Which sidebar dot reflects which section
const PANEL_SECTION = { profile: 'header', about: 'about', tech: 'tech_stack', social: 'social', stats: 'github_stats', trophies: 'trophies', projects: 'projects', badges: 'badges', donations: 'donations', fun: 'fun', visitor: 'visitor_counter' };

const CATEGORY_NAMES = {
  'programming-language': 'Languages', frontend: 'Frontend', backend: 'Backend', 'ai-ml': 'AI / ML & Data',
  database: 'Databases', 'cloud-devops': 'Cloud & DevOps', mobile: 'Mobile', testing: 'Testing', tools: 'Tools',
};

const dataCache = new Map();
const app = {
  config,
  base: config.base,
  apiBase: config.base + 'api/',
  store: new Store({ key: 'gps:state:v1', initial: defaultState(), sanitize: sanitizeState }),
  runtime: { selfBase: config.selfBase, categories: CATEGORY_NAMES, platforms: {}, providerDefaults: config.providers || {} },
  github: { profile: null, repos: null, reposPromise: null },
  current: null,
  toast,
  load(name) {
    if (!dataCache.has(name)) {
      dataCache.set(name, fetch(`${config.base}data/${name}.json`).then(r => {
        if (!r.ok) throw new Error(`Could not load ${name}`);
        return r.json();
      }).catch(e => { dataCache.delete(name); throw e; }));
    }
    return dataCache.get(name);
  },
  nav(id) { location.hash = id; },
  rerender() { if (app.current) openPanel(app.current, { keepScroll: true }); },
  async loadRepos(force = false) {
    const u = app.store.state.github.username;
    if (!u) throw new Error('Set your GitHub username first.');
    if (!force && app.github.repos && app.github.reposFor === u) return app.github.repos;
    if (!force && app.github.reposPromise) return app.github.reposPromise;
    app.github.reposPromise = (async () => {
      const all = [];
      for (let page = 1; page <= 3; page++) {
        const { items, hasMore } = await fetchRepositories(u, app.apiBase, { page });
        all.push(...items);
        if (!hasMore) break;
      }
      app.github.repos = all;
      app.github.reposFor = u;
      return all;
    })().finally(() => { app.github.reposPromise = null; });
    return app.github.reposPromise;
  },
  async applyTemplateById(id) {
    const [{ templates }, catalog] = await Promise.all([app.load('templates'), app.load('technologies').catch(() => ({ items: [] }))]);
    const tpl = templates.find(t => t.id === id);
    if (!tpl) return false;
    const next = cloneState(app.store.state);
    applyTemplate(next, tpl, catalog.items);
    app.store.replace(next);
    return tpl;
  },
};
/** State is plain JSON, so a JSON round-trip is a safe deep clone on every browser. */
function cloneState(s) { return JSON.parse(JSON.stringify(s)); }

window.GPS = app; // handy for debugging; no secrets live here

/* ---------- Preview ---------- */

const preview = createPreview({
  body: document.getElementById('pv-body'),
  source: document.getElementById('md-source'),
  stats: document.getElementById('pv-stats'),
  warnings: document.getElementById('pv-warnings'),
  selfBase: config.selfBase,
});

let lastMarkdown = '';
function update() {
  const { markdown, warnings } = generateReadme(app.store.state, app.runtime);
  lastMarkdown = markdown;
  preview.render(markdown, []); // warnings are shown as checklist items instead
  renderChecklist(runChecklist(app.store.state, { platforms: app.runtime.platforms, warnings, markdown }));
  updateChrome();
}
const updateSoon = debounce(update, 120);

/* ---------- Profile checklist (top of the preview) ---------- */
const ck = { box: document.getElementById('pv-checklist'), score: document.getElementById('ck-score'), sub: document.getElementById('ck-sub'), list: document.getElementById('ck-list') };
let lastChecklist = '';
function renderChecklist({ items, score }) {
  const key = JSON.stringify(items.map(i => [i.id, i.ok, i.title]));
  if (key === lastChecklist) return;
  lastChecklist = key;
  ck.box.hidden = false;
  const todo = items.filter(i => !i.ok && i.level !== 'tip');
  const tips = items.filter(i => !i.ok && i.level === 'tip');
  ck.score.textContent = `${score.done}/${score.total}`;
  ck.score.className = 'ck-score' + (todo.some(i => i.level === 'required') ? ' bad' : todo.length ? ' warn' : ' good');
  ck.sub.textContent = todo.length ? `${todo.length} to do` : 'All set — looking good!';
  const row = (i, kind) => h('li', { class: `ck-item ${kind}` },
    icon(i.ok ? 'check' : kind === 'tip' ? 'info' : 'circle-alert', 'icon icon-sm'),
    h('div', { class: 'ck-text' }, h('strong', { text: i.title }), i.hint ? h('span', { text: i.hint }) : null,
      i.level === 'required' && !i.ok ? h('span', { class: 'ck-tag', text: 'Important' }) : null),
    !i.ok && i.panel ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: 'Fix', 'aria-label': `Fix: ${i.title}`, on: { click: () => { app.nav(i.panel); if (window.matchMedia('(max-width: 760px)').matches) setMobileView('edit'); } } }) : null);
  const done = items.filter(i => i.ok);
  ck.list.replaceChildren(
    ...todo.sort((a, b) => (a.level === 'required' ? -1 : 0) - (b.level === 'required' ? -1 : 0)).map(i => row(i, i.level)),
    ...tips.map(i => row(i, 'tip')),
    // Each title is its own element so translations apply to it.
    done.length ? h('li', { class: 'ck-done muted' }, h('span', { text: `✓ ${done.length} done:` }), ' ',
      ...done.flatMap((i, n) => [n ? ', ' : '', h('span', { text: i.title })])) : null);
}

function updateChrome() {
  document.getElementById('btn-undo').disabled = !app.store.canUndo;
  document.getElementById('btn-redo').disabled = !app.store.canRedo;
  const enabled = new Set(app.store.state.sections.filter(s => s.enabled).map(s => s.id));
  document.querySelectorAll('.ed-nav-item').forEach(b => {
    const sec = PANEL_SECTION[b.dataset.panel];
    let on = sec ? enabled.has(sec) : false;
    if (b.dataset.panel === 'custom') on = [...enabled].some(isCustomSection);
    b.querySelector('.state-dot')?.classList.toggle('on', on);
  });
  const gh = document.getElementById('gh-username');
  if (document.activeElement !== gh) gh.value = app.store.state.github.username || '';
}

app.store.subscribe(evt => {
  if (evt.reason === 'storage-error') {
    toast('Autosave is unavailable (browser storage is full or blocked). Export your configuration to keep a copy.', 'error', { timeout: 8000 });
    return;
  }
  if (evt.reason === 'replace' || evt.reason === 'history') {
    update();
    app.rerender();
  } else if (evt.reason === 'structure') {
    // add / remove / reorder: refresh the open panel's lists, keep scroll position
    update();
    app.rerender();
  } else {
    updateSoon();
  }
});

/* ---------- Panels ---------- */

let renderToken = 0;
async function openPanel(id, { keepScroll = false } = {}) {
  if (!PANELS[id]) id = 'profile';
  const root = document.getElementById('panel-root');
  const scroller = document.getElementById('main');
  const scroll = keepScroll ? scroller.scrollTop : 0;
  const token = ++renderToken;
  const switching = app.current !== id;
  app.current = id;
  document.querySelectorAll('.ed-nav-item').forEach(b => b.setAttribute('aria-current', String(b.dataset.panel === id)));
  if (switching) root.replaceChildren(h('div', { class: 'panel-loading' }, icon('loader-circle', 'icon spin'), 'Loading…'));
  try {
    const mod = await PANELS[id]();
    if (token !== renderToken) return;
    const frag = document.createDocumentFragment();
    await mod.render(frag, app);
    if (token !== renderToken) return;
    root.replaceChildren(frag);
    scroller.scrollTop = scroll;
    if (switching && window.matchMedia('(max-width: 760px)').matches) {
      document.querySelector(`.ed-nav-item[data-panel="${id}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  } catch (err) {
    console.error(err);
    if (token !== renderToken) return;
    root.replaceChildren(h('div', { class: 'notice warn' }, 'This part of the editor failed to load. Check your connection and try again. ',
      h('button', { class: 'btn btn-sm btn-outline', type: 'button', text: 'Retry', on: { click: () => openPanel(id) } })));
  }
}

document.getElementById('ed-nav').addEventListener('click', e => {
  const b = e.target.closest('[data-panel]');
  if (!b) return;
  if (location.hash === '#' + b.dataset.panel) openPanel(b.dataset.panel);
  else location.hash = b.dataset.panel;
  setMobileView('edit');
});
window.addEventListener('hashchange', () => openPanel(location.hash.slice(1)));

/* ---------- GitHub fetch ---------- */

document.getElementById('gh-form').addEventListener('submit', async e => {
  e.preventDefault();
  const input = document.getElementById('gh-username');
  const btn = document.getElementById('gh-submit');
  const username = normalizeUsername(input.value);
  if (!username) { toast('Enter a GitHub username first.', 'info'); input.focus(); return; }
  btn.disabled = true;
  btn.replaceChildren(icon('loader-circle', 'icon spin'), h('span', { class: 'tb-label', text: 'Fetching…' }));
  try {
    const profile = await fetchProfile(username, app.apiBase);
    app.github.profile = profile;
    app.github.repos = null;
    app.github.stats = null;
    const next = cloneState(app.store.state);
    const filled = applyProfile(next, profile);
    app.store.replace(next);
    toast(filled ? `Loaded @${profile.username} — filled ${filled} empty field${filled === 1 ? '' : 's'}.` : `Loaded @${profile.username}. Your existing fields were kept.`, 'success', {
      action: app.store.canUndo ? { label: 'Undo', fn: () => app.store.undo() } : null,
    });
    app.loadRepos().catch(() => {}); // warm the repository list for the Projects panel
  } catch (err) {
    toast(err.message || 'Could not fetch the profile.', 'error', { timeout: 6000 });
  } finally {
    btn.disabled = false;
    btn.replaceChildren(icon('search'), h('span', { class: 'tb-label', text: 'Fetch Profile' }));
  }
});

/* ---------- Copy & download ---------- */

async function copyMarkdown() {
  update();
  if (!lastMarkdown) { toast('Nothing to copy yet — add some content first.', 'info'); return; }
  try {
    if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard API unavailable');
    await navigator.clipboard.writeText(lastMarkdown);
    toast('README copied to clipboard!');
  } catch {
    // Fallback 1: legacy execCommand on a hidden textarea
    const ta = h('textarea', { class: 'sr-only', 'aria-hidden': 'true' });
    ta.value = lastMarkdown;
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    if (ok) { toast('README copied to clipboard!'); return; }
    // Fallback 2: let the user copy manually
    const area = h('textarea', { class: 'md-source', readonly: true, 'aria-label': 'README Markdown' });
    area.value = lastMarkdown;
    modal({ title: 'Copy your README', body: h('div', {}, h('p', { class: 'muted', text: 'Your browser blocked automatic copying. The text is selected — press Ctrl+C (⌘C on Mac).' }), area), actions: [{ label: 'Done', primary: true }] });
    setTimeout(() => { area.focus(); area.select(); }, 30);
  }
}

function downloadMarkdown() {
  update();
  if (!lastMarkdown) { toast('Nothing to download yet — add some content first.', 'info'); return; }
  downloadFile('README.md', lastMarkdown, 'text/markdown;charset=utf-8');
  toast('README.md downloaded.');
}

export function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
app.downloadFile = downloadFile;

document.addEventListener('click', e => {
  const a = e.target.closest('[data-action]');
  if (!a) return;
  if (a.dataset.action === 'copy') copyMarkdown();
  if (a.dataset.action === 'download') downloadMarkdown();
});

/* ---------- Undo / redo & shortcuts ---------- */

document.getElementById('btn-undo').addEventListener('click', () => app.store.undo());
document.getElementById('btn-redo').addEventListener('click', () => app.store.redo());
document.addEventListener('keydown', e => {
  const mod = e.ctrlKey || e.metaKey;
  if (!mod) return;
  const inField = e.target.closest('input, textarea, select, [contenteditable]');
  const k = e.key.toLowerCase();
  if (k === 'z' && !inField) { e.preventDefault(); e.shiftKey ? app.store.redo() : app.store.undo(); }
  else if (k === 'y' && !inField) { e.preventDefault(); app.store.redo(); }
  else if (k === 's') { e.preventDefault(); app.store.save(); toast('Saved in this browser.', 'info', { timeout: 1500 }); }
});

/* ---------- Preview tabs, theme, responsive views ---------- */

const tabs = { preview: document.getElementById('tab-preview'), markdown: document.getElementById('tab-markdown') };
for (const [name, tab] of Object.entries(tabs)) {
  tab.addEventListener('click', () => {
    for (const [n, t] of Object.entries(tabs)) {
      t.setAttribute('aria-selected', String(n === name));
      document.getElementById(`pv-view-${n}`).hidden = n !== name;
    }
  });
}

const frame = document.getElementById('pv-frame');
let pvChoice = null; // explicit user choice; otherwise the preview follows the app theme
try { pvChoice = localStorage.getItem('gps:pvtheme'); } catch { /* ignore */ }
function setPreviewTheme(t, remember = false) {
  frame.dataset.pvTheme = t;
  document.querySelectorAll('button[data-pv-theme]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pvTheme === t)));
  if (remember) {
    pvChoice = t;
    try { localStorage.setItem('gps:pvtheme', t); } catch { /* ignore */ }
  }
}
document.querySelectorAll('button[data-pv-theme]').forEach(b => b.addEventListener('click', () => setPreviewTheme(b.dataset.pvTheme, true)));
document.addEventListener('gps:theme', e => { if (pvChoice !== 'light' && pvChoice !== 'dark') setPreviewTheme(e.detail); });
setPreviewTheme(pvChoice === 'light' || pvChoice === 'dark' ? pvChoice : currentTheme());

function setMobileView(view) {
  const open = view === 'preview';
  document.body.classList.toggle('preview-open', open);
  document.querySelectorAll('[data-mobile-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mobileView === view)));
  document.getElementById('btn-preview-toggle').setAttribute('aria-expanded', String(open));
  if (open) update();
}
document.querySelectorAll('[data-mobile-view]').forEach(b => b.addEventListener('click', () => setMobileView(b.dataset.mobileView)));
document.getElementById('btn-preview-toggle').addEventListener('click', () => setMobileView(document.body.classList.contains('preview-open') ? 'edit' : 'preview'));
document.getElementById('btn-preview-close').addEventListener('click', () => setMobileView('edit'));
const topbar = document.querySelector('.ed-topbar');
const syncTopbar = () => document.body.style.setProperty('--topbar-h', topbar.offsetHeight + 'px');
new ResizeObserver(syncTopbar).observe(topbar);

/* ---------- Boot ---------- */

async function boot() {
  initAccount(app);
  try {
    const p = await app.load('social-platforms');
    app.runtime.platforms = {
      social: Object.fromEntries(p.social.map(x => [x.id, x])),
      donation: Object.fromEntries(p.donation.map(x => [x.id, x])),
    };
  } catch {
    toast('Could not load platform data; social links are temporarily hidden from the preview.', 'error');
  }

  const params = new URLSearchParams(location.search);
  const presetCode = params.get('preset');
  if (presetCode) {
    params.delete('preset');
    history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
    if (!app.store.restored) {
      await app.applyTemplateById(app.store.state.templateId).catch(() => null);
      app.store.undoStack.length = 0;
    }
    openSharedPreset(presetCode);
  }
  const tplId = params.get('template');
  if (tplId && /^[a-z0-9-]{1,60}$/.test(tplId)) {
    const tpl = await app.applyTemplateById(tplId).catch(() => null);
    if (tpl) toast(`Template applied: ${tpl.name}`, 'success', { action: { label: 'Undo', fn: () => app.store.undo() } });
    params.delete('template');
    history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
  } else if (presetCode) {
    // handled above
  } else if (!app.store.restored) {
    // First visit: start from the default template so the preview is never empty.
    await app.applyTemplateById(app.store.state.templateId).catch(() => null);
    app.store.undoStack.length = 0;
  } else {
    toast('Welcome back — your previous session was restored.', 'info', { timeout: 2500 });
  }

  update();
  openPanel(location.hash.slice(1) || 'profile');
}

async function openSharedPreset(code) {
  let preset;
  try {
    preset = await decodePreset(code);
  } catch (e) {
    toast(e.message || 'This preset link is not valid.', 'error', { timeout: 6000 });
    return;
  }
  const techCount = Array.isArray(preset.tech?.items) ? preset.tech.items.length : 0;
  const useTech = h('input', { type: 'checkbox', checked: techCount > 0 && !app.store.state.tech.items.length });
  modal({
    title: 'Apply a shared layout?',
    body: h('div', { class: 'stack' },
      h('p', { class: 'muted', text: 'Someone shared their README design with you: ' + describePreset(preset) + '. Only layout and styles change — your own name, text and links are kept, and you can undo this.' }),
      techCount ? h('label', { class: 'check' }, useTech, `Also use their tech stack (${techCount} technologies)`) : null),
    actions: [
      { label: 'Not now' },
      { label: 'Apply layout', primary: true, fn: async () => {
        const catalog = useTech.checked ? (await app.load('technologies').catch(() => ({ items: [] }))).items : [];
        app.store.replace(applyPreset(app.store.state, preset, { catalog, useTech: useTech.checked }));
        toast('Shared layout applied.', 'success', { action: { label: 'Undo', fn: () => app.store.undo() } });
      } },
    ],
  });
}

boot();

export { SECTION_META };
