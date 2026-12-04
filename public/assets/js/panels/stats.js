/** GitHub Statistics panel. */
import { h, panelHead, card, toggle, selectInput, segmented, numberInput, sectionBar } from '../components.js';

export async function render(root, app) {
  const { store } = app;
  const comp = await app.load('components').catch(() => ({ statsThemes: ['default'] }));
  const s = store.state.stats;
  root.append(panelHead('GitHub Statistics', 'Live stats cards rendered by open-source services when someone views your profile.'));
  if (!store.state.github.username) {
    root.append(h('div', { class: 'notice warn' }, 'Statistics need your GitHub username. Enter it in the top bar (no need to fetch).'));
  }
  root.append(sectionBar(store, 'github_stats'));
  root.append(card('Cards',
    h('div', { class: 'stack' },
      toggle(store, 'stats.showStats', 'Profile stats', { help: 'Stars, commits, pull requests, issues and contributions, with a rank.' }),
      toggle(store, 'stats.showLangs', 'Most used languages', { help: 'Language distribution across your public repositories.', onChange: () => app.rerender() }),
      toggle(store, 'stats.showStreak', 'Contribution streak', { help: 'Current streak, longest streak and total contributions.' }),
      toggle(store, 'stats.showSummary', 'Profile summary card', { help: 'Contribution calendar summary (GitHub Profile Summary Cards).' }),
      toggle(store, 'stats.showActivity', 'Contribution activity graph', { help: 'Daily contributions over the last month.' }))));
  root.append(card('Appearance',
    h('div', { class: 'grid-2' },
      selectInput(store, 'stats.theme', comp.statsThemes, { label: 'Theme' }),
      segmented(store, 'stats.layout', [['side-by-side', 'Side by side'], ['stacked', 'Stacked']], { label: 'Layout' }),
      s.showLangs ? selectInput(store, 'stats.langsLayout', [['compact', 'Compact'], ['normal', 'Detailed'], ['donut', 'Donut'], ['donut-vertical', 'Donut (vertical)'], ['pie', 'Pie']], { label: 'Languages layout' }) : null,
      s.showLangs ? numberInput(store, 'stats.langsCount', { label: 'Number of languages', min: 1, max: 20 }) : null),
    h('div', { class: 'stack' },
      toggle(store, 'stats.hideBorder', 'Hide card borders'),
      toggle(store, 'stats.showIcons', 'Show icons on the stats card'),
      toggle(store, 'stats.hideTitle', 'Hide card titles'),
      toggle(store, 'stats.linkToProfile', 'Link cards to my GitHub profile'))));
  root.append(card('Counting',
    h('div', { class: 'stack' },
      toggle(store, 'stats.includeAllCommits', 'Count all-time commits', { help: 'Instead of only the current year.' }),
      toggle(store, 'stats.countPrivate', 'Include private contributions', { help: 'Only shows numbers GitHub exposes publicly (requires "Private contributions" enabled in your GitHub settings).' }))));
  root.append(h('p', { class: 'notice' }, 'These cards are served by third-party services (configurable in Settings → Providers). Their numbers come from GitHub\'s public data, may be cached, and can differ from your profile page. Public instances are sometimes rate-limited; self-hosting your own instance is the most reliable option.'));
}
