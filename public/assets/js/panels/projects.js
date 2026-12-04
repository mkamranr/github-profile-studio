/** Project Showcase panel: pick public repositories or add projects manually. */
import { h, panelHead, card, segmented, selectInput, sectionBar, sortableList, moveItem, button, toast, collapsible, fieldWrap, icon } from '../components.js';
import { uid, safeUrl } from '../markdown/markdown-utils.js';

const MAX = 30;

export async function render(root, app) {
  const { store } = app;
  const comp = await app.load('components').catch(() => ({ statsThemes: ['default'] }));
  const pr = store.state.projects;
  root.append(panelHead('Projects', 'Highlight the repositories you are proudest of.'));
  root.append(sectionBar(store, 'projects'));
  root.append(card('Display',
    h('div', { class: 'grid-2' },
      segmented(store, 'projects.style', [['list', 'List'], ['table', 'Table'], ['cards', 'Repo cards']], { label: 'Style', onChange: () => app.rerender() }),
      pr.style === 'cards' ? selectInput(store, 'projects.cardTheme', comp.statsThemes, { label: 'Card theme' }) : h('span')),
    pr.style === 'cards' ? h('p', { class: 'help muted', text: 'Cards are rendered by github-readme-stats and work for public GitHub repositories only.' }) : null));

  /* Selected projects */
  const items = pr.items;
  root.append(card(`Selected projects (${items.length})`, sortableList({
    items, label: 'project', empty: 'No projects yet. Pick from your repositories below or add one manually.',
    renderItem: (p, i) => {
      const desc = h('input', { type: 'text', value: p.description, maxlength: 400, placeholder: 'Short description', 'aria-label': `Description for ${p.name}` });
      desc.addEventListener('input', () => store.set(`projects.items.${i}.description`, desc.value, { coalesce: `projects.items.${i}.description` }));
      const meta = [p.language, p.stars ? `★ ${p.stars}` : '', p.forks ? `⑂ ${p.forks}` : ''].filter(Boolean).join(' · ');
      return { title: p.name, titleText: p.name, sub: meta || p.url || '', body: desc };
    },
    onMove: (a, b) => store.mutate(s => moveItem(s.projects.items, a, b), { reason: 'structure' }),
    onRemove: i => store.mutate(s => { s.projects.items.splice(i, 1); }, { reason: 'structure' }),
  })));

  /* Repository picker */
  const repoCard = card('Your public repositories');
  root.append(repoCard);
  const username = store.state.github.username;
  if (!username) {
    repoCard.append(h('p', { class: 'muted', text: 'Enter your GitHub username in the top bar to pick from your public repositories.' }));
  } else {
    const status = h('div', { class: 'panel-loading' }, icon('loader-circle', 'icon spin'), `Loading repositories for @${username}…`);
    repoCard.append(status);
    app.loadRepos().then(repos => status.replaceWith(repoPicker(app, repos)), err => {
      status.replaceWith(h('div', { class: 'stack' },
        h('div', { class: 'notice warn', text: err.message || 'Could not load repositories.' }),
        h('div', {}, button('Try again', { cls: 'btn btn-sm btn-outline', icon: 'refresh-cw', onClick: () => app.rerender() }))));
    });
  }

  /* Manual entry */
  const name = h('input', { type: 'text', maxlength: 100, placeholder: 'project-name' });
  const url = h('input', { type: 'url', maxlength: 300, placeholder: 'https://github.com/you/project' });
  const desc = h('input', { type: 'text', maxlength: 400, placeholder: 'What it does' });
  const lang = h('input', { type: 'text', maxlength: 40, placeholder: 'TypeScript' });
  root.append(collapsible('Add a project manually', false,
    h('div', { class: 'grid-2' }, fieldWrap('Name', name), fieldWrap('URL', url), fieldWrap('Description', desc), fieldWrap('Language', lang)),
    h('div', {}, button('Add project', { cls: 'btn btn-sm btn-primary', icon: 'plus', onClick: () => {
      if (!name.value.trim()) { toast('Enter a project name.', 'info'); return; }
      if (url.value.trim() && !safeUrl(url.value)) { toast('That URL is not valid.', 'error'); return; }
      if (store.state.projects.items.length >= MAX) { toast(`Up to ${MAX} projects.`, 'info'); return; }
      store.mutate(s => {
        s.projects.items.push({ uid: uid(), name: name.value.trim(), owner: '', url: url.value.trim(), description: desc.value.trim(), language: lang.value.trim(), stars: 0, forks: 0 });
        enable(s);
      }, { reason: 'structure' });
    } }))));
}

function enable(s) {
  const sec = s.sections.find(x => x.id === 'projects');
  if (sec) sec.enabled = true;
}

function repoPicker(app, repos) {
  const { store } = app;
  const search = h('input', { type: 'search', placeholder: `Search ${repos.length} repositories…`, 'aria-label': 'Search repositories' });
  const sort = h('select', { 'aria-label': 'Sort repositories' }, h('option', { value: 'stars', text: 'Most stars' }), h('option', { value: 'updated', text: 'Recently updated' }), h('option', { value: 'name', text: 'Name' }));
  const showForks = h('input', { type: 'checkbox' });
  const list = h('div', { class: 'repo-list' });

  const draw = () => {
    const q = search.value.trim().toLowerCase();
    const selected = new Set(store.state.projects.items.map(p => p.name.toLowerCase()));
    let rows = repos.filter(r => (showForks.checked || !r.fork) && (!q || r.name.toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q)));
    rows.sort(sort.value === 'stars' ? (a, b) => b.stars - a.stars : sort.value === 'name' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
    list.replaceChildren(...rows.map(r => {
      const cb = h('input', { type: 'checkbox', checked: selected.has(r.name.toLowerCase()), 'aria-label': `Show ${r.name}` });
      cb.addEventListener('change', () => {
        if (cb.checked) {
          if (store.state.projects.items.length >= MAX) { cb.checked = false; toast(`Up to ${MAX} projects.`, 'info'); return; }
          store.mutate(s => {
            s.projects.items.push({ uid: uid(), name: r.name, owner: store.state.github.username, url: r.url, description: r.description || '', language: r.language || '', stars: r.stars, forks: r.forks });
            enable(s);
          }, { reason: 'structure' });
        } else {
          store.mutate(s => { s.projects.items = s.projects.items.filter(p => p.name.toLowerCase() !== r.name.toLowerCase()); }, { reason: 'structure' });
        }
      });
      return h('label', { class: 'repo-row' }, cb,
        h('div', { class: 'grow' }, h('div', { text: r.name + (r.fork ? ' (fork)' : '') + (r.archived ? ' (archived)' : '') }), r.description ? h('div', { class: 'desc', text: r.description }) : null),
        h('span', { class: 'meta', text: [r.language, `★ ${r.stars}`].filter(Boolean).join(' · ') }));
    }));
    if (!rows.length) list.append(h('div', { class: 'empty', text: repos.length ? 'No repositories match.' : 'No public repositories found.' }));
  };
  search.addEventListener('input', draw);
  sort.addEventListener('change', draw);
  showForks.addEventListener('change', draw);
  draw();
  return h('div', { class: 'stack' },
    h('div', { class: 'grid-2' }, search, sort),
    h('label', { class: 'check' }, showForks, 'Include forks'),
    list,
    h('div', {}, button('Refresh list', { cls: 'btn btn-sm btn-ghost', icon: 'refresh-cw', onClick: () => app.loadRepos(true).then(() => app.rerender(), e => toast(e.message, 'error')) })));
}
