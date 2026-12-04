/**
 * Shared helpers for Markdown generation. Pure functions, no DOM access,
 * so the whole engine also runs under Node for tests.
 */

/** Escape text for use inside HTML element content or attribute values. */
export function escHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Escape text for HTML element content (quotes stay readable in the Markdown source). */
export function escText(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Escape text so it is shown literally inside Markdown link text / alt text. */
export function escMdInline(value) {
  return String(value ?? '').replace(/([\\`*_{}\[\]()<>#|!])/g, '\\$1').replace(/\s+/g, ' ').trim();
}

/** Strip characters that would break a single-line Markdown construct (headings, list items). */
export function oneLine(value) {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

const SAFE_SCHEMES = ['https:', 'http:'];

/**
 * Returns a safe absolute URL or '' if the input is unusable.
 * Only http(s) is accepted (and mailto: when allowMailto), which blocks
 * javascript:, data:, vbscript: and friends.
 */
export function safeUrl(input, { allowMailto = false, httpsOnly = false } = {}) {
  if (typeof input !== 'string') return '';
  let raw = input.trim();
  if (!raw || raw.length > 2048) return '';
  if (allowMailto && /^mailto:/i.test(raw)) {
    const addr = raw.slice(7).split('?')[0];
    return isEmail(decodeSafe(addr)) ? 'mailto:' + addr : '';
  }
  if (/^\/\//.test(raw)) raw = 'https:' + raw;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = 'https://' + raw;
  let url;
  try { url = new URL(raw); } catch { return ''; }
  if (!SAFE_SCHEMES.includes(url.protocol)) return '';
  if (httpsOnly && url.protocol !== 'https:') return '';
  if (!url.hostname || !url.hostname.includes('.') && url.hostname !== 'localhost') return '';
  // Parentheses and spaces break Markdown link syntax; URL() already encodes spaces.
  return url.href.replace(/\(/g, '%28').replace(/\)/g, '%29');
}

function decodeSafe(s) { try { return decodeURIComponent(s); } catch { return s; } }

export function isEmail(value) {
  return typeof value === 'string' && /^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[^\s@<>()"',;:]{2,}$/.test(value.trim());
}

/** Normalises a colour to 6-digit hex without '#', or returns the fallback. */
export function hex(value, fallback = '555555') {
  if (typeof value !== 'string') return fallback;
  let v = value.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(v)) v = v.split('').map(c => c + c).join('');
  return /^[0-9a-f]{6}$/.test(v) ? v : fallback;
}

/** 'white' or 'black', whichever reads better on the given background colour. */
export function contrastOn(bgHex) {
  const v = hex(bgHex, '555555');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.45 ? 'black' : 'white';
}

/** Encodes a segment for a Shields.io static badge path (- and _ are escaped by doubling). */
export function shieldsSegment(text) {
  return encodeURIComponent(String(text ?? '').replace(/-/g, '--').replace(/_/g, '__')).replace(/%20/g, '_');
}

/** Builds a query string from an object, skipping null/undefined/''/false values. */
export function query(params) {
  const parts = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === '' || v === false) continue;
    parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v === true ? 'true' : String(v)));
  }
  return parts.length ? parts.join('&') : '';
}

/** Appends a query string to a base URL that may already contain one. */
export function withQuery(base, params) {
  const q = query(params);
  if (!q) return base;
  return base + (base.includes('?') ? '&' : '?') + q;
}

/**
 * Static Shields.io badge URL.
 * badge({ label: 'Python', color: '3776AB', logo: 'python', style: 'for-the-badge' })
 */
export function shieldsBadge({ base = 'https://img.shields.io', label = '', message = '', color = '555555', labelColor = '', style = 'flat', logo = '', logoColor = '' }) {
  const c = hex(color, '555555');
  const path = message
    ? `${shieldsSegment(label)}-${shieldsSegment(message)}-${c}`
    : `${shieldsSegment(label)}-${c}`;
  return withQuery(`${base.replace(/\/$/, '')}/badge/${path}`, {
    style,
    logo: logo || null,
    logoColor: logo ? (logoColor || contrastOn(c)) : null,
    labelColor: labelColor ? hex(labelColor, '') : null,
  });
}

/** <img> tag. Only safe URLs are emitted; returns '' otherwise. */
export function img(src, alt, { width, height, align } = {}) {
  const url = safeUrl(src);
  if (!url) return '';
  const attrs = [`src="${escHtml(url)}"`, `alt="${escHtml(alt || '')}"`];
  if (width) attrs.push(`width="${escHtml(width)}"`);
  if (height) attrs.push(`height="${escHtml(height)}"`);
  if (align) attrs.push(`align="${escHtml(align)}"`);
  return `<img ${attrs.join(' ')} />`;
}

/** Wraps HTML in a link when href is a safe URL. */
export function link(href, inner, { allowMailto = false } = {}) {
  const url = safeUrl(href, { allowMailto });
  return url ? `<a href="${escHtml(url)}">${inner}</a>` : inner;
}

/** HTML block aligned with GitHub's supported align attribute; Markdown inside still renders. */
export function alignBlock(content, align = 'center') {
  if (!content) return '';
  if (!align || align === 'left') return content;
  return `<div align="${align}">\n\n${content}\n\n</div>`;
}

/** HTML paragraph aligned (for image rows / inline HTML only — Markdown is not processed inside). */
export function alignP(html, align = 'center') {
  if (!html) return '';
  return align && align !== 'left' ? `<p align="${align}">\n  ${html}\n</p>` : `<p>\n  ${html}\n</p>`;
}

/** Collapses 3+ blank lines and trims trailing whitespace. */
export function tidy(md) {
  return md.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** Lower-case a username for URLs only after validating it. */
export function validGithubUsername(u) {
  return typeof u === 'string' && /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(u.trim());
}

/** Short random id for list items. */
export function uid() {
  return Math.random().toString(36).slice(2, 9);
}
