/** Shared UI for social links and donation links: add, validate, edit, reorder, remove. */
import { h, card, button, sortableList, moveItem, brandTile, toast, fieldWrap } from '../components.js';
import { resolvePlatformUrl } from '../markdown/social-builder.js';
import { uid } from '../markdown/markdown-utils.js';

/**
 * @param {object} o
 * @param {string} o.listPath   'social.links' | 'donations.items'
 * @param {string} o.sectionId  section to auto-enable on first add
 * @param {Array}  o.platforms  platform definitions
 * @param {string} o.textKey    'label' | 'text' — the editable caption key
 */
export function linkManager(app, { listPath, sectionId, platforms, textKey = 'label', textLabel = 'Label (optional)' }) {
  const { store } = app;
  const byId = Object.fromEntries(platforms.map(p => [p.id, p]));
  const getList = s => listPath.split('.').reduce((o, k) => o[k], s);
  const used = new Set(getList(store.state).map(l => l.platform));

  /* Add form */
  const sel = h('select', { 'aria-label': 'Platform' }, platforms.map(p => h('option', { value: p.id, text: p.name + (used.has(p.id) ? ' ✓' : '') })));
  const value = h('input', { type: 'text', maxlength: 300, spellcheck: 'false', autocomplete: 'off' });
  const err = h('div', { class: 'input-error', hidden: true });
  const setPlaceholder = () => { value.placeholder = byId[sel.value]?.placeholder || ''; };
  sel.addEventListener('change', setPlaceholder);
  setPlaceholder();
  const add = () => {
    const p = byId[sel.value];
    const url = resolvePlatformUrl(p, value.value);
    if (!url) {
      err.hidden = false;
      err.textContent = p.type === 'email' ? 'Enter a valid email address.' : `Enter your ${p.name} ${p.placeholder || 'username or URL'}.`;
      value.setAttribute('aria-invalid', 'true');
      value.focus();
      return;
    }
    store.mutate(s => {
      getList(s).push({ uid: uid(), platform: p.id, value: value.value.trim(), [textKey]: '' });
      const sec = s.sections.find(x => x.id === sectionId);
      if (sec) sec.enabled = true;
    }, { reason: 'structure' });
    toast(`${p.name} added.`);
  };
  value.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  value.addEventListener('input', () => { err.hidden = true; value.setAttribute('aria-invalid', 'false'); });

  const addCard = card('Add a link',
    h('div', { class: 'grid-2' }, fieldWrap('Platform', sel), fieldWrap('Username or URL', value)),
    err,
    h('div', {}, button('Add link', { cls: 'btn btn-primary btn-sm', icon: 'plus', onClick: add })));

  /* List */
  const items = getList(store.state);
  const list = sortableList({
    items,
    label: 'link',
    empty: 'No links yet. Add your first one above.',
    renderItem: (l, i) => {
      const p = byId[l.platform] || { name: l.platform, color: '#555' };
      const url = resolvePlatformUrl(p, l.value);
      const sub = h('span', { text: url || '⚠ Invalid — this link is skipped' });
      const valIn = h('input', { type: 'text', value: l.value, maxlength: 300, 'aria-label': `${p.name} username or URL`, spellcheck: 'false' });
      valIn.addEventListener('input', () => {
        store.set(`${listPath}.${i}.value`, valIn.value, { coalesce: `${listPath}.${i}.value` });
        const u = resolvePlatformUrl(p, valIn.value);
        sub.textContent = u || '⚠ Invalid — this link is skipped';
        valIn.setAttribute('aria-invalid', String(!u));
      });
      const capIn = h('input', { type: 'text', value: l[textKey] || '', maxlength: 60, placeholder: p.text || p.name, 'aria-label': textLabel });
      capIn.addEventListener('input', () => store.set(`${listPath}.${i}.${textKey}`, capIn.value, { coalesce: `${listPath}.${i}.${textKey}` }));
      return {
        icon: brandTile(p, app.base, 'social'),
        title: p.name, titleText: p.name, sub,
        body: h('div', { class: 'grid-2' }, fieldWrap('Username or URL', valIn), fieldWrap(textLabel, capIn)),
      };
    },
    onMove: (a, b) => store.mutate(s => moveItem(getList(s), a, b), { reason: 'structure' }),
    onRemove: i => {
      store.mutate(s => { getList(s).splice(i, 1); }, { reason: 'structure' });
      toast('Link removed.', 'info', { action: { label: 'Undo', fn: () => store.undo() } });
    },
  });
  return [addCard, card(`Your links (${items.length})`, list)];
}
