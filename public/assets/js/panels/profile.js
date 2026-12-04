/** Profile panel: GitHub summary, header style, name/tagline/intro, avatar and details. */
import { h, panelHead, card, textInput, textArea, selectInput, numberInput, toggle, colorInput, segmented, sectionBar, fieldWrap } from '../components.js';
import { safeUrl } from '../markdown/markdown-utils.js';

const urlCheck = v => (safeUrl(v) ? '' : 'Enter a valid http(s) URL.');
const httpsCheck = v => (safeUrl(v, { httpsOnly: true }) ? '' : 'Use an https:// image URL.');

export async function render(root, app) {
  const { store } = app;
  const p = store.state.profile;
  const style = p.headerStyle;

  root.append(panelHead('Profile', 'Your name, headline and introduction — the first thing visitors see.'));
  root.append(githubCard(app));
  root.append(sectionBar(store, 'header', { heading: false }));

  root.append(card('Header style',
    segmented(store, 'profile.headerStyle', [['centered', 'Centered'], ['left', 'Left aligned'], ['typing', 'Typing animation'], ['banner', 'Banner']], {
      onChange: () => app.rerender(),
    }),
    h('div', { class: 'help muted', text: {
      centered: 'A big centered greeting with your tagline underneath.',
      left: 'Classic left-aligned heading. Pairs well with an avatar on the right.',
      typing: 'Your tagline and extra lines are typed out by an animated SVG (Readme Typing SVG).',
      banner: 'A wave banner with your name (capsule-render), or your own banner image.',
    }[style] || '' })));

  const details = h('div', { class: 'grid-2' },
    textInput(store, 'profile.greeting', { label: 'Greeting', placeholder: "Hi 👋, I'm", maxlength: 60 }),
    textInput(store, 'profile.name', { label: 'Display name', placeholder: 'Your name', maxlength: 80 }),
    h('div', { class: 'span-2' }, textInput(store, 'profile.tagline', { label: 'Tagline / headline', placeholder: 'AI Engineer | Full Stack Developer', maxlength: 140 })));
  root.append(card('Name & headline', details));

  if (style === 'typing') {
    const id = 'typing-lines';
    const ta = h('textarea', { id, rows: 3, maxlength: 600, placeholder: 'Building things with Python and TypeScript\nOpen source enthusiast' });
    ta.value = (p.typingLines || []).join('\n');
    ta.addEventListener('input', () => store.set('profile.typingLines', ta.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 8), { coalesce: 'typing' }));
    root.append(card('Typing animation',
      fieldWrap('Extra lines (one per line)', ta, { id, help: 'The tagline is typed first, then these lines in order.' }),
      h('div', { class: 'grid-2' },
        colorInput(store, 'profile.typingColor', { label: 'Text colour' }),
        selectInput(store, 'profile.typingFont', ['Fira Code', 'JetBrains Mono', 'Source Code Pro', 'Roboto Mono', 'Inter', 'Poppins', 'Montserrat'], { label: 'Font' }))));
  }

  if (style === 'banner') {
    root.append(card('Banner',
      textInput(store, 'profile.banner', { label: 'Custom banner image (optional)', placeholder: 'https://…/banner.png', type: 'url', maxlength: 600, validate: httpsCheck, help: 'Leave empty to generate a wave banner with your name.' }),
      selectInput(store, 'profile.bannerColor', [['gradient', 'Gradient'], ['timeGradient', 'Time-based gradient'], ['auto', 'Random colour'], ['7C3AED', 'Violet'], ['2F81F7', 'Blue'], ['0D1117', 'GitHub dark']], { label: 'Generated banner colour' })));
  }

  const comp = await app.load('components').catch(() => ({ intros: [] }));
  const introField = textArea(store, 'profile.intro', { label: 'Short introduction', placeholder: 'One or two sentences about what you do. Markdown is supported.', maxlength: 600, rows: 3 });
  const suggestions = h('div', { class: 'suggestions', 'aria-label': 'Example introductions' },
    (comp.intros || []).map(i => h('button', { type: 'button', text: i.role, title: i.text, on: { click: () => { store.set('profile.intro', i.text); app.rerender(); } } })));
  root.append(card('Introduction', introField, h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Start from an example' }), suggestions)));

  root.append(card('Avatar',
    toggle(store, 'profile.showAvatar', 'Show avatar image in the header', { onChange: () => app.rerender() }),
    p.showAvatar ? h('div', { class: 'grid-2' },
      textInput(store, 'profile.avatar', { label: 'Image URL', placeholder: 'https://avatars.githubusercontent.com/…', type: 'url', maxlength: 600, validate: httpsCheck, help: 'Filled automatically when you fetch your GitHub profile.' }),
      numberInput(store, 'profile.avatarSize', { label: 'Width (px)', min: 40, max: 400, step: 10 })) : null));

  root.append(card('Details',
    h('div', { class: 'grid-2' },
      textInput(store, 'profile.location', { label: 'Location', placeholder: 'Abu Dhabi, UAE', maxlength: 80 }),
      textInput(store, 'profile.company', { label: 'Current job / company', placeholder: 'Acme Inc.', maxlength: 80 }),
      h('div', { class: 'span-2' }, textInput(store, 'profile.website', { label: 'Personal website', placeholder: 'https://example.com', type: 'url', maxlength: 300, validate: urlCheck }))),
    h('p', { class: 'help muted', text: 'Location and company appear as bullets in About Me (you can turn that off there). Add your website as a social link to show it as a badge.' })));
}

function githubCard(app) {
  const gp = app.github.profile;
  const u = app.store.state.github.username;
  if (gp && gp.username === u) {
    return card('GitHub profile',
      h('div', { class: 'gh-summary' },
        gp.avatar ? h('img', { src: gp.avatar, alt: '', width: 56, height: 56, referrerpolicy: 'no-referrer' }) : null,
        h('div', {},
          h('strong', { text: gp.name || gp.username }), ' ', h('span', { class: 'muted', text: '@' + gp.username }),
          h('div', { class: 'nums' },
            h('span', {}, h('b', { text: String(gp.public_repos) }), ' repositories'),
            h('span', {}, h('b', { text: String(gp.followers) }), ' followers'),
            h('span', {}, h('b', { text: String(gp.following) }), ' following'),
            gp.created_at ? h('span', { text: 'joined ' + new Date(gp.created_at).getFullYear() }) : null))));
  }
  return h('div', { class: 'notice' }, u
    ? `Using GitHub username @${u} for stats and links. Press "Fetch Profile" in the top bar to fill empty fields from your public profile.`
    : 'Tip: type your GitHub username in the top bar and press "Fetch Profile" to fill in your details automatically. Everything also works manually.');
}
