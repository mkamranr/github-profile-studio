/** GitHub Trophies panel. */
import { h, panelHead, card, selectInput, numberInput, toggle, segmented, sectionBar } from '../components.js';
import { TROPHY_TYPES } from '../markdown/trophy-builder.js';

export async function render(root, app) {
  const { store } = app;
  const comp = await app.load('components').catch(() => ({ trophyThemes: ['flat'] }));
  root.append(panelHead('Trophies', 'A row of achievement trophies from the GitHub Profile Trophy service.'));
  if (!store.state.github.username) root.append(h('div', { class: 'notice warn', text: 'Trophies need your GitHub username. Enter it in the top bar.' }));
  root.append(sectionBar(store, 'trophies'));
  root.append(card('Appearance',
    h('div', { class: 'grid-2' },
      selectInput(store, 'trophies.theme', comp.trophyThemes, { label: 'Theme' }),
      segmented(store, 'trophies.align', [['left', 'Left'], ['center', 'Center'], ['right', 'Right']], { label: 'Alignment' }),
      numberInput(store, 'trophies.column', { label: 'Trophies per row', min: 1, max: 10, help: 'Use a smaller number for a compact layout.' }),
      numberInput(store, 'trophies.row', { label: 'Rows', min: 1, max: 5 }),
      numberInput(store, 'trophies.marginW', { label: 'Spacing (px)', min: 0, max: 40 })),
    h('div', { class: 'stack' },
      toggle(store, 'trophies.noFrame', 'Hide trophy frames'),
      toggle(store, 'trophies.noBg', 'Transparent background'))));

  const hidden = new Set(store.state.trophies.hide);
  const checks = h('div', { class: 'check-grid' }, TROPHY_TYPES.map(t => {
    const cb = h('input', { type: 'checkbox', checked: !hidden.has(t) });
    cb.addEventListener('change', () => store.mutate(s => {
      const set = new Set(s.trophies.hide);
      cb.checked ? set.delete(t) : set.add(t);
      s.trophies.hide = [...set];
    }));
    return h('label', { class: 'check' }, cb, t.replace(/([a-z])([A-Z])/g, '$1 $2'));
  }));
  root.append(card('Show these trophies', h('p', { class: 'help muted', text: 'Untick trophies to hide them. Trophies you have not earned yet are not shown by the service.' }), checks));
}
