/**
 * Shareable layout presets. A preset captures *design* — section order,
 * headings, header style, badge/stat styles, themes — and never personal
 * content (name, links, text, username). It travels in a URL:
 *
 *   editor.php?preset=z.<base64url(deflate-raw(JSON))>   (or j.<base64url(JSON)> without compression)
 */
import { sanitizeState, SECTION_META, isCustomSection } from './state-defaults.js';
import { uid } from './markdown/markdown-utils.js';

export const PRESET_VERSION = 1;
const MAX_ENCODED = 12000;   // characters accepted from a URL
const MAX_JSON = 64 * 1024;  // bytes after decompression

const pick = (obj, keys) => Object.fromEntries(keys.filter(k => obj && k in obj).map(k => [k, obj[k]]));

export function extractPreset(state, { includeTech = false, name = '' } = {}) {
  const customHeadings = {};
  for (const c of state.custom || []) customHeadings[c.uid] = c.heading || '';
  return {
    v: PRESET_VERSION,
    n: String(name).slice(0, 60),
    t: state.templateId,
    align: state.align,
    dividers: state.dividers,
    sections: (state.sections || []).map(s => isCustomSection(s.id)
      ? { c: customHeadings[s.id.slice(7)] ?? '', e: s.enabled ? 1 : 0 }
      : { id: s.id, e: s.enabled ? 1 : 0 }),
    headings: state.headings,
    profile: pick(state.profile, ['headerStyle', 'greeting', 'typingColor', 'typingFont', 'bannerColor', 'showAvatar', 'avatarSize']),
    tech: { ...pick(state.tech, ['style', 'badgeStyle', 'iconSource', 'iconColor', 'customColor', 'iconSize', 'group']), ...(includeTech ? { items: (state.tech.items || []).map(i => i.id).slice(0, 120) } : {}) },
    social: pick(state.social, ['style', 'badgeStyle']),
    stats: state.stats,
    trophies: state.trophies,
    projects: pick(state.projects, ['style', 'cardTheme']),
    donations: pick(state.donations, ['badgeStyle']),
    visitor: pick(state.visitor, ['provider', 'label', 'color', 'labelColor', 'style', 'icon', 'align']),
    fun: {
      quote: state.fun?.quote, joke: state.fun?.joke,
      devQuote: { enabled: !!state.fun?.devQuote?.enabled },
      greeting: { enabled: !!state.fun?.greeting?.enabled },
    },
  };
}

/* ---------- encoding ---------- */

const b64url = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = str => {
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
};

async function pipe(bytes, stream, limit = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) { await reader.cancel(); throw new Error('Preset is too large.'); }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

export async function encodePreset(preset) {
  const json = new TextEncoder().encode(JSON.stringify(preset));
  if (typeof CompressionStream === 'function') {
    try { return 'z.' + b64url(await pipe(json, new CompressionStream('deflate-raw'))); } catch { /* fall through */ }
  }
  return 'j.' + b64url(json);
}

export async function decodePreset(code) {
  const str = String(code || '').trim();
  if (!/^[zj]\.[A-Za-z0-9_-]+$/.test(str) || str.length > MAX_ENCODED) throw new Error('This preset link is not valid.');
  let bytes = unb64url(str.slice(2));
  if (str[0] === 'z') {
    if (typeof DecompressionStream !== 'function') throw new Error('Your browser cannot open compressed preset links. Please update it.');
    bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), MAX_JSON);
  }
  if (bytes.length > MAX_JSON) throw new Error('Preset is too large.');
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (!data || typeof data !== 'object' || data.v !== PRESET_VERSION || !Array.isArray(data.sections)) throw new Error('This preset link is not valid.');
  return data;
}

export function presetUrl(base, code) {
  const u = new URL(base);
  u.search = '';
  u.hash = '';
  u.searchParams.set('preset', code);
  return u.toString();
}

/* ---------- applying ---------- */

/**
 * Applies a preset to a copy of the state. Personal content is untouched.
 * Custom section *headings* from the preset are added (empty) only when the
 * user has no custom section with that heading yet.
 */
export function applyPreset(current, preset, { catalog = [], useTech = false } = {}) {
  const s = JSON.parse(JSON.stringify(current));
  const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
  if (typeof preset.t === 'string') s.templateId = preset.t;
  if (preset.align === 'left' || preset.align === 'center') s.align = preset.align;
  if (typeof preset.dividers === 'boolean') s.dividers = preset.dividers;
  s.headings = { ...s.headings, ...obj(preset.headings) };
  Object.assign(s.profile, obj(preset.profile));
  const techStyle = { ...obj(preset.tech) };
  const techIds = Array.isArray(techStyle.items) ? techStyle.items : null;
  delete techStyle.items;
  Object.assign(s.tech, techStyle);
  if (useTech && techIds && catalog.length) {
    const byId = new Map(catalog.map(i => [i.id, i]));
    s.tech.items = techIds.map(id => byId.get(id)).filter(Boolean).map(i => ({ id: i.id, name: i.name, logo: i.logo || null, color: i.color, category: i.category || '' }));
  }
  Object.assign(s.social, obj(preset.social));
  Object.assign(s.stats, obj(preset.stats));
  Object.assign(s.trophies, obj(preset.trophies));
  Object.assign(s.projects, obj(preset.projects));
  Object.assign(s.donations, obj(preset.donations));
  Object.assign(s.visitor, obj(preset.visitor));
  for (const [k, v] of Object.entries(obj(preset.fun))) if (s.fun[k]) Object.assign(s.fun[k], obj(v));

  // Section order
  const order = [];
  const usedCustom = new Set();
  for (const sec of preset.sections) {
    if (sec && typeof sec.id === 'string' && SECTION_META[sec.id]) {
      order.push({ id: sec.id, enabled: !!sec.e });
    } else if (sec && typeof sec.c === 'string') {
      let c = s.custom.find(x => x.heading === sec.c && !usedCustom.has(x.uid));
      if (!c && sec.e) {
        if (s.custom.length >= 20) continue;
        c = { uid: uid(), heading: sec.c.slice(0, 120), content: '', image: '', imageWidth: '', links: [] };
        s.custom.push(c);
      }
      if (c) { usedCustom.add(c.uid); order.push({ id: 'custom:' + c.uid, enabled: !!sec.e }); }
    }
  }
  // User's other custom sections stay (before the footer), then any missing built-ins.
  const rest = s.sections.filter(x => !order.some(o => o.id === x.id));
  const footerIdx = order.findIndex(o => o.id === 'footer');
  const extraCustom = rest.filter(x => isCustomSection(x.id));
  if (footerIdx >= 0) order.splice(footerIdx, 0, ...extraCustom); else order.push(...extraCustom);
  order.push(...rest.filter(x => !isCustomSection(x.id)).map(x => ({ id: x.id, enabled: false })));
  s.sections = order;
  return sanitizeState(s);
}

/** Short description of a preset for the confirmation dialog. */
export function describePreset(p) {
  const on = (p.sections || []).filter(s => s.e).length;
  const parts = [`${on} section${on === 1 ? '' : 's'}`];
  if (p.profile?.headerStyle) parts.push(`${p.profile.headerStyle} header`);
  if (p.stats?.theme) parts.push(`${p.stats.theme} theme`);
  if (p.tech?.style) parts.push(`tech as ${p.tech.style}`);
  return parts.join(' · ');
}
