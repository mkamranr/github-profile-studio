/** Sections panel: enable/disable and reorder every README section, plus global layout. */
import { h, panelHead, card, segmented, toggle, sortableList, moveItem, button } from '../components.js';
import { SECTION_META, isCustomSection } from '../state-defaults.js';

export function render(root, app) {
  const { store } = app;
  const s = store.state;
  root.append(panelHead('Sections', 'Choose which sections appear and drag them into order.'));

  root.append(card('Layout',
    h('div', { class: 'row-flex' },
      segmented(store, 'align', [['center', 'Centered'], ['left', 'Left aligned']], { label: 'Alignment', onChange: () => {} })),
    toggle(store, 'dividers', 'Horizontal dividers between sections')));

  const list = sortableList({
    items: s.sections,
    label: 'section',
    renderItem: (sec, i) => {
      const custom = isCustomSection(sec.id) ? s.custom.find(c => 'custom:' + c.uid === sec.id) : null;
      const meta = SECTION_META[sec.id];
      const name = custom ? (custom.heading || 'Untitled section') : meta?.name || sec.id;
      const panel = custom ? 'custom' : meta?.panel;
      const cb = h('input', { type: 'checkbox', checked: sec.enabled, 'aria-label': `Include ${name}` });
      cb.addEventListener('change', () => store.mutate(st => { st.sections[i].enabled = cb.checked; }, { reason: 'structure' }));
      return {
        cls: sec.enabled ? '' : 'is-off',
        icon: h('label', { class: 'switch' }, cb, h('span', { class: 'track' })),
        title: name,
        titleText: name,
        sub: custom ? 'Custom section' : (s.headings?.[sec.id] || ''),
        extra: panel ? button('Edit', { cls: 'btn btn-ghost btn-sm', onClick: () => app.nav(panel) }) : null,
      };
    },
    onMove: (from, to) => store.mutate(st => moveItem(st.sections, from, to), { reason: 'structure' }),
  });
  root.append(card('Order', h('p', { class: 'help muted', text: 'Disabled sections keep their settings and can be switched back on any time.' }), list,
    h('div', { class: 'row-flex mt' },
      button('Enable all', { cls: 'btn btn-sm btn-outline', onClick: () => store.mutate(st => st.sections.forEach(x => { x.enabled = true; }), { reason: 'structure' }) }),
      button('Add custom section', { cls: 'btn btn-sm btn-outline', icon: 'plus', onClick: () => app.nav('custom') }))));
}
