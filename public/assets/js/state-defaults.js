/**
 * The editor state schema and its defaults. Pure data + pure functions so it
 * can be shared by the editor, the Markdown engine and Node tests.
 */
import { uid } from './markdown/markdown-utils.js';

export const SCHEMA_VERSION = 1;

/** Every built-in section. Custom sections use the id `custom:<uid>`. */
export const SECTION_META = {
  header:          { name: 'Header',            panel: 'profile' },
  about:           { name: 'About Me',          panel: 'about' },
  social:          { name: 'Social Links',      panel: 'social' },
  tech_stack:      { name: 'Tech Stack',        panel: 'tech' },
  badges:          { name: 'Badges',            panel: 'badges' },
  github_stats:    { name: 'GitHub Statistics', panel: 'stats' },
  trophies:        { name: 'Trophies',          panel: 'trophies' },
  projects:        { name: 'Projects',          panel: 'projects' },
  donations:       { name: 'Donations',         panel: 'donations' },
  fun:             { name: 'Fun Components',    panel: 'fun' },
  visitor_counter: { name: 'Visitor Counter',   panel: 'visitor' },
  footer:          { name: 'Footer',            panel: 'settings' },
};

export const DEFAULT_HEADINGS = {
  about: '🚀 About Me',
  social: '🌐 Connect With Me',
  tech_stack: '🛠️ Tech Stack',
  badges: '🏷️ Badges',
  github_stats: '📊 GitHub Statistics',
  trophies: '🏆 GitHub Trophies',
  projects: '📌 Featured Projects',
  donations: '💖 Support Me',
  fun: '😄 Fun Corner',
  visitor_counter: '',
};

export const DEFAULT_PROVIDERS = {
  stats: 'https://github-readme-stats.vercel.app/api',
  langs: 'https://github-readme-stats.vercel.app/api/top-langs/',
  pin: 'https://github-readme-stats.vercel.app/api/pin/',
  streak: 'https://streak-stats.demolab.com',
  activity: 'https://github-readme-activity-graph.vercel.app/graph',
  summary: 'https://github-profile-summary-cards.vercel.app/api/cards/profile-details',
  trophies: 'https://github-profile-trophy.vercel.app/',
  typing: 'https://readme-typing-svg.demolab.com',
  capsule: 'https://capsule-render.vercel.app/api',
  quotes: 'https://quotes-github-readme.vercel.app/api',
  jokes: 'https://readme-jokes.vercel.app/api',
  simpleicons: 'https://cdn.simpleicons.org',
  shields: 'https://img.shields.io',
  komarev: 'https://komarev.com/ghpvc/',
  self: '', // this app's public URL, filled in at runtime for self-hosted counters/icons
};

export function defaultState() {
  return {
    schema: SCHEMA_VERSION,
    templateId: 'modern-dark',
    github: { username: '' },
    align: 'center',
    dividers: true,
    sections: [
      'header', 'social', 'about', 'tech_stack', 'github_stats', 'trophies', 'projects',
      'badges', 'donations', 'fun', 'visitor_counter', 'footer',
    ].map(id => ({ id, enabled: ['header', 'social', 'about', 'tech_stack', 'github_stats', 'footer'].includes(id) })),
    headings: { ...DEFAULT_HEADINGS },
    profile: {
      name: '',
      greeting: "Hi 👋, I'm",
      tagline: '',
      intro: '',
      headerStyle: 'typing', // centered | left | banner | typing
      avatar: '',
      showAvatar: false,
      avatarSize: 120,
      banner: '',
      bannerColor: 'gradient',
      typingLines: [],
      typingColor: 'A371F7',
      typingFont: 'Fira Code',
      location: '',
      company: '',
      website: '',
    },
    about: {
      text: '',
      prompts: { working_on: '', learning: '', collaborate: '', help_with: '', ask_me: '', reach_me: '', pronouns: '', fun_fact: '' },
      showLocation: true,
    },
    tech: { items: [], style: 'badges', badgeStyle: 'for-the-badge', iconSource: 'simpleicons', iconColor: 'brand', customColor: 'ffffff', iconSize: 40, group: false },
    social: { links: [], style: 'badges', badgeStyle: 'for-the-badge' },
    stats: {
      showStats: true, showLangs: true, showStreak: true, showActivity: false, showSummary: false,
      theme: 'tokyonight', layout: 'side-by-side', hideBorder: true, showIcons: true,
      includeAllCommits: false, countPrivate: false, rankIcon: 'default', langsLayout: 'compact', langsCount: 6,
      hideTitle: false, linkToProfile: true,
    },
    trophies: { theme: 'tokyonight', column: 7, row: 1, noFrame: true, noBg: true, marginW: 15, hide: [], align: 'center' },
    projects: { style: 'list', cardTheme: 'tokyonight', items: [] },
    badges: { items: [] },
    donations: { items: [], badgeStyle: 'for-the-badge' },
    fun: {
      quote: { enabled: false, theme: 'tokyonight', layout: 'horizontal' },
      joke: { enabled: false, theme: 'tokyonight' },
      devQuote: { enabled: false, text: '' },
      meme: { enabled: false, url: '', caption: '' },
      codingGif: { enabled: false, url: '', width: 400 },
      listening: { enabled: false, url: '', link: '' },
      greeting: { enabled: false, text: 'Thanks for stopping by — have a great day! 👋' },
    },
    visitor: { provider: 'self', label: 'Profile views', color: '7C3AED', labelColor: '30363D', style: 'flat', icon: true, align: 'center' },
    custom: [],
    footer: { text: 'Thanks for visiting my profile! ✨' },
    // Empty = use the default (the admin's server-wide default, else the built-in one).
    providers: Object.fromEntries(Object.keys(DEFAULT_PROVIDERS).map(k => [k, ''])),
  };
}

/** Section id helpers */
export const isCustomSection = id => typeof id === 'string' && id.startsWith('custom:');
export const customUid = id => id.slice(7);

export function newCustomSection(heading = 'New Section') {
  return { uid: uid(), heading, content: '', image: '', imageWidth: '', links: [] };
}

/**
 * Deep-merges a loaded/imported object onto the defaults, keeping only known
 * keys and correct value types. Protects the app from stale or hostile JSON.
 */
export function sanitizeState(input) {
  const base = defaultState();
  if (!input || typeof input !== 'object') return base;
  const merged = mergeKnown(base, input);
  // Arrays of records: validate shapes individually
  merged.custom = sanitizeCustom(input.custom);
  merged.sections = sanitizeSections(Array.isArray(input.sections) ? input.sections : base.sections, merged.custom);
  merged.tech.items = arr(input.tech?.items).filter(i => i && typeof i.id === 'string' && typeof i.name === 'string')
    .slice(0, 300).map(i => ({ id: str(i.id, 60), name: str(i.name, 60), logo: i.logo ? str(i.logo, 60) : null, color: str(i.color, 9), category: str(i.category || '', 40) }));
  merged.social.links = arr(input.social?.links).filter(l => l && typeof l.platform === 'string').slice(0, 40)
    .map(l => ({ uid: str(l.uid || uid(), 12), platform: str(l.platform, 30), value: str(l.value || '', 300), label: str(l.label || '', 60) }));
  merged.projects.items = arr(input.projects?.items).filter(p => p && typeof p.name === 'string').slice(0, 30)
    .map(p => ({ uid: str(p.uid || uid(), 12), name: str(p.name, 100), owner: str(p.owner || '', 39), url: str(p.url || '', 300), description: str(p.description || '', 400), language: str(p.language || '', 40), stars: num(p.stars), forks: num(p.forks) }));
  merged.badges.items = arr(input.badges?.items).filter(b => b && typeof b === 'object').slice(0, 40)
    .map(b => ({ uid: str(b.uid || uid(), 12), label: str(b.label || '', 60), message: str(b.message || '', 60), color: str(b.color || '', 9), labelColor: str(b.labelColor || '', 9), style: str(b.style || 'flat', 20), logo: str(b.logo || '', 60), logoColor: str(b.logoColor || '', 9), link: str(b.link || '', 300), customUrl: str(b.customUrl || '', 600) }));
  merged.donations.items = arr(input.donations?.items).filter(d => d && typeof d.platform === 'string').slice(0, 20)
    .map(d => ({ uid: str(d.uid || uid(), 12), platform: str(d.platform, 30), value: str(d.value || '', 300), text: str(d.text || '', 60) }));
  merged.profile.typingLines = arr(input.profile?.typingLines).filter(s => typeof s === 'string').slice(0, 8).map(s => str(s, 80));
  merged.trophies.hide = arr(input.trophies?.hide).filter(s => typeof s === 'string').slice(0, 30);
  // Migration: older saves stored the built-in URLs explicitly; treat those as "use default".
  for (const [k, v] of Object.entries(DEFAULT_PROVIDERS)) {
    if (v && merged.providers[k] === v) merged.providers[k] = '';
  }
  merged.schema = SCHEMA_VERSION;
  return merged;
}

function sanitizeCustom(list) {
  return arr(list).filter(c => c && typeof c === 'object').slice(0, 20).map(c => ({
    uid: str(c.uid || uid(), 12).replace(/[^a-z0-9]/gi, '') || uid(),
    heading: str(c.heading || '', 120),
    content: str(c.content || '', 20000),
    image: str(c.image || '', 600),
    imageWidth: str(String(c.imageWidth || ''), 6),
    links: arr(c.links).filter(l => l && typeof l === 'object').slice(0, 20).map(l => ({ label: str(l.label || '', 80), url: str(l.url || '', 300) })),
  }));
}

function sanitizeSections(list, custom) {
  const known = new Set(Object.keys(SECTION_META));
  const customIds = new Set(custom.map(c => 'custom:' + c.uid));
  const out = [];
  const seen = new Set();
  for (const s of arr(list)) {
    if (!s || typeof s.id !== 'string' || seen.has(s.id)) continue;
    if (!known.has(s.id) && !customIds.has(s.id)) continue;
    seen.add(s.id);
    out.push({ id: s.id, enabled: !!s.enabled });
  }
  // Append anything missing so every section stays reachable.
  for (const id of known) if (!seen.has(id)) out.push({ id, enabled: false });
  for (const id of customIds) if (!seen.has(id)) out.push({ id, enabled: true });
  return out;
}

function mergeKnown(base, input) {
  if (Array.isArray(base)) return Array.isArray(input) ? input : base;
  const out = {};
  for (const [k, v] of Object.entries(base)) {
    const iv = input?.[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = mergeKnown(v, iv && typeof iv === 'object' ? iv : {});
    else if (Array.isArray(v)) out[k] = Array.isArray(iv) ? iv : v;
    else if (typeof v === typeof iv) out[k] = typeof iv === 'string' ? iv.slice(0, 20000) : iv;
    else out[k] = v;
  }
  return out;
}

const arr = v => (Array.isArray(v) ? v : []);
const str = (v, max) => String(v ?? '').slice(0, max);
const num = v => (Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0);
