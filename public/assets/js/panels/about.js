/** About Me: free Markdown plus guided one-line prompts. */
import { h, panelHead, card, textArea, textInput, toggle, sectionBar } from '../components.js';
import { aiSuggest } from '../account.js';
import { aiContext } from './profile.js';

export async function render(root, app) {
  const { store } = app;
  const comp = await app.load('components').catch(() => ({ aboutPrompts: [] }));
  root.append(panelHead('About Me', 'Tell visitors what you do, what you are learning and how to reach you.'));
  root.append(sectionBar(store, 'about'));
  root.append(card('About text',
    textArea(store, 'about.text', { label: 'Paragraph (Markdown supported)', placeholder: "I'm a developer who enjoys…\n\nYou can use **bold**, _italics_, [links](https://example.com) and lists.", maxlength: 4000, rows: 5 }),
    aiSuggest(app, 'about', { apply: t => { store.set('about.text', t); app.rerender(); }, context: () => ({ ...aiContext(store), current: store.state.about.text }) })));
  root.append(card('Quick facts', h('p', { class: 'help muted', text: 'Each filled-in line becomes a bullet with an emoji. Leave a line empty to skip it.' }),
    h('div', { class: 'grid-2' }, (comp.aboutPrompts || []).map(pr =>
      textInput(store, `about.prompts.${pr.key}`, { label: `${pr.emoji} ${pr.label}`, placeholder: pr.example, maxlength: 160 }))),
    toggle(store, 'about.showLocation', 'Include company and location bullets', { help: 'Uses the details from the Profile panel.' })));
}
