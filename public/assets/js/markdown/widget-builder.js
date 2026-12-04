/** Fun components and the visitor counter. */
import { img, link, withQuery, hex, safeUrl, oneLine, escText, alignBlock } from './markdown-utils.js';
import { section, headingFor } from './section-builder.js';

export function buildFun(ctx) {
  const f = ctx.state.fun;
  const parts = [];
  if (f.greeting?.enabled && oneLine(f.greeting.text)) {
    parts.push(`<p><b>${escText(oneLine(f.greeting.text))}</b></p>`);
  }
  if (f.devQuote?.enabled && oneLine(f.devQuote.text)) {
    parts.push(`<p><i>“${escText(oneLine(f.devQuote.text))}”</i></p>`);
  }
  if (f.quote?.enabled) {
    parts.push(img(withQuery(ctx.providers.quotes, { type: f.quote.layout === 'vertical' ? 'vertical' : 'horizontal', theme: f.quote.theme || 'dark' }), 'Random dev quote'));
  }
  if (f.joke?.enabled) {
    parts.push(img(withQuery(ctx.providers.jokes, { theme: f.joke.theme || 'default' }), 'Random dev joke'));
  }
  if (f.meme?.enabled) {
    const m = img(safeUrl(f.meme.url, { httpsOnly: true }), oneLine(f.meme.caption) || 'Programming meme', { width: 400 });
    if (m) parts.push(m + (oneLine(f.meme.caption) ? `<br/><sub>${escText(oneLine(f.meme.caption))}</sub>` : ''));
  }
  if (f.codingGif?.enabled) {
    const w = Math.min(800, Math.max(50, +f.codingGif.width || 400));
    const g = img(safeUrl(f.codingGif.url, { httpsOnly: true }), 'Coding animation', { width: w });
    if (g) parts.push(g);
  }
  if (f.listening?.enabled) {
    const l = img(safeUrl(f.listening.url, { httpsOnly: true }), 'Currently listening');
    if (l) parts.push(link(f.listening.link, l));
  }
  const body = parts.filter(Boolean).join('\n<br/><br/>\n');
  return body ? section(ctx, headingFor(ctx, 'fun'), body) : '';
}

export function visitorBadgeUrl(ctx) {
  const v = ctx.state.visitor;
  if (!ctx.username) return '';
  if (v.provider === 'komarev') {
    return withQuery(ctx.providers.komarev, {
      username: ctx.username, label: oneLine(v.label) || 'Profile views', color: hex(v.color, '0e75b6'),
      style: v.style === 'for-the-badge' || v.style === 'flat-square' || v.style === 'plastic' ? v.style : 'flat',
    });
  }
  if (!ctx.providers.self) return '';
  // Query-string form works with or without mod_rewrite (the /api/views/USER route is an alias).
  return withQuery(`${ctx.providers.self}/api/visitor-counter.php`, {
    username: ctx.username, label: oneLine(v.label) || 'Profile views', color: hex(v.color, '7C3AED'), label_color: hex(v.labelColor, '555555'),
    style: v.style || 'flat', icon: v.icon ? 1 : null,
  });
}

export function buildVisitor(ctx) {
  const v = ctx.state.visitor;
  if (!ctx.username) {
    ctx.warnings.push('The visitor counter needs a GitHub username — it was left out of the README.');
    return '';
  }
  const src = visitorBadgeUrl(ctx);
  if (!src) return '';
  const align = ['left', 'center', 'right'].includes(v.align) ? v.align : ctx.align;
  const badge = img(src, oneLine(v.label) || 'Profile views');
  const h = headingFor(ctx, 'visitor_counter');
  return h ? section({ ...ctx, align }, h, badge) : alignBlock(badge, align === 'left' ? 'left' : align);
}
