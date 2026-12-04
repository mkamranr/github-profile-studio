/** GitHub trophies via a configurable trophy provider (no local trophy calculation). */
import { img, link, withQuery } from './markdown-utils.js';
import { section, headingFor } from './section-builder.js';

export const TROPHY_TYPES = ['Stars', 'Commits', 'Followers', 'PullRequest', 'Issues', 'Repositories', 'Experience', 'MultiLanguage', 'Reviews', 'AchieveSuperRank', 'AchieveSSRank', 'AchieveSRank', 'AllSuperRank', 'Joined2020', 'LongTimeAccount', 'AncientAccount', 'OGAccount'];

export function buildTrophies(ctx) {
  const t = ctx.state.trophies;
  if (!ctx.username) {
    ctx.warnings.push('Trophies need a GitHub username — they were left out of the README.');
    return '';
  }
  const hidden = new Set(t.hide || []);
  const shown = TROPHY_TYPES.filter(x => !hidden.has(x));
  if (!shown.length) return '';
  const src = withQuery(ctx.providers.trophies, {
    username: ctx.username,
    theme: t.theme || 'flat',
    'no-frame': !!t.noFrame,
    'no-bg': !!t.noBg,
    'margin-w': Math.min(40, Math.max(0, +t.marginW || 0)) || null,
    column: Math.min(10, Math.max(1, +t.column || 7)),
    row: Math.min(5, Math.max(1, +t.row || 1)),
    title: hidden.size ? shown.join(',') : null,
  });
  const html = link(`https://github.com/${ctx.username}`, img(src, `${ctx.username}'s GitHub trophies`));
  const aligned = { ...ctx, align: ['left', 'center', 'right'].includes(t.align) ? t.align : ctx.align };
  return section(aligned, headingFor(ctx, 'trophies'), html);
}
