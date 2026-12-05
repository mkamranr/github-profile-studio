/** Profile panel: GitHub summary, header style, name/tagline/intro, avatar and details. */
import { h, panelHead, card, textInput, textArea, selectInput, numberInput, toggle, colorInput, segmented, sectionBar, fieldWrap, button, icon, toast } from '../components.js';
import { safeUrl, uid } from '../markdown/markdown-utils.js';
import { fetchStatistics, LANGUAGE_ALIASES } from '../github.js';
import { techRecord } from '../template-engine.js';
import { contributionsCard, aiSuggest } from '../account.js';

const urlCheck = v => (safeUrl(v) ? '' : 'Enter a valid http(s) URL.');
const httpsCheck = v => (safeUrl(v, { httpsOnly: true }) ? '' : 'Use an https:// image URL.');

export async function render(root, app) {
  const { store } = app;
  const p = store.state.profile;
  const style = p.headerStyle;

  root.append(panelHead('Profile', 'Your name, headline and introduction — the first thing visitors see.'));
  root.append(githubCard(app));
  if (store.state.github.username) root.append(insightsCard(app));
  const contrib = contributionsCard(app);
  if (contrib) root.append(contrib);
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
    h('div', { class: 'span-2' }, textInput(store, 'profile.tagline', { label: 'Tagline / headline', placeholder: 'AI Engineer | Full Stack Developer', maxlength: 140 }),
      aiSuggest(app, 'tagline', { apply: t => { store.set('profile.tagline', t); app.rerender(); }, context: () => aiContext(store) })));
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
  root.append(card('Introduction', introField,
    aiSuggest(app, 'intro', { apply: t => { store.set('profile.intro', t); app.rerender(); }, context: () => ({ ...aiContext(store), current: store.state.profile.intro }) }),
    h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Start from an example' }), suggestions)));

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

/* ---------- Repository insights ---------- */

function insightsCard(app) {
  const { store } = app;
  const u = store.state.github.username;
  const body = h('div', { class: 'panel-loading' }, icon('loader-circle', 'icon spin'), 'Loading repository insights…');
  const box = card(h('span', {}, 'Repository insights ', h('span', { class: 'muted', text: 'public, non-forked repositories' })), body);

  const cached = app.github.stats?.for === u ? Promise.resolve(app.github.stats.data) : fetchStatistics(u, app.apiBase, () => app.loadRepos());
  cached.then(async stats => {
    app.github.stats = { for: u, data: stats };
    // Note: no isConnected check — on re-render this resolves before the new panel is attached.
    const catalog = await app.load('technologies').catch(() => ({ items: [] }));
    body.replaceWith(renderInsights(app, stats, catalog.items));
  }, err => {
    body.replaceWith(h('div', { class: 'stack' },
      h('p', { class: 'muted', text: err.message || 'Repository insights are unavailable right now.' }),
      h('div', {}, button('Try again', { cls: 'btn btn-sm btn-outline', icon: 'refresh-cw', onClick: () => { app.github.stats = null; app.rerender(); } }))));
  });
  return box;
}

function renderInsights(app, stats, catalogItems) {
  const { store } = app;
  const fmt = n => Number(n || 0).toLocaleString();
  const numbers = h('div', { class: 'insight-nums' },
    [['star', stats.total_stars, 'stars'], ['git-fork', stats.total_forks, 'forks'], ['folder-git-2', stats.original_repositories, 'original repos'], ['layers', stats.forked_repositories, 'forks of others']]
      .map(([ic, n, label]) => h('div', { class: 'insight' }, icon(ic), h('b', { text: fmt(n) }), h('span', { text: label }))));

  const langs = Object.entries(stats.languages_by_repo || {}).slice(0, 8);
  const total = langs.reduce((n, [, c]) => n + c, 0) || 1;
  const byName = new Map(catalogItems.map(i => [i.name.toLowerCase(), i]));
  const byId = new Map(catalogItems.map(i => [i.id, i]));
  const match = name => {
    const key = name.toLowerCase();
    const alias = LANGUAGE_ALIASES[key];
    if (alias === '') return null;
    return (alias && byId.get(alias)) || byName.get(key) || byId.get(key.replace(/[^a-z0-9]/g, '')) || null;
  };
  const bar = h('div', { class: 'lang-bar', role: 'img', 'aria-label': 'Language distribution: ' + langs.map(([l, c]) => `${l} ${Math.round(c / total * 100)}%`).join(', ') });
  const legend = h('ul', { class: 'lang-legend' });
  for (const [lang, count] of langs) {
    const color = match(lang)?.color || '#8b949e';
    const seg = h('span');
    seg.style.width = (count / total * 100) + '%';
    seg.style.background = color;
    bar.append(seg);
    const dot = h('i');
    dot.style.background = color;
    legend.append(h('li', {}, dot, h('span', { text: lang }), h('span', { class: 'muted', text: `${count} repo${count === 1 ? '' : 's'}` })));
  }

  const addable = langs.map(([l]) => match(l)).filter(Boolean);
  const addLangs = () => {
    const have = new Set(store.state.tech.items.map(i => i.id));
    const fresh = addable.filter(i => !have.has(i.id));
    if (!fresh.length) { toast('Your top languages are already in the Tech Stack.', 'info'); return; }
    store.mutate(s => {
      s.tech.items.push(...fresh.map(techRecord));
      const sec = s.sections.find(x => x.id === 'tech_stack');
      if (sec) sec.enabled = true;
    }, { reason: 'structure' });
    toast(`Added ${fresh.map(i => i.name).join(', ')} to the Tech Stack.`, 'success', { action: { label: 'Undo', fn: () => store.undo() } });
  };

  const top = (stats.top_repositories || []).filter(r => r.stars > 0 || stats.top_repositories.length <= 3).slice(0, 3);
  const addProjects = () => {
    const have = new Set(store.state.projects.items.map(p => p.name.toLowerCase()));
    const repos = app.github.repos || [];
    const fresh = top.filter(r => !have.has(r.name.toLowerCase()));
    if (!fresh.length) { toast('Those repositories are already in your projects.', 'info'); return; }
    store.mutate(s => {
      for (const r of fresh) {
        const full = repos.find(x => x.name === r.name) || {};
        s.projects.items.push({ uid: uid(), name: r.name, owner: s.github.username, url: r.url, description: full.description || '', language: r.language || '', stars: r.stars, forks: full.forks || 0 });
      }
      const sec = s.sections.find(x => x.id === 'projects');
      if (sec) sec.enabled = true;
    }, { reason: 'structure' });
    toast(`Added ${fresh.length} project${fresh.length === 1 ? '' : 's'}.`, 'success', { action: { label: 'Undo', fn: () => store.undo() } });
  };

  return h('div', { class: 'stack' },
    numbers,
    langs.length ? h('div', { class: 'stack' }, bar, legend) : h('p', { class: 'muted', text: 'No language data in public repositories yet.' }),
    top.length ? h('div', { class: 'top-repos' }, h('span', { class: 'field-label', text: 'Most-starred' }),
      ...top.map(r => h('span', { class: 'tag', text: `${r.name} ★ ${fmt(r.stars)}` }))) : null,
    h('div', { class: 'row-flex' },
      addable.length ? button('Add top languages to Tech Stack', { cls: 'btn btn-sm btn-outline', icon: 'code-xml', onClick: addLangs }) : null,
      top.length ? button('Add top repositories to Projects', { cls: 'btn btn-sm btn-outline', icon: 'folder-git-2', onClick: addProjects }) : null),
    h('p', { class: 'help muted', text: 'Counts come from your public repositories only. The stats cards in your README are rendered separately by the stats provider and may include more.' }));
}

/** What the AI may use: things the user already typed, nothing else. */
export function aiContext(store) {
  const s = store.state;
  return { name: s.profile.name, tagline: s.profile.tagline, tech: s.tech.items.map(i => i.name).slice(0, 20) };
}
