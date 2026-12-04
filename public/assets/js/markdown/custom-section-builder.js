/** User-defined sections: heading, free Markdown, optional image and links. */
import { img, safeUrl, escMdInline, oneLine } from './markdown-utils.js';
import { section } from './section-builder.js';

export function buildCustomSection(ctx, c) {
  if (!c) return '';
  const parts = [];
  const content = (c.content || '').trim();
  if (content) parts.push(content);
  const width = /^\d{1,4}%?$/.test(String(c.imageWidth || '')) ? c.imageWidth : '';
  const image = img(c.image, oneLine(c.heading) || 'image', { width });
  if (image) parts.push(ctx.align === 'center' ? `<p align="center">\n  ${image}\n</p>` : image);
  const links = (c.links || []).map(l => {
    const url = safeUrl(l.url, { allowMailto: true });
    return url ? `- [${escMdInline(oneLine(l.label) || url)}](${url})` : '';
  }).filter(Boolean);
  if (links.length) parts.push(links.join('\n'));
  return section(ctx, c.heading, parts.join('\n\n'), { centered: false });
}
