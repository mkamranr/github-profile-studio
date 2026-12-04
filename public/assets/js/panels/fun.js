/** Fun Components panel: greetings, quotes, jokes, memes, animations. */
import { h, panelHead, card, toggle, selectInput, textInput, numberInput, sectionBar, button } from '../components.js';
import { safeUrl } from '../markdown/markdown-utils.js';

const httpsCheck = v => (safeUrl(v, { httpsOnly: true }) ? '' : 'Use an https:// URL.');

export async function render(root, app) {
  const { store } = app;
  const comp = await app.load('components').catch(() => ({ quoteThemes: ['dark'], devQuotes: [] }));
  const f = store.state.fun;
  // Turning a component on also switches the Fun section on.
  const re = on => {
    if (on === true) store.mutate(st => { const x = st.sections.find(q => q.id === 'fun'); if (x) x.enabled = true; });
    app.rerender();
  };
  root.append(panelHead('Fun Components', 'A little personality. Every item is optional and can be switched off.'));
  root.append(sectionBar(store, 'fun'));

  root.append(card('Greeting', toggle(store, 'fun.greeting.enabled', 'Show a visitor greeting', { onChange: re }),
    f.greeting.enabled ? textInput(store, 'fun.greeting.text', { label: 'Text', maxlength: 140 }) : null));

  const pick = () => {
    const list = comp.devQuotes || [];
    if (!list.length) return;
    const cur = store.state.fun.devQuote.text;
    let q = cur;
    for (let i = 0; i < 5 && q === cur; i++) q = list[Math.floor(Math.random() * list.length)];
    store.set('fun.devQuote.text', q);
    re();
  };
  root.append(card('Developer quote (static)',
    toggle(store, 'fun.devQuote.enabled', 'Show a developer quote', { onChange: v => { if (v && !store.state.fun.devQuote.text) { re(true); pick(); } else re(v); } }),
    f.devQuote.enabled ? h('div', { class: 'stack' },
      textInput(store, 'fun.devQuote.text', { label: 'Quote', maxlength: 200 }),
      h('div', {}, button('Pick another', { cls: 'btn btn-sm btn-outline', icon: 'refresh-cw', onClick: pick }))) : null));

  root.append(card('Random quote card',
    toggle(store, 'fun.quote.enabled', 'Random programming quote (changes on each view)', { onChange: re }),
    f.quote.enabled ? h('div', { class: 'grid-2' },
      selectInput(store, 'fun.quote.theme', comp.quoteThemes, { label: 'Theme' }),
      selectInput(store, 'fun.quote.layout', [['horizontal', 'Horizontal'], ['vertical', 'Vertical']], { label: 'Layout' })) : null));

  root.append(card('Random joke card',
    toggle(store, 'fun.joke.enabled', 'Random developer joke (changes on each view)', { onChange: re }),
    f.joke.enabled ? selectInput(store, 'fun.joke.theme', ['default', 'dark', 'radical', 'tokyonight', 'gruvbox', 'dracula', 'onedark', 'synthwave'], { label: 'Theme' }) : null));

  root.append(card('Meme',
    toggle(store, 'fun.meme.enabled', 'Show a programming meme', { onChange: re }),
    f.meme.enabled ? h('div', { class: 'grid-2' },
      textInput(store, 'fun.meme.url', { label: 'Image URL', type: 'url', placeholder: 'https://…/meme.png', maxlength: 600, validate: httpsCheck, help: 'Use an image you have the right to share.' }),
      textInput(store, 'fun.meme.caption', { label: 'Caption (optional)', maxlength: 120 })) : null));

  root.append(card('Coding animation',
    toggle(store, 'fun.codingGif.enabled', 'Show an animated GIF', { onChange: re }),
    f.codingGif.enabled ? h('div', { class: 'grid-2' },
      textInput(store, 'fun.codingGif.url', { label: 'GIF URL', type: 'url', placeholder: 'https://…/coding.gif', maxlength: 600, validate: httpsCheck }),
      numberInput(store, 'fun.codingGif.width', { label: 'Width (px)', min: 50, max: 800, step: 10 })) : null));

  root.append(card('Currently listening',
    toggle(store, 'fun.listening.enabled', 'Show a "now playing" card', { onChange: re }),
    f.listening.enabled ? h('div', { class: 'grid-2' },
      textInput(store, 'fun.listening.url', { label: 'Card image URL', type: 'url', placeholder: 'https://… (e.g. a self-hosted Spotify card)', maxlength: 600, validate: httpsCheck }),
      textInput(store, 'fun.listening.link', { label: 'Link (optional)', type: 'url', placeholder: 'https://open.spotify.com/…', maxlength: 300 })) : null));

  root.append(h('p', { class: 'notice', text: 'Quote and joke cards are served by external open-source services (change them in Settings → Providers). To keep your profile fully static, use the developer quote instead.' }));
}
