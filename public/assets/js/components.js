/**
 * Small UI kit for the editor: DOM builder, icons, toasts, dialogs and form
 * controls bound to the store. No framework — controls write to the store
 * directly and panels are re-rendered only when state is replaced wholesale.
 */

let spriteUrl = 'assets/icons/general/sprite.svg';
export function setSprite(url) { spriteUrl = url; }

let fieldSeq = 0;
const nextId = p => `${p}-${++fieldSeq}`;

/** h('div', { class: 'x', on: { click } }, 'text', childNode) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && typeof v !== 'string' && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false || c === '') continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

const SVGNS = 'http://www.w3.org/2000/svg';
export function icon(name, cls = 'icon') {
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(SVGNS, 'use');
  use.setAttribute('href', `${spriteUrl}#i-${name}`);
  svg.append(use);
  return svg;
}

export function button(label, { icon: ic, cls = 'btn', title, onClick, type = 'button', ariaLabel, disabled } = {}) {
  return h('button', { type, class: cls, title, 'aria-label': ariaLabel, disabled, on: onClick ? { click: onClick } : null }, ic ? icon(ic) : null, label ? h('span', { text: label }) : null);
}

export function debounce(fn, ms) {
  let t;
  const d = (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  d.flush = (...args) => { clearTimeout(t); fn(...args); };
  return d;
}

/* ---------- Toasts & dialogs ---------- */

export function toast(message, type = 'success', { action, timeout = 3500 } = {}) {
  const stack = document.getElementById('toasts');
  if (!stack) return;
  const ic = { success: 'check', error: 'circle-alert', info: 'info' }[type] || 'info';
  const el = h('div', { class: `toast ${type}`, role: type === 'error' ? 'alert' : 'status' }, icon(ic), h('span', { text: message }));
  if (action) el.append(button(action.label, { cls: 'btn btn-sm btn-outline', onClick: () => { action.fn(); el.remove(); } }));
  stack.append(el);
  while (stack.children.length > 3) stack.firstElementChild.remove(); // keep the stack short
  setTimeout(() => el.remove(), action ? Math.max(timeout, 6000) : timeout);
}

export function modal({ title, body, actions = [] }) {
  const prev = document.activeElement;
  const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  const dialog = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'modal-title' },
    h('h2', { id: 'modal-title', text: title }),
    body,
    h('div', { class: 'actions' }, actions.map(a => button(a.label, {
      cls: `btn ${a.primary ? 'btn-primary' : a.danger ? 'btn-outline btn-danger' : 'btn-outline'}`,
      onClick: () => { if (a.fn?.() !== false) close(); },
    }))));
  const backdrop = h('div', { class: 'modal-backdrop', on: { click: e => { if (e.target === backdrop) close(); } } }, dialog);
  document.body.append(backdrop);
  document.addEventListener('keydown', onKey);
  (dialog.querySelector('textarea, input, .btn-primary') || dialog.querySelector('button'))?.focus();
  return close;
}

export function confirmDialog(message, { title = 'Are you sure?', okLabel = 'Confirm', danger = false } = {}) {
  return new Promise(resolve => {
    let answered = false;
    modal({
      title,
      body: h('p', { class: 'muted', text: message }),
      actions: [
        { label: 'Cancel', fn: () => { answered = true; resolve(false); } },
        { label: okLabel, primary: !danger, danger, fn: () => { answered = true; resolve(true); } },
      ],
    });
    // Escape / backdrop close counts as cancel
    const obs = new MutationObserver(() => { if (!document.querySelector('.modal-backdrop')) { obs.disconnect(); if (!answered) resolve(false); } });
    obs.observe(document.body, { childList: true });
  });
}

/* ---------- Layout helpers ---------- */

export function panelHead(title, description, ...actions) {
  return h('div', { class: 'panel-head' },
    h('div', {}, h('h1', { text: title }), description ? h('p', { text: description }) : null),
    actions.length ? h('div', { class: 'actions' }, actions) : null);
}

export function card(title, ...children) {
  return h('section', { class: 'card' }, title ? h('h2', { class: 'card-title' }, title) : null, children);
}

export function collapsible(title, open, ...children) {
  return h('details', { class: 'card collapsible', open }, h('summary', { text: title }), h('div', { class: 'stack' }, children));
}

export function fieldWrap(label, control, { help, id, counter } = {}) {
  // Make sure the <label> is programmatically tied to its control.
  const target = control.matches?.('input, select, textarea') ? control : control.querySelector?.('input:not([type=color]), select, textarea');
  if (target) {
    if (!target.id) target.id = id || nextId('f');
    id = target.id;
  }
  const helpId = help ? id + '-help' : null;
  if (help && target) target.setAttribute('aria-describedby', helpId);
  return h('div', { class: 'field' }, label ? h('label', { for: id, text: label }) : null, control, counter, help ? h('div', { class: 'help', id: helpId, text: help }) : null);
}

/* ---------- Bound controls ---------- */

export function textInput(store, path, { label, placeholder, maxlength = 200, help, type = 'text', validate, transform } = {}) {
  const id = nextId('f');
  const input = h('input', { id, type, placeholder, maxlength, value: store.get(path) ?? '', spellcheck: type === 'text' ? 'true' : 'false' });
  const err = h('div', { class: 'input-error', hidden: true });
  const check = () => {
    const msg = validate && input.value ? validate(input.value) : '';
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    err.hidden = !msg;
    err.textContent = msg || '';
  };
  input.addEventListener('input', () => {
    const v = transform ? transform(input.value) : input.value;
    store.set(path, v, { coalesce: path });
    check();
  });
  check();
  const wrap = fieldWrap(label, input, { help, id });
  wrap.append(err);
  return wrap;
}

export function textArea(store, path, { label, placeholder, maxlength = 5000, help, rows = 4, code = false } = {}) {
  const id = nextId('f');
  const ta = h('textarea', { id, placeholder, maxlength, rows, class: code ? 'code' : null, spellcheck: code ? 'false' : 'true' });
  ta.value = store.get(path) ?? '';
  const counter = h('div', { class: 'counter' });
  const count = () => { counter.textContent = `${ta.value.length}/${maxlength}`; };
  ta.addEventListener('input', () => { store.set(path, ta.value, { coalesce: path }); count(); });
  count();
  return fieldWrap(label, ta, { help, id, counter });
}

export function selectInput(store, path, options, { label, help, onChange } = {}) {
  const id = nextId('f');
  const current = String(store.get(path) ?? '');
  const sel = h('select', { id }, options.map(o => {
    const [value, text] = Array.isArray(o) ? o : [o, o];
    return h('option', { value, text, selected: String(value) === current });
  }));
  sel.addEventListener('change', () => {
    const v = typeof store.get(path) === 'number' ? Number(sel.value) : sel.value;
    store.set(path, v);
    onChange?.(v);
  });
  return fieldWrap(label, sel, { help, id });
}

export function numberInput(store, path, { label, min = 0, max = 100, step = 1, help } = {}) {
  const id = nextId('f');
  const input = h('input', { id, type: 'number', min, max, step, value: store.get(path) ?? min, inputmode: 'numeric' });
  input.addEventListener('input', () => {
    const n = Number(input.value);
    if (Number.isFinite(n)) store.set(path, Math.min(max, Math.max(min, n)), { coalesce: path });
  });
  return fieldWrap(label, input, { help, id });
}

export function toggle(store, path, label, { help, onChange } = {}) {
  const input = h('input', { type: 'checkbox', checked: !!store.get(path) });
  input.addEventListener('change', () => { store.set(path, input.checked); onChange?.(input.checked); });
  return h('label', { class: 'switch' }, input, h('span', { class: 'track' }), h('span', {}, label, help ? h('span', { class: 'help', text: help }) : null));
}

export function colorInput(store, path, { label, help } = {}) {
  const id = nextId('f');
  const norm = v => String(v || '').replace(/^#/, '');
  const cur = norm(store.get(path));
  const valid = v => /^[0-9a-f]{6}$/i.test(v);
  const picker = h('input', { type: 'color', value: valid(cur) ? '#' + cur : '#7c3aed', 'aria-label': (label || 'Colour') + ' picker' });
  const text = h('input', { id, type: 'text', value: cur, maxlength: 7, placeholder: 'e.g. 7C3AED', spellcheck: 'false' });
  picker.addEventListener('input', () => { text.value = picker.value.slice(1).toUpperCase(); store.set(path, text.value, { coalesce: path }); });
  text.addEventListener('input', () => {
    const v = norm(text.value);
    text.setAttribute('aria-invalid', v && !valid(v) ? 'true' : 'false');
    if (valid(v)) { picker.value = '#' + v; store.set(path, v.toUpperCase(), { coalesce: path }); }
  });
  return fieldWrap(label, h('div', { class: 'color-input' }, picker, text), { help, id });
}

export function segmented(store, path, options, { label, onChange } = {}) {
  const cur = store.get(path);
  const group = h('div', { class: 'segmented', role: 'group', 'aria-label': label });
  for (const [value, text] of options) {
    const b = h('button', { type: 'button', 'aria-pressed': String(value === cur), text });
    b.addEventListener('click', () => {
      group.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', 'true');
      store.set(path, value);
      onChange?.(value);
    });
    group.append(b);
  }
  return h('div', { class: 'field' }, label ? h('span', { class: 'field-label', text: label }) : null, group);
}

/** Top-of-panel bar: include/exclude the section + edit its heading. */
export function sectionBar(store, sectionId, { heading = true, headingLabel = 'Section heading' } = {}) {
  const idx = () => store.state.sections.findIndex(s => s.id === sectionId);
  const input = h('input', { type: 'checkbox', checked: !!store.state.sections[idx()]?.enabled });
  input.addEventListener('change', () => store.mutate(s => {
    const i = s.sections.findIndex(x => x.id === sectionId);
    if (i >= 0) s.sections[i].enabled = input.checked;
  }));
  const sw = h('label', { class: 'switch' }, input, h('span', { class: 'track' }), h('span', { text: 'Include in README' }));
  const bar = h('div', { class: 'section-bar' }, sw);
  if (heading) {
    const hp = `headings.${sectionId}`;
    const id = nextId('f');
    const hi = h('input', { id, type: 'text', value: store.get(hp) ?? '', maxlength: 120, placeholder: 'No heading' });
    hi.addEventListener('input', () => store.set(hp, hi.value, { coalesce: hp }));
    bar.append(h('div', { class: 'field' }, h('label', { class: 'sr-only', for: id, text: headingLabel }), hi));
  }
  return bar;
}

/**
 * Sortable list with drag-and-drop (mouse) and up/down/remove buttons
 * (keyboard + touch). `renderItem` returns { icon, title, sub, extra, body }.
 */
export function sortableList({ items, renderItem, onMove, onRemove, empty = 'Nothing here yet.', label = 'item' }) {
  if (!items.length) return h('div', { class: 'empty', text: empty });
  const list = h('ul', { class: 'sortable' });
  let dragFrom = null;
  items.forEach((item, i) => {
    const r = renderItem(item, i);
    const li = h('li', { class: r.cls || null, draggable: 'false' });
    const grip = h('span', { class: 'grip', title: 'Drag to reorder', 'aria-hidden': 'true' }, icon('grip-vertical', 'icon icon-sm'));
    grip.addEventListener('mousedown', () => li.setAttribute('draggable', 'true'));
    li.addEventListener('dragstart', e => { dragFrom = i; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
    li.addEventListener('dragend', () => { li.classList.remove('dragging'); li.setAttribute('draggable', 'false'); list.querySelectorAll('li').forEach(x => x.classList.remove('drop-before', 'drop-after')); });
    li.addEventListener('dragover', e => {
      if (dragFrom === null) return;
      e.preventDefault();
      const after = e.offsetY > li.offsetHeight / 2;
      li.classList.toggle('drop-after', after);
      li.classList.toggle('drop-before', !after);
    });
    li.addEventListener('dragleave', () => li.classList.remove('drop-before', 'drop-after'));
    li.addEventListener('drop', e => {
      e.preventDefault();
      if (dragFrom === null) return;
      const after = e.offsetY > li.offsetHeight / 2;
      let to = i + (after ? 1 : 0);
      if (dragFrom < to) to--;
      const from = dragFrom;
      dragFrom = null;
      if (from !== to) onMove(from, to);
    });
    const name = r.titleText || (typeof r.title === 'string' ? r.title : label);
    const actions = h('div', { class: 'li-actions' },
      r.extra || null,
      button('', { icon: 'chevron-up', cls: 'btn btn-ghost btn-sm btn-icon', ariaLabel: `Move ${name} up`, disabled: i === 0, onClick: () => onMove(i, i - 1) }),
      button('', { icon: 'chevron-down', cls: 'btn btn-ghost btn-sm btn-icon', ariaLabel: `Move ${name} down`, disabled: i === items.length - 1, onClick: () => onMove(i, i + 1) }),
      onRemove ? button('', { icon: 'trash-2', cls: 'btn btn-ghost btn-sm btn-icon btn-danger', ariaLabel: `Remove ${name}`, onClick: () => onRemove(i) }) : null);
    li.append(grip, r.icon || '', h('div', { class: 'grow' }, h('div', { class: 'li-title' }, r.title), r.sub ? h('div', { class: 'li-sub' }, r.sub) : null), actions);
    if (r.body) { li.classList.add('expanded'); li.append(h('div', { class: 'li-body' }, r.body)); }
    list.append(li);
  });
  return list;
}

/** Move an array element in place. */
export function moveItem(arr, from, to) {
  if (to < 0 || to >= arr.length) return arr;
  const [x] = arr.splice(from, 1);
  arr.splice(to, 0, x);
  return arr;
}

/** Brand icon tile used for platforms/technologies (falls back to initials). */
export function brandTile(item, base, folder = 'technologies') {
  const tile = h('span', { class: 'pi', 'aria-hidden': 'true' });
  if (item.icon) {
    const img = h('img', { src: `${base}assets/icons/${folder}/${item.icon}`, alt: '', loading: 'lazy', width: 16, height: 16 });
    const c = (item.color || '').replace('#', '');
    if (/^[0-9a-f]{6}$/i.test(c) && isDark(c)) img.classList.add('mono-dark');
    tile.append(img);
  } else {
    tile.textContent = (item.name || '?').replace(/[^A-Za-z0-9#+]/g, '').slice(0, 2) || '?';
    const c = (item.color || '').replace('#', '');
    if (/^[0-9a-f]{6}$/i.test(c)) {
      tile.style.background = '#' + c;
      tile.style.color = luminance(c) > 0.18 ? '#000' : '#fff'; // readable initials on bright brands
    }
  }
  return tile;
}

function luminance(c) {
  const [r, g, b] = [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function isDark(c) {
  const n = parseInt(c, 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 60;
}
