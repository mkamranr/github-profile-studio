/** Visitor Counter panel. */
import { h, panelHead, card, textInput, colorInput, selectInput, segmented, toggle, sectionBar } from '../components.js';
import { createContext } from '../markdown/section-builder.js';
import { visitorBadgeUrl } from '../markdown/widget-builder.js';

export function render(root, app) {
  const { store } = app;
  const v = store.state.visitor;
  root.append(panelHead('Visitor Counter', 'A profile-views badge that counts how often your README is loaded.'));
  if (!store.state.github.username) root.append(h('div', { class: 'notice warn', text: 'The counter is keyed by your GitHub username. Enter it in the top bar.' }));
  root.append(sectionBar(store, 'visitor_counter', { headingLabel: 'Heading (optional)' }));

  const previewBox = h('div', { class: 'badge-preview' });
  const refresh = () => {
    const ctx = createContext(store.state, app.runtime);
    let src = visitorBadgeUrl(ctx);
    previewBox.replaceChildren();
    if (!src) { previewBox.append(h('span', { class: 'muted', text: 'Preview appears once a username is set.' })); return; }
    if (store.state.visitor.provider === 'self') src += '&peek=1';
    const img = h('img', { src, alt: 'Visitor counter preview', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => previewBox.replaceChildren(h('span', { class: 'muted', text: 'Badge preview unavailable (the counter service could not be reached).' })), { once: true });
    previewBox.append(img);
  };
  let t;
  const unsub = store.subscribe(() => { clearTimeout(t); t = setTimeout(() => { if (!previewBox.isConnected) { unsub(); return; } refresh(); }, 400); });

  const providerOptions = [['self', app.config.counter ? 'This server (self-hosted)' : 'This server (disabled by admin)'], ['komarev', 'Komarev (external service)']];
  root.append(card('Counter',
    h('div', { class: 'grid-2' },
      selectInput(store, 'visitor.provider', providerOptions, { label: 'Provider', onChange: () => app.rerender() }),
      textInput(store, 'visitor.label', { label: 'Label', placeholder: 'Profile views', maxlength: 40 }),
      colorInput(store, 'visitor.color', { label: 'Counter colour' }),
      v.provider === 'self' ? colorInput(store, 'visitor.labelColor', { label: 'Label background' }) : h('span'),
      selectInput(store, 'visitor.style', [['flat', 'Flat'], ['flat-square', 'Flat square'], ['plastic', 'Plastic'], ['for-the-badge', 'For the badge']], { label: 'Style' }),
      segmented(store, 'visitor.align', [['left', 'Left'], ['center', 'Center'], ['right', 'Right']], { label: 'Alignment' })),
    v.provider === 'self' ? toggle(store, 'visitor.icon', 'Show eye icon') : null,
    h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Preview' }), previewBox)));
  root.append(h('p', { class: 'notice' }, 'GitHub loads README images through its own image proxy, and caches can sit in between, so the number reflects image requests — not guaranteed unique visitors. The editor preview never increases your count.'));
  refresh();
}
