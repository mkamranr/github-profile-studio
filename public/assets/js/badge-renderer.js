/**
 * Local badge renderer: draws a Shields.io-style badge as an SVG data URL so
 * the badge builder previews instantly and offline. The README itself still
 * links to Shields.io; this is only an approximation for the editor.
 */
const NAMED = {
  brightgreen: '44cc11', green: '97ca00', yellowgreen: 'a4a61d', yellow: 'dfb317', orange: 'fe7d37', red: 'e05d44',
  blue: '007ec6', grey: '555555', gray: '555555', lightgrey: '9f9f9f', lightgray: '9f9f9f', blueviolet: '8a2be2',
  success: '44cc11', important: 'fe7d37', critical: 'e05d44', informational: '007ec6', inactive: '9f9f9f',
  black: '000000', white: 'ffffff',
};

export function badgeColor(value, fallback) {
  const v = String(value || '').trim().replace(/^#/, '').toLowerCase();
  if (NAMED[v]) return NAMED[v];
  if (/^[0-9a-f]{3}$/.test(v)) return v.split('').map(c => c + c).join('');
  return /^[0-9a-f]{6}$/.test(v) ? v : fallback;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Approximate text width for Verdana 11px (same idea as the PHP SvgService).
function textWidth(text, big) {
  let w = 0;
  for (const ch of text) {
    if (ch === ' ') w += 3.9;
    else if (/[il.,:;'|!]/.test(ch)) w += 3.4;
    else if (/[fjrt()[\]]/.test(ch)) w += 4.6;
    else if (/[mwMW]/.test(ch)) w += 10.2;
    else if (/[A-Z]/.test(ch)) w += 7.6;
    else if (/[0-9]/.test(ch)) w += 7.0;
    else if (ch.codePointAt(0) > 255) w += 11;
    else w += 6.6;
  }
  return big ? w + [...text].length * 1.1 : w;
}

function luminance(hex) {
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * @param {object} o  { label, message, color, labelColor, style, logoPath, logoColor }
 *   logoPath: an SVG path "d" in a 24×24 viewBox (e.g. from a bundled Simple Icon)
 * @returns {string} SVG markup
 */
export function renderBadge({ label = '', message = '', color = '', labelColor = '', style = 'flat', logoPath = '', logoColor = '' }) {
  const big = style === 'for-the-badge';
  const social = style === 'social';
  let l = String(label).trim();
  let m = String(message).trim();
  if (big) { l = l.toUpperCase(); m = m.toUpperCase(); }
  // A single-part badge ("badge/Python-3776AB") shows its text on the coloured side.
  const onlyOne = !m && l;
  if (onlyOne) { m = l; l = ''; }

  const h = big ? 28 : 20;
  const pad = big ? 12 : 6;
  const logoW = logoPath ? (big ? 14 : 14) + (big ? 6 : 3) : 0;
  const c = social ? 'fafafa' : badgeColor(color, '2f81f7');
  const lc = social ? 'fcfcfc' : badgeColor(labelColor, onlyOne ? c : '555555');
  let lw = l ? Math.ceil(textWidth(l, big) + pad * 2) : 0;
  if (logoPath) lw = lw ? lw + logoW : 0;
  let mw = Math.ceil(textWidth(m, big) + pad * 2 + (logoPath && !lw ? logoW : 0));
  const w = lw + mw;
  const radius = big || style === 'flat-square' ? 0 : social ? 3 : style === 'plastic' ? 4 : 3;
  const textColor = side => (luminance(side) > 0.55 ? '#333' : '#fff');
  const ty = big ? 18 : 14;
  const weight = big ? ' font-weight="bold" letter-spacing="1"' : '';
  const shadow = !big && !social;

  const logoColorHex = badgeColor(logoColor, luminance(lw ? lc : c) > 0.55 ? '333333' : 'ffffff');
  const logo = logoPath
    ? `<path transform="translate(${pad} ${(h - 14) / 2}) scale(${14 / 24})" fill="#${logoColorHex}" d="${esc(logoPath)}"/>`
    : '';
  const lx = (lw + (logoPath ? logoW : 0)) / 2;
  const mx = lw + (mw + (logoPath && !lw ? logoW : 0)) / 2;
  const text = (x, s, side) => (shadow ? `<text x="${x}" y="${ty + 1}" fill="#010101" fill-opacity=".3">${esc(s)}</text>` : '')
    + `<text x="${x}" y="${ty}" fill="${textColor(side)}">${esc(s)}</text>`;
  const gradient = style === 'flat' || style === 'plastic'
    ? `<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" role="img" aria-label="${esc([l, m].filter(Boolean).join(': '))}">`
    + gradient
    + `<clipPath id="r"><rect width="${w}" height="${h}" rx="${radius}"/></clipPath><g clip-path="url(#r)">`
    + (lw ? `<rect width="${lw}" height="${h}" fill="#${lc}"/>` : '')
    + `<rect x="${lw}" width="${mw}" height="${h}" fill="#${c}"/>`
    + (gradient ? `<rect width="${w}" height="${h}" fill="url(#s)"/>` : '')
    + `</g>${social ? `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${radius}" fill="none" stroke="#d5d5d5"/>` : ''}`
    + logo
    + `<g text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="${big ? 10 : 11}"${weight}>`
    + (lw ? text(lx, l, lc) : '') + text(mx, m, c) + '</g></svg>';
}

export function badgeDataUrl(opts) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(renderBadge(opts));
}

/** Loads the path of a bundled Simple Icon (cached). Resolves to '' if not bundled. */
const logoCache = new Map();
export function loadLogoPath(base, slug) {
  const s = String(slug || '').toLowerCase();
  if (!/^[a-z0-9]{1,60}$/.test(s)) return Promise.resolve('');
  if (!logoCache.has(s)) {
    const tryFile = folder => fetch(`${base}assets/icons/${folder}/${s}.svg`).then(r => (r.ok ? r.text() : ''));
    logoCache.set(s, tryFile('technologies').then(t => t || tryFile('social'))
      .then(t => (t.match(/<path[^>]*\sd="([^"]+)"/) || [])[1] || '')
      .catch(() => ''));
  }
  return logoCache.get(s);
}
