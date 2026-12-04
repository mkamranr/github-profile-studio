/**
 * GitHub statistics cards. These reference external providers (configurable
 * in Settings); their availability and accuracy are outside this app's control.
 */
import { img, link, withQuery } from './markdown-utils.js';
import { section, headingFor } from './section-builder.js';

/** Theme names differ slightly between providers; map the common ones. */
const STREAK_THEME = { github_dark: 'dark', dark: 'dark', catppuccin_mocha: 'catppuccin-mocha', rose_pine: 'rose-pine', transparent: 'transparent', default: 'default' };
const ACTIVITY_THEME = { tokyonight: 'tokyo-night', github_dark: 'github-compact', dark: 'github-compact', onedark: 'react-dark', radical: 'radical', merko: 'merko', gruvbox: 'gruvbox', dracula: 'dracula', synthwave: 'synthwave-84', nord: 'nord', highcontrast: 'high-contrast', default: 'minimal' };
const SUMMARY_THEME = { tokyonight: 'tokyonight', github_dark: 'github_dark', dark: 'github_dark', radical: 'radical', dracula: 'dracula', gruvbox: 'gruvbox', nord: 'nord_dark', onedark: 'vue-dark', synthwave: 'solarized', default: 'default' };

export function statsCards(ctx) {
  const s = ctx.state.stats;
  const u = ctx.username;
  if (!u) return [];
  const theme = s.theme || 'default';
  const cards = [];
  if (s.showStats) {
    cards.push({ alt: `${u}'s GitHub stats`, src: withQuery(ctx.providers.stats, {
      username: u, show_icons: !!s.showIcons, theme, hide_border: !!s.hideBorder,
      include_all_commits: !!s.includeAllCommits, count_private: !!s.countPrivate,
      rank_icon: s.rankIcon && s.rankIcon !== 'default' ? s.rankIcon : null, hide_title: !!s.hideTitle,
    }) });
  }
  if (s.showLangs) {
    cards.push({ alt: 'Top languages', src: withQuery(ctx.providers.langs, {
      username: u, layout: s.langsLayout || 'compact', langs_count: Math.min(20, Math.max(1, +s.langsCount || 6)),
      theme, hide_border: !!s.hideBorder, hide_title: !!s.hideTitle,
    }) });
  }
  if (s.showStreak) {
    cards.push({ alt: 'GitHub streak', src: withQuery(ctx.providers.streak, {
      user: u, theme: STREAK_THEME[theme] || theme, hide_border: !!s.hideBorder,
    }) });
  }
  if (s.showSummary) {
    cards.push({ alt: 'Profile summary', wide: true, src: withQuery(ctx.providers.summary, {
      username: u, theme: SUMMARY_THEME[theme] || 'default',
    }) });
  }
  if (s.showActivity) {
    cards.push({ alt: 'Contribution activity graph', wide: true, src: withQuery(ctx.providers.activity, {
      username: u, theme: ACTIVITY_THEME[theme] || 'github-compact', hide_border: !!s.hideBorder, area: true,
    }) });
  }
  return cards;
}

export function buildStats(ctx) {
  const s = ctx.state.stats;
  if (!ctx.username) {
    ctx.warnings.push('GitHub Statistics needs a GitHub username — it was left out of the README.');
    return '';
  }
  const cards = statsCards(ctx);
  if (!cards.length) return '';
  const profileUrl = `https://github.com/${ctx.username}`;
  const wrap = html => (s.linkToProfile ? link(profileUrl, html) : html);
  const sideBySide = s.layout === 'side-by-side';

  const rows = [];
  let pair = [];
  for (const c of cards) {
    if (c.wide || !sideBySide) {
      if (pair.length) { rows.push(pair); pair = []; }
      rows.push([c]);
      continue;
    }
    pair.push(c);
    if (pair.length === 2) { rows.push(pair); pair = []; }
  }
  if (pair.length) rows.push(pair);

  const html = rows.map(row => row.map(c => {
    const attrs = c.wide ? { width: '100%' } : row.length === 2 ? { height: 180 } : {};
    return wrap(img(c.src, c.alt, attrs));
  }).join('\n')).join('\n<br/>\n');

  return section(ctx, headingFor(ctx, 'github_stats'), html);
}
