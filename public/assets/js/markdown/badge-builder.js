/** Custom badges built with Shields.io (or any HTTPS badge image URL). */
import { shieldsBadge, img, link, safeUrl, oneLine } from './markdown-utils.js';
import { section, headingFor } from './section-builder.js';

export const BADGE_STYLES = ['flat', 'flat-square', 'plastic', 'for-the-badge', 'social'];

export function badgeUrl(ctx, b) {
  const custom = safeUrl(b.customUrl, { httpsOnly: true });
  if (custom) return custom;
  if (!oneLine(b.label) && !oneLine(b.message)) return '';
  return shieldsBadge({
    base: ctx.providers.shields,
    label: oneLine(b.label),
    message: oneLine(b.message),
    color: b.color || '2F81F7',
    labelColor: b.labelColor || '',
    style: BADGE_STYLES.includes(b.style) ? b.style : 'flat',
    logo: (b.logo || '').trim().toLowerCase().replace(/[^a-z0-9.+-]/g, ''),
    logoColor: b.logoColor ? b.logoColor.replace(/^#/, '') : '',
  });
}

export function buildBadges(ctx) {
  const items = (ctx.state.badges.items || []).map(b => {
    const src = badgeUrl(ctx, b);
    if (!src) return '';
    const alt = [oneLine(b.label), oneLine(b.message)].filter(Boolean).join(': ') || 'badge';
    return link(b.link, img(src, alt));
  }).filter(Boolean);
  return items.length ? section(ctx, headingFor(ctx, 'badges'), items.join('\n')) : '';
}
