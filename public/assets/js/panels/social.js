/** Social Links panel. */
import { h, panelHead, card, segmented, selectInput, sectionBar } from '../components.js';
import { linkManager } from './link-manager.js';
import { BADGE_STYLES } from '../markdown/badge-builder.js';

export async function render(root, app) {
  const { store } = app;
  const { social } = await app.load('social-platforms');
  root.append(panelHead('Social Links', 'Where people can find you. Usernames are turned into full links automatically.'));
  root.append(sectionBar(store, 'social'));
  root.append(card('Style',
    h('div', { class: 'grid-2' },
      segmented(store, 'social.style', [['badges', 'Badges'], ['icons', 'Icons only'], ['text', 'Text links']], { label: 'Display', onChange: () => app.rerender() }),
      store.state.social.style === 'badges' ? selectInput(store, 'social.badgeStyle', BADGE_STYLES, { label: 'Badge style' }) : h('span'))));
  root.append(...linkManager(app, { listPath: 'social.links', sectionId: 'social', platforms: social, textKey: 'label', textLabel: 'Label (optional)' }));
}
