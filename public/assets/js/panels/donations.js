/** Donations panel. No payments are processed here — these are just links. */
import { panelHead, card, selectInput, sectionBar } from '../components.js';
import { linkManager } from './link-manager.js';
import { BADGE_STYLES } from '../markdown/badge-builder.js';

export async function render(root, app) {
  const { store } = app;
  const { donation } = await app.load('social-platforms');
  root.append(panelHead('Donations', 'Let people support your work. These are links only — no payment is processed by this app.'));
  root.append(sectionBar(store, 'donations'));
  root.append(card('Style', selectInput(store, 'donations.badgeStyle', BADGE_STYLES, { label: 'Button style' })));
  root.append(...linkManager(app, { listPath: 'donations.items', sectionId: 'donations', platforms: donation, textKey: 'text', textLabel: 'Button text' }));
}
