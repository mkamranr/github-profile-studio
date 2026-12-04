/** Technology stack section: badges, icons or plain names, optionally grouped by category. */
import { shieldsBadge, img, hex } from './markdown-utils.js';
import { section, headingFor, heading } from './section-builder.js';
import { simpleIconUrl } from './social-builder.js';

function renderItems(ctx, items) {
  const t = ctx.state.tech;
  const size = Math.min(80, Math.max(16, +t.iconSize || 40));
  if (t.style === 'names') {
    return items.map(i => '`' + i.name.replace(/`/g, "'") + '`').join(' · ');
  }
  const out = items.map(i => {
    const badge = () => img(shieldsBadge({ base: ctx.providers.shields, label: i.name, color: i.color, logo: i.logo || '', style: t.badgeStyle || 'for-the-badge' }), i.name);
    if (t.style === 'icons' && i.logo) {
      const src = t.iconSource === 'self' && ctx.providers.self
        ? `${ctx.providers.self}/api/icon.php?slug=${encodeURIComponent(i.logo)}&color=${t.iconColor === 'white' ? 'ffffff' : t.iconColor === 'custom' ? hex(t.customColor, 'ffffff') : hex(i.color, '555555')}`
        : simpleIconUrl(ctx, i.logo, i.color, t.iconColor, t.customColor);
      return img(src, i.name, { width: size, height: size });
    }
    return badge(); // icons requested but no logo available: fall back to a text badge
  });
  return out.filter(Boolean).join(t.style === 'icons' ? '&nbsp;\n' : '\n');
}

export function buildTechStack(ctx) {
  const t = ctx.state.tech;
  const items = (t.items || []).filter(i => i && i.name);
  if (!items.length) return '';
  let body;
  if (t.group) {
    const groups = new Map();
    for (const i of items) {
      const key = i.category || 'other';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(i);
    }
    body = [...groups.entries()].map(([cat, list]) => {
      const name = ctx.categories[cat] || 'Other';
      return `${heading(name, ctx, 4)}\n\n${renderItems(ctx, list)}`;
    }).join('\n\n');
  } else {
    body = renderItems(ctx, items);
  }
  return section(ctx, headingFor(ctx, 'tech_stack'), body);
}

