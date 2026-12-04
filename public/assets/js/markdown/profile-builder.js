/** Header, About Me and footer sections. */
import { escText, oneLine, img, alignBlock, withQuery, hex, isEmail, safeUrl } from './markdown-utils.js';
import { section, headingFor } from './section-builder.js';

export const ABOUT_PROMPTS = [
  ['working_on', '🔭', "I'm currently working on"],
  ['learning', '🌱', "I'm currently learning"],
  ['collaborate', '👯', "I'm looking to collaborate on"],
  ['help_with', '🤝', "I'm looking for help with"],
  ['ask_me', '💬', 'Ask me about'],
  ['reach_me', '📫', 'How to reach me:'],
  ['pronouns', '😄', 'Pronouns:'],
  ['fun_fact', '⚡', 'Fun fact:'],
];

function displayName(ctx) {
  const p = ctx.state.profile;
  return oneLine(p.name) || ctx.username || '';
}

function titleText(ctx) {
  const p = ctx.state.profile;
  const name = displayName(ctx);
  const greeting = oneLine(p.greeting);
  if (!name) return greeting ? greeting.replace(/[,\s]*I['’]m\s*$/i, '').trim() || 'Hi there 👋' : 'Hi there 👋';
  return greeting ? `${greeting} ${name}` : name;
}

function typingUrl(ctx, lines) {
  const p = ctx.state.profile;
  const encoded = lines.map(l => encodeURIComponent(l).replace(/%20/g, '+')).join(';');
  const base = withQuery(ctx.providers.typing, {
    font: p.typingFont || 'Fira Code', weight: 600, size: 22, pause: 1000,
    color: hex(p.typingColor, 'A371F7').toUpperCase(),
    center: ctx.align === 'center', vCenter: true, width: 600, lines: 'X',
  });
  return base.replace(/lines=X$/, 'lines=' + encoded);
}

function bannerUrl(ctx) {
  const p = ctx.state.profile;
  const own = safeUrl(p.banner, { httpsOnly: true });
  if (own) return own;
  const color = p.bannerColor === 'gradient' || p.bannerColor === 'auto' || p.bannerColor === 'timeGradient'
    ? p.bannerColor : hex(p.bannerColor, '7C3AED');
  return withQuery(ctx.providers.capsule, {
    type: 'waving', color, height: 200, section: 'header',
    text: displayName(ctx) || 'Welcome', fontSize: 52, fontAlignY: 38, animation: 'fadeIn', fontColor: 'ffffff',
  });
}

export function buildHeader(ctx) {
  const p = ctx.state.profile;
  const center = ctx.align === 'center';
  const style = ['centered', 'left', 'banner', 'typing'].includes(p.headerStyle) ? p.headerStyle : 'centered';
  const title = titleText(ctx);
  const tagline = oneLine(p.tagline);
  const intro = (p.intro || '').trim();
  const avatar = p.showAvatar ? img(p.avatar, displayName(ctx) || 'avatar', { width: Math.min(400, Math.max(40, +p.avatarSize || 120)), align: style === 'left' && !center ? 'right' : '' }) : '';
  const out = [];

  const h1 = center ? `<h1 align="center">${escText(title)}</h1>` : `# ${title}`;
  if (style === 'banner') out.push(img(bannerUrl(ctx), displayName(ctx) || 'Header banner', { width: '100%' }));
  if (avatar) out.push(center ? `<p align="center">\n  ${avatar}\n</p>` : avatar);
  // A generated capsule banner already shows the name; a custom banner image does not.
  if (style !== 'banner' || safeUrl(p.banner, { httpsOnly: true })) out.push(h1);

  if (style === 'typing') {
    const lines = [tagline, ...(p.typingLines || []).map(oneLine)].filter(Boolean);
    if (lines.length) {
      const svg = img(typingUrl(ctx, lines), tagline || lines[0]);
      out.push(center ? `<p align="center">\n  ${svg}\n</p>` : svg);
    }
  } else if (tagline) {
    out.push(center ? `<h3 align="center">${escText(tagline)}</h3>` : `### ${tagline}`);
  }
  if (intro) out.push(alignBlock(intro, ctx.align));
  return out.filter(Boolean).join('\n\n');
}

export function buildAbout(ctx) {
  const { about, profile } = ctx.state;
  const parts = [];
  if (about.text?.trim()) parts.push(about.text.trim());
  const bullets = [];
  if (about.showLocation && oneLine(profile.company)) bullets.push(`- 💼 Currently at **${oneLine(profile.company)}**`);
  if (about.showLocation && oneLine(profile.location)) bullets.push(`- 📍 Based in **${oneLine(profile.location)}**`);
  for (const [key, emoji, label] of ABOUT_PROMPTS) {
    let v = oneLine(about.prompts?.[key]);
    if (!v) continue;
    if (key === 'reach_me' && isEmail(v)) v = `[${v}](mailto:${v})`;
    bullets.push(`- ${emoji} ${label} **${v}**`);
  }
  if (bullets.length) parts.push(bullets.join('\n'));
  return section(ctx, headingFor(ctx, 'about'), parts.join('\n\n'), { centered: false });
}

export function buildFooter(ctx) {
  const text = (ctx.state.footer?.text || '').trim();
  if (!text) return '';
  return alignBlock(`<sub>${escText(oneLine(text))}</sub>`, ctx.align === 'center' ? 'center' : 'left');
}
