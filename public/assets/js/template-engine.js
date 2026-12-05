/**
 * Template engine: a template is a JSON description of structure and style
 * (section order, headings, badge styles, stats layout). Applying one keeps
 * the user's own content and only fills starter content into empty fields.
 */
import { DEFAULT_HEADINGS, isCustomSection } from './state-defaults.js';

export function applyTemplate(state, tpl, catalogItems = []) {
  const s = state;
  s.templateId = tpl.id;
  s.align = tpl.align === 'left' ? 'left' : 'center';
  s.dividers = !!tpl.dividers;

  // Sections: template order first (enabled), keep custom sections enabled, everything else after (disabled), footer last.
  const wanted = (tpl.sections || []).filter(id => id !== 'footer');
  const custom = s.sections.filter(x => isCustomSection(x.id));
  const rest = s.sections.filter(x => !wanted.includes(x.id) && !isCustomSection(x.id) && x.id !== 'footer');
  s.sections = [
    ...wanted.map(id => ({ id, enabled: true })),
    ...custom,
    ...rest.map(x => ({ id: x.id, enabled: false })),
    { id: 'footer', enabled: tpl.footer !== false },
  ];

  s.headings = { ...DEFAULT_HEADINGS, ...(tpl.headings || {}) };

  if (tpl.header) {
    s.profile.headerStyle = tpl.header.style || 'centered';
    if (typeof tpl.header.greeting === 'string') s.profile.greeting = tpl.header.greeting;
  }
  if (tpl.tech) {
    s.tech.style = tpl.tech.style || s.tech.style;
    s.tech.badgeStyle = tpl.tech.badgeStyle || s.tech.badgeStyle;
    s.tech.group = !!tpl.tech.group;
  }
  if (tpl.social) {
    s.social.style = tpl.social.style || s.social.style;
    s.social.badgeStyle = tpl.social.badgeStyle || s.social.badgeStyle;
  }
  if (tpl.stats) Object.assign(s.stats, tpl.stats);
  s.trophies.theme = TROPHY_THEME[s.stats.theme] || 'flat';
  s.projects.cardTheme = s.stats.theme || 'default';
  if (tpl.projectsStyle) s.projects.style = tpl.projectsStyle;
  s.donations.badgeStyle = s.social.badgeStyle;
  s.fun.quote.theme = QUOTE_THEME[s.stats.theme] || 'dark';

  // Starter content only where the user has nothing yet.
  const starter = tpl.starter || {};
  if (!s.profile.tagline && starter.tagline) s.profile.tagline = starter.tagline;
  if (!s.badges.items.length && Array.isArray(starter.badges)) {
    s.badges.items = starter.badges.slice(0, 5).map(b => ({ uid: Math.random().toString(36).slice(2, 9), label: String(b.label || ''), message: String(b.message || ''), color: String(b.color || ''), labelColor: '', style: String(b.style || 'flat'), logo: String(b.logo || ''), logoColor: '', link: '', customUrl: '' }));
  }
  if (!s.tech.items.length && Array.isArray(starter.tech) && catalogItems.length) {
    const byId = new Map(catalogItems.map(i => [i.id, i]));
    s.tech.items = starter.tech.map(id => byId.get(id)).filter(Boolean).map(techRecord);
  }
  return s;
}

export function techRecord(i) {
  return { id: i.id, name: i.name, logo: i.logo || null, color: i.color, category: i.category || '' };
}

const TROPHY_THEME = { tokyonight: 'tokyonight', radical: 'radical', gruvbox: 'gruvbox', dracula: 'dracula', onedark: 'onedark', nord: 'nord', github_dark: 'darkhub', dark: 'darkhub', 'chartreuse-dark': 'matrix', synthwave: 'radical', merko: 'gruvbox', default: 'flat' };
const QUOTE_THEME = { tokyonight: 'tokyonight', radical: 'radical', gruvbox: 'gruvbox', dracula: 'dracula', onedark: 'onedark', merko: 'merko', synthwave: 'synthwave', default: 'light' };
