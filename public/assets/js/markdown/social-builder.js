/** Social links and donation buttons. */
import { safeUrl, isEmail, shieldsBadge, img, link, escMdInline, oneLine, hex, contrastOn } from './markdown-utils.js';
import { section, headingFor } from './section-builder.js';

/**
 * Turns what the user typed (a username, handle, email or full URL) into a
 * safe link for the platform. Returns '' when the value is not usable.
 */
export function resolvePlatformUrl(platform, value) {
  let v = String(value ?? '').trim();
  if (!v || !platform) return '';
  if (platform.type === 'email') {
    v = v.replace(/^mailto:/i, '');
    return isEmail(v) ? 'mailto:' + v : '';
  }
  if (platform.id === 'whatsapp' && !/^https?:/i.test(v)) {
    const digits = v.replace(/\D/g, '');
    return digits.length >= 6 ? platform.prefix + digits : '';
  }
  const looksLikeUrl = /^https?:\/\//i.test(v) || /^[\w-]+(\.[\w-]+)+\/\S*/.test(v);
  if (looksLikeUrl || !platform.prefix) return safeUrl(v);
  const handle = v.replace(/^@/, '');
  if (!/^[\w.\-~]{1,100}$/.test(handle)) return '';
  return safeUrl(platform.prefix + handle);
}

/** Simple Icons CDN URL, with a light fallback colour for near-black brands in dark mode. */
export function simpleIconUrl(ctx, logo, colorHex, mode = 'brand', custom = 'ffffff') {
  const base = ctx.providers.simpleicons.replace(/\/+$/, '');
  if (mode === 'white') return `${base}/${logo}/white`;
  if (mode === 'custom') return `${base}/${logo}/${hex(custom, 'ffffff')}`;
  const c = hex(colorHex, '');
  if (!c) return `${base}/${logo}`;
  return contrastOn(c) === 'white' && isVeryDark(c) ? `${base}/${logo}/${c}/white` : `${base}/${logo}/${c}`;
}

function isVeryDark(c) {
  const n = parseInt(c, 16);
  return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255) < 120;
}

export function buildSocial(ctx) {
  const { social } = ctx.state;
  const platforms = ctx.platforms?.social || {};
  const items = [];
  for (const l of social.links || []) {
    const p = platforms[l.platform];
    const url = resolvePlatformUrl(p, l.value);
    if (!p || !url) continue;
    const label = oneLine(l.label) || p.name;
    if (social.style === 'text') {
      items.push(`[${escMdInline(label)}](${url})`);
    } else if (social.style === 'icons' && p.logo) {
      items.push(link(url, img(simpleIconUrl(ctx, p.logo, p.color), label, { width: 32, height: 32 }), { allowMailto: true }));
    } else {
      const badge = shieldsBadge({ base: ctx.providers.shields, label, color: p.color, logo: p.logo || '', style: social.badgeStyle || 'for-the-badge' });
      items.push(link(url, img(badge, label), { allowMailto: true }));
    }
  }
  if (!items.length) return '';
  const sep = social.style === 'text' ? ' · ' : social.style === 'icons' ? '&nbsp;&nbsp;\n' : '\n';
  return section(ctx, headingFor(ctx, 'social'), items.join(sep));
}

export function buildDonations(ctx) {
  const { donations } = ctx.state;
  const platforms = ctx.platforms?.donation || {};
  const items = [];
  for (const d of donations.items || []) {
    const p = platforms[d.platform];
    const url = resolvePlatformUrl(p, d.value);
    if (!p || !url) continue;
    const text = oneLine(d.text) || p.text || p.name;
    const badge = shieldsBadge({
      base: ctx.providers.shields, label: text, color: p.color, logo: p.logo || '',
      style: donations.badgeStyle || 'for-the-badge', logoColor: p.textColor || '',
    });
    items.push(link(url, img(badge, text)));
  }
  return items.length ? section(ctx, headingFor(ctx, 'donations'), items.join('\n')) : '';
}
