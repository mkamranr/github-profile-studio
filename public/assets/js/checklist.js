/**
 * Profile checklist: friendly, actionable hints about the current README.
 * Pure function (no DOM) so it runs in Node tests too.
 *
 * runChecklist(state, { platforms, warnings, markdown }) -> {
 *   items: [{ id, ok, level: 'required'|'recommended'|'tip', title, hint, panel }],
 *   score: { done, total }   // over required + recommended items
 * }
 */
import { validGithubUsername, safeUrl } from './markdown/markdown-utils.js';
import { resolvePlatformUrl } from './markdown/social-builder.js';

const enabled = (state, id) => (state.sections || []).some(s => s.id === id && s.enabled);
const filled = v => typeof v === 'string' && v.trim() !== '';

/** Images in Markdown/HTML that have no (or empty) alt text. */
export function imagesWithoutAlt(markdown) {
  const found = [];
  const md = String(markdown || '');
  for (const m of md.matchAll(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g)) {
    if (!m[1].trim()) found.push(m[2]);
  }
  for (const m of md.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const alt = tag.match(/\balt\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const value = alt ? (alt[2] ?? alt[3] ?? alt[4] ?? '') : null;
    if (value === null || !value.trim()) {
      const src = (tag.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || 'image';
      found.push(src);
    }
  }
  return found;
}

export function runChecklist(state, { platforms = {}, warnings = [], markdown = '' } = {}) {
  const items = [];
  const add = (id, ok, level, title, hint, panel) => items.push({ id, ok: !!ok, level, title, hint, panel });
  const p = state.profile || {};
  const username = validGithubUsername(state.github?.username || '');

  const needsUsername = ['github_stats', 'trophies', 'visitor_counter'].some(id => enabled(state, id))
    || (enabled(state, 'projects') && state.projects?.style === 'cards');
  add('username', username, needsUsername ? 'required' : 'recommended',
    'Set your GitHub username',
    needsUsername ? 'Statistics, trophies and the visitor counter are left out of the README until a username is set.' : 'Lets you fetch your profile and add live stats later.',
    'profile');

  if (enabled(state, 'header')) {
    add('name', filled(p.name) || username, 'required', 'Add your name', 'Your name is the first thing visitors read.', 'profile');
    add('tagline', filled(p.tagline), 'recommended', 'Add a tagline', 'One line on what you do, e.g. "Backend Developer | Python & Go".', 'profile');
    if (p.headerStyle === 'typing') {
      add('typing', filled(p.tagline) || (p.typingLines || []).some(filled), 'required', 'Give the typing animation some text', 'Add a tagline or extra lines, otherwise the animation is empty.', 'profile');
    }
    if (p.showAvatar) {
      add('avatar', safeUrl(p.avatar, { httpsOnly: true }), 'required', 'Avatar needs an image URL', 'Fetch your GitHub profile or paste an https:// image link.', 'profile');
    }
    if (p.headerStyle === 'banner' && filled(p.banner)) {
      add('banner', safeUrl(p.banner, { httpsOnly: true }), 'required', 'Fix the banner image link', 'Custom banners must be https:// image URLs.', 'profile');
    }
  }

  if (enabled(state, 'about')) {
    const prompts = Object.values(state.about?.prompts || {}).filter(filled).length;
    add('about', filled(state.about?.text) || prompts >= 2, 'recommended', 'Tell people about yourself', 'Write a short paragraph or fill in at least two quick facts in About Me.', 'about');
  } else {
    add('about-section', false, 'tip', 'Consider adding an About section', 'A few lines about you make the profile feel personal.', 'layout');
  }

  const socialPlatforms = platforms.social || {};
  const links = state.social?.links || [];
  const validLinks = links.filter(l => resolvePlatformUrl(socialPlatforms[l.platform], l.value));
  if (enabled(state, 'social')) {
    add('social', validLinks.length > 0, 'recommended', 'Add a way to contact you', 'Link at least one profile — LinkedIn, X, a website or email.', 'social');
    if (links.length > validLinks.length && Object.keys(socialPlatforms).length) {
      add('social-invalid', false, 'required', `Fix ${links.length - validLinks.length} invalid social link${links.length - validLinks.length === 1 ? '' : 's'}`, 'Invalid links are skipped in the README.', 'social');
    }
  }

  if (enabled(state, 'tech_stack')) {
    const n = (state.tech?.items || []).length;
    add('tech', n >= 3, 'recommended', 'Show your tech stack', 'Pick at least three technologies you work with.', 'tech');
    if (n > 40) add('tech-many', false, 'tip', 'Trim your tech stack', `${n} technologies is a lot — around 10–25 is easier to scan.`, 'tech');
  }

  for (const c of state.custom || []) {
    const sec = (state.sections || []).find(s => s.id === 'custom:' + c.uid);
    if (!sec?.enabled) continue;
    if (!filled(c.content) && !filled(c.image) && !(c.links || []).some(l => filled(l.url))) {
      add('custom-empty-' + c.uid, false, 'required', `"${c.heading || 'Untitled section'}" is empty`, 'Add some content or switch the section off.', 'custom');
    }
    if (!filled(c.heading)) add('custom-heading-' + c.uid, false, 'recommended', 'A custom section has no heading', 'Headings help visitors (and screen readers) navigate.', 'custom');
  }

  const noAlt = imagesWithoutAlt((state.custom || []).map(c => c.content).join('\n') + '\n' + (state.about?.text || '') + '\n' + (p.intro || ''));
  if (noAlt.length) {
    add('alt-text', false, 'recommended', `Add alt text to ${noAlt.length} image${noAlt.length === 1 ? '' : 's'}`, 'Describe images for screen-reader users, e.g. ![Screenshot of my app](…).', 'custom');
  }

  const md = String(markdown || '');
  const images = (md.match(/<img\b/gi) || []).length + (md.match(/!\[/g) || []).length;
  if (images > 45) add('images-many', false, 'tip', 'Lots of images', `${images} images can make your profile slow to load — consider icons or fewer badges.`, 'layout');
  if (md.length > 20000) add('long', false, 'tip', 'Your README is long', 'Most visitors skim. Consider trimming or moving details to custom sections.', 'layout');
  if (md && (state.sections || []).filter(s => s.enabled).length < 2) {
    add('sections', false, 'recommended', 'Add more sections', 'A header alone looks empty — try About Me, Tech Stack or Social Links.', 'layout');
  }

  // Engine warnings not already covered above (e.g. future components).
  for (const w of warnings) {
    if (/username/i.test(w)) continue;
    add('warn-' + items.length, false, 'recommended', w, '', 'layout');
  }

  const scored = items.filter(i => i.level !== 'tip');
  return { items, score: { done: scored.filter(i => i.ok).length, total: scored.length } };
}
