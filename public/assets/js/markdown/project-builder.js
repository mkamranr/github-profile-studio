/** Project showcase: Markdown list, table or repository pin cards. */
import { safeUrl, escMdInline, oneLine, img, link, withQuery, validGithubUsername } from './markdown-utils.js';
import { section, headingFor } from './section-builder.js';

function repoUrl(ctx, p) {
  const own = safeUrl(p.url);
  if (own) return own;
  const owner = validGithubUsername(p.owner) ? p.owner : ctx.username;
  return owner && /^[\w.-]{1,100}$/.test(p.name) ? `https://github.com/${owner}/${p.name}` : '';
}

export function buildProjects(ctx) {
  const pr = ctx.state.projects;
  const items = (pr.items || []).filter(p => oneLine(p.name));
  if (!items.length) return '';
  let body = '';

  if (pr.style === 'cards') {
    const cards = items.map(p => {
      const owner = validGithubUsername(p.owner) ? p.owner : ctx.username;
      if (!owner || !/^[\w.-]{1,100}$/.test(p.name)) return '';
      const src = withQuery(ctx.providers.pin, { username: owner, repo: p.name, theme: pr.cardTheme || 'default', hide_border: true });
      return link(repoUrl(ctx, p), img(src, p.name, { width: '49%' }));
    }).filter(Boolean);
    if (!cards.length) return '';
    body = cards.join('\n');
    return section(ctx, headingFor(ctx, 'projects'), body);
  }

  if (pr.style === 'table') {
    const cell = v => escMdInline(v).replace(/\|/g, '\\|');
    const rows = items.map(p => {
      const url = repoUrl(ctx, p);
      const name = url ? `[**${cell(p.name)}**](${url})` : `**${cell(p.name)}**`;
      return `| ${name} | ${cell(oneLine(p.description)) || '—'} | ${cell(p.language) || '—'} | ${+p.stars || 0} |`;
    });
    body = ['| Project | Description | Language | ⭐ |', '|---|---|---|---|', ...rows].join('\n');
    return section(ctx, headingFor(ctx, 'projects'), body, { centered: false });
  }

  body = items.map(p => {
    const url = repoUrl(ctx, p);
    const name = url ? `[**${escMdInline(p.name)}**](${url})` : `**${escMdInline(p.name)}**`;
    const meta = [p.language ? `\`${p.language.replace(/`/g, '')}\`` : '', +p.stars ? `⭐ ${+p.stars}` : '', +p.forks ? `🍴 ${+p.forks}` : ''].filter(Boolean).join(' · ');
    const desc = oneLine(p.description);
    return `- ${name}${desc ? ` — ${desc}` : ''}${meta ? `  \n  ${meta}` : ''}`;
  }).join('\n');
  return section(ctx, headingFor(ctx, 'projects'), body, { centered: false });
}
