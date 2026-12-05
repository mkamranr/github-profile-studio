/** Import panel: bring in an existing profile README (fetched from GitHub, pasted or uploaded). */
import { h, panelHead, card, button, toast, icon, fieldWrap } from '../components.js';
import { parseReadme, summarize, applyImport, MAX_IMPORT_BYTES } from '../importer.js';
import { fetchProfileReadme, normalizeUsername } from '../github.js';

// Kept across re-renders of the panel.
const draft = { text: '', result: null, include: {}, mode: 'replace', source: '' };

export async function render(root, app) {
  const { store } = app;
  root.append(panelHead('Import a README', 'Start from the profile README you already have. Badges, links, stats and sections are recognised; anything else is kept as a custom section.'));

  /* Step 1: get the Markdown */
  const ta = h('textarea', { class: 'code', rows: 10, maxlength: MAX_IMPORT_BYTES, spellcheck: 'false', placeholder: 'Paste the Markdown of your current README.md here…' });
  ta.value = draft.text;
  ta.addEventListener('input', () => { draft.text = ta.value; });

  const user = h('input', { type: 'text', maxlength: 39, spellcheck: 'false', placeholder: 'GitHub username', 'aria-label': 'GitHub username to fetch the README from', value: store.state.github.username || '' });
  const fetchBtn = button('Fetch from GitHub', { cls: 'btn btn-outline btn-sm', icon: 'github', onClick: async () => {
    const u = normalizeUsername(user.value);
    if (!u) { toast('Enter a GitHub username first.', 'info'); user.focus(); return; }
    fetchBtn.disabled = true;
    try {
      const md = await fetchProfileReadme(u, app.apiBase);
      draft.text = md;
      draft.source = `github.com/${u}/${u}`;
      ta.value = md;
      analyze();
      toast(`Loaded the README of ${u}/${u}.`);
    } catch (e) {
      toast(e.message || 'Could not fetch the README.', 'error', { timeout: 6000 });
    } finally {
      fetchBtn.disabled = false;
    }
  } });

  const file = h('input', { type: 'file', accept: '.md,.markdown,.txt,text/markdown,text/plain', class: 'sr-only', 'aria-label': 'Upload a README file' });
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    if (f.size > MAX_IMPORT_BYTES) { toast('That file is larger than 200 KB.', 'error'); return; }
    draft.text = await f.text();
    draft.source = f.name;
    ta.value = draft.text;
    analyze();
  });

  root.append(card('1. Get your README',
    h('div', { class: 'row-flex' }, fieldWrap('', user), fetchBtn, h('span', { class: 'muted', text: 'or' }),
      button('Upload README.md', { cls: 'btn btn-ghost btn-sm', icon: 'upload', onClick: () => file.click() }), file),
    fieldWrap('…or paste Markdown', ta),
    h('div', {}, button('Analyse', { cls: 'btn btn-primary btn-sm', icon: 'search', onClick: () => analyze(true) }))));

  /* Step 2: review */
  const review = h('div');
  root.append(review);

  function analyze(fromButton = false) {
    if (!draft.text.trim()) { if (fromButton) toast('Paste or fetch a README first.', 'info'); return; }
    app.load('technologies').then(catalog => {
      draft.result = parseReadme(draft.text, { catalog: catalog.items, platforms: app.runtime.platforms });
      draft.include = {};
      drawReview();
    });
  }

  function drawReview() {
    const r = draft.result;
    if (!r) { review.replaceChildren(); return; }
    const rows = summarize(r);
    if (!rows.length) {
      review.replaceChildren(card('2. Review', h('p', { class: 'muted', text: 'Nothing recognisable was found. Check that you pasted Markdown, not the rendered page text.' })));
      return;
    }
    const list = h('ul', { class: 'import-list' }, rows.map(row => {
      const cb = h('input', { type: 'checkbox', checked: draft.include[row.key] !== false });
      cb.addEventListener('change', () => { draft.include[row.key] = cb.checked; });
      return h('li', {}, h('label', { class: 'check' }, cb, h('strong', { text: row.label })), h('span', { class: 'muted', text: row.detail }));
    }));
    const modes = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Import mode' },
      [['replace', 'Replace my profile'], ['merge', 'Merge into my profile']].map(([value, text]) => {
        const b = h('button', { type: 'button', 'aria-pressed': String(draft.mode === value), text });
        b.addEventListener('click', () => { draft.mode = value; modes.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); hint.textContent = HINTS[value]; });
        return b;
      }));
    const HINTS = {
      replace: 'Starts fresh from the imported README (your provider settings are kept). You can undo this.',
      merge: 'Keeps what you already have, fills empty fields and appends new links, technologies and sections.',
    };
    const hint = h('p', { class: 'help muted', text: HINTS[draft.mode] });
    review.replaceChildren(card(`2. Review what was found${draft.source ? ' in ' + draft.source : ''}`,
      list, modes, hint,
      h('div', { class: 'row-flex' },
        button('Import', { cls: 'btn btn-primary btn-sm', icon: 'check', onClick: () => {
          const next = applyImport(store.state, r, { mode: draft.mode, include: draft.include });
          store.replace(next);
          draft.result = null;
          toast('README imported. Check each section and adjust anything that looks off.', 'success', { action: { label: 'Undo', fn: () => store.undo() }, timeout: 8000 });
          app.nav('profile');
        } }),
        h('span', { class: 'muted small' }, icon('info', 'icon icon-sm'), ' Images from unknown sources and free text are kept in custom sections.'))));
  }

  drawReview();
}
