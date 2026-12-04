/**
 * Technology stack selector: searchable catalog (loaded on demand), category
 * filters, popular/recent lists, selected-items panel with drag ordering.
 */
import { h, icon, button, card, collapsible, segmented, selectInput, toggle, colorInput, numberInput, sectionBar, sortableList, moveItem, brandTile, debounce, toast, fieldWrap } from './components.js';
import { techRecord } from './template-engine.js';
import { BADGE_STYLES } from './markdown/badge-builder.js';

const RECENT_KEY = 'gps:recentTech';
const MAX_ITEMS = 120;

function readRecent() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter(x => typeof x === 'string').slice(0, 16); } catch { return []; }
}
function pushRecent(id) {
  const list = [id, ...readRecent().filter(x => x !== id)].slice(0, 16);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

export async function renderTechSelector(root, app) {
  const { store } = app;
  const catalog = await app.load('technologies');
  const byId = new Map(catalog.items.map(i => [i.id, i]));
  const t = store.state.tech;

  root.append(sectionBar(store, 'tech_stack'));

  /* Display options */
  const opts = [segmented(store, 'tech.style', [['badges', 'Badges'], ['icons', 'Icons'], ['names', 'Names']], { label: 'Display style', onChange: () => app.rerender() })];
  if (t.style === 'badges') opts.push(selectInput(store, 'tech.badgeStyle', BADGE_STYLES, { label: 'Badge style' }));
  if (t.style === 'icons') {
    opts.push(h('div', { class: 'grid-2' },
      selectInput(store, 'tech.iconSource', [['simpleicons', 'Simple Icons CDN'], ['self', 'This server (self-hosted)']], { label: 'Icon source', help: 'Self-hosted icons load from this site, so keep it online.' }),
      numberInput(store, 'tech.iconSize', { label: 'Icon size (px)', min: 16, max: 80, step: 2 }),
      selectInput(store, 'tech.iconColor', [['brand', 'Brand colours'], ['white', 'White'], ['custom', 'Custom colour']], { label: 'Icon colour', onChange: () => app.rerender() }),
      t.iconColor === 'custom' ? colorInput(store, 'tech.customColor', { label: 'Custom colour' }) : h('span')));
    opts.push(h('p', { class: 'help muted', text: 'Technologies without an icon (e.g. Java, AWS, VS Code — removed from Simple Icons for trademark reasons) fall back to a text badge.' }));
  }
  opts.push(toggle(store, 'tech.group', 'Group by category', { help: 'Adds small sub-headings such as Languages, Frontend, Databases.' }));
  root.append(card('Display', h('div', { class: 'stack' }, opts)));

  /* Selected items */
  const selectedWrap = h('div');
  const countEl = h('span', { class: 'muted' });
  let reorderMode = false;
  const selectedCard = card(h('span', {}, 'Selected ', countEl), selectedWrap,
    h('div', { class: 'row-flex mt' },
      button('Reorder list', { cls: 'btn btn-sm btn-outline', icon: 'list-ordered', onClick: () => { reorderMode = !reorderMode; renderSelected(); } }),
      button('Clear all', { cls: 'btn btn-sm btn-outline btn-danger', icon: 'trash-2', onClick: () => {
        if (!store.state.tech.items.length) return;
        store.mutate(s => { s.tech.items = []; }, { reason: 'structure' });
        toast('Tech stack cleared.', 'info', { action: { label: 'Undo', fn: () => store.undo() } });
      } })));
  root.append(selectedCard);

  function renderSelected() {
    const items = store.state.tech.items;
    countEl.textContent = `(${items.length})`;
    if (reorderMode) {
      selectedWrap.replaceChildren(sortableList({
        items, label: 'technology',
        renderItem: it => ({ icon: brandTile(byId.get(it.id) || it, app.base), title: it.name, titleText: it.name }),
        onMove: (a, b) => { store.mutate(s => moveItem(s.tech.items, a, b)); renderSelected(); },
        onRemove: i => { store.mutate(s => { s.tech.items.splice(i, 1); }); renderSelected(); syncGrid(); },
      }));
      return;
    }
    if (!items.length) { selectedWrap.replaceChildren(h('div', { class: 'empty', text: 'Nothing selected yet. Pick technologies from the catalog below.' })); return; }
    const box = h('div', { class: 'tech-selected', role: 'list' });
    let dragFrom = null;
    items.forEach((it, i) => {
      const chip = h('span', { class: 'tech-chip', role: 'listitem', draggable: 'true', title: 'Drag to reorder' },
        brandTile(byId.get(it.id) || it, app.base), it.name,
        h('button', { type: 'button', 'aria-label': `Remove ${it.name}`, on: { click: () => { store.mutate(s => { s.tech.items.splice(i, 1); }); renderSelected(); syncGrid(); } } }, icon('x', 'icon icon-sm')));
      chip.addEventListener('dragstart', e => { dragFrom = i; chip.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.id); });
      chip.addEventListener('dragend', () => chip.classList.remove('dragging'));
      chip.addEventListener('dragover', e => { if (dragFrom !== null) e.preventDefault(); });
      chip.addEventListener('drop', e => {
        e.preventDefault();
        if (dragFrom === null || dragFrom === i) return;
        const from = dragFrom; dragFrom = null;
        store.mutate(s => moveItem(s.tech.items, from, i));
        renderSelected();
      });
      box.append(chip);
    });
    selectedWrap.replaceChildren(box);
  }

  /* Catalog */
  const search = h('input', { type: 'search', placeholder: `Search ${catalog.items.length} technologies…`, 'aria-label': 'Search technologies', autocomplete: 'off' });
  const filters = h('div', { class: 'tech-filters', role: 'group', 'aria-label': 'Category filter' });
  const grid = h('div', { class: 'tech-grid', role: 'group', 'aria-label': 'Technology catalog' });
  const shown = h('div', { class: 'tech-count', 'aria-live': 'polite' });
  let filter = 'popular';
  const FILTERS = [['popular', 'Popular'], ['recent', 'Recent'], ['all', 'All'], ...catalog.categories.map(c => [c.id, c.name])];
  for (const [id, name] of FILTERS) {
    const b = h('button', { type: 'button', class: 'filter-chip', 'aria-pressed': String(id === filter), text: name });
    b.addEventListener('click', () => {
      filter = id;
      search.value = ''; // a category click starts a fresh browse
      filters.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderGrid();
    });
    filters.append(b);
  }

  const buttons = new Map();
  function renderGrid() {
    const q = search.value.trim().toLowerCase();
    let list;
    if (q) {
      list = catalog.items.filter(i => i.name.toLowerCase().includes(q) || i.id.includes(q.replace(/[^a-z0-9]/g, '')));
      list.sort((a, b) => (b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q)) || a.name.localeCompare(b.name));
    } else if (filter === 'popular') list = catalog.items.filter(i => i.popular);
    else if (filter === 'recent') list = readRecent().map(id => byId.get(id)).filter(Boolean);
    else if (filter === 'all') list = [...catalog.items].sort((a, b) => a.name.localeCompare(b.name));
    else list = catalog.items.filter(i => i.category === filter);

    buttons.clear();
    const selected = new Set(store.state.tech.items.map(i => i.id));
    grid.replaceChildren(...list.map(item => {
      const b = h('button', { type: 'button', class: 'tech-item', 'aria-pressed': String(selected.has(item.id)), title: item.name },
        brandTile(item, app.base), h('span', { text: item.name }));
      b.addEventListener('click', () => toggleItem(item));
      buttons.set(item.id, b);
      return b;
    }));
    if (!list.length) grid.append(h('div', { class: 'empty', text: filter === 'recent' && !q ? 'Technologies you add will show up here.' : 'No matches. You can add it as a custom technology below.' }));
    shown.textContent = `${list.length} shown · ${catalog.items.length} in catalog`;
  }

  function syncGrid() {
    const selected = new Set(store.state.tech.items.map(i => i.id));
    for (const [id, b] of buttons) b.setAttribute('aria-pressed', String(selected.has(id)));
  }

  function toggleItem(item) {
    const items = store.state.tech.items;
    const idx = items.findIndex(i => i.id === item.id);
    if (idx >= 0) store.mutate(s => { s.tech.items.splice(idx, 1); });
    else {
      if (items.length >= MAX_ITEMS) { toast(`You can select up to ${MAX_ITEMS} technologies.`, 'info'); return; }
      store.mutate(s => {
        s.tech.items.push(techRecord(item));
        const sec = s.sections.find(x => x.id === 'tech_stack');
        if (sec) sec.enabled = true;
      });
      pushRecent(item.id);
    }
    renderSelected();
    syncGrid();
  }

  const renderSoon = debounce(renderGrid, 90);
  search.addEventListener('input', renderSoon);
  search.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      renderSoon.flush(); // make sure results match what was typed
      const first = grid.querySelector('.tech-item[aria-pressed="false"]') || grid.querySelector('.tech-item');
      first?.click();
    }
  });

  root.append(card('Catalog',
    h('div', { class: 'field' }, search),
    filters, grid, shown));

  /* Custom technology */
  const name = h('input', { type: 'text', placeholder: 'e.g. Internal Framework', maxlength: 40 });
  const color = h('input', { type: 'text', placeholder: 'Hex colour, e.g. 6E40C9', maxlength: 7, value: '6E40C9' });
  const logo = h('input', { type: 'text', placeholder: 'Simple Icons slug (optional)', maxlength: 60 });
  root.append(collapsible('Add a custom technology', false,
    h('div', { class: 'grid-3' }, fieldWrap('Name', name), fieldWrap('Colour', color), fieldWrap('Logo slug', logo)),
    h('div', {}, button('Add', { cls: 'btn btn-sm btn-primary', icon: 'plus', onClick: () => {
      const n = name.value.trim();
      const c = color.value.trim().replace('#', '');
      if (!n) { toast('Enter a name for the technology.', 'info'); return; }
      if (!/^[0-9a-f]{6}$/i.test(c)) { toast('Colour must be a 6-digit hex value.', 'info'); return; }
      const slug = logo.value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      store.mutate(s => s.tech.items.push({ id: 'custom-' + n.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '-' + Date.now().toString(36), name: n, logo: slug || null, color: '#' + c, category: '' }));
      name.value = ''; logo.value = '';
      renderSelected();
      toast(`${n} added.`);
    } }))));

  renderSelected();
  renderGrid();
}
