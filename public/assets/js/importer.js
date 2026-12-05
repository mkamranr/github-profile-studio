/**
 * README importer: turns an existing GitHub profile README (Markdown + the
 * HTML GitHub allows) into editor state. Pure string processing, no DOM, so
 * it is unit-tested in Node.
 *
 *   const result = parseReadme(markdown, { catalog: [...items], platforms: { social, donation } });
 *   const next = applyImport(currentState, result, { mode: 'replace' | 'merge', include: {...} });
 *
 * Anything it does not recognise is kept as a custom Markdown section, so no
 * content is lost.
 */
import { uid, validGithubUsername } from './markdown/markdown-utils.js';
import { defaultState, DEFAULT_HEADINGS } from './state-defaults.js';
import { techRecord } from './template-engine.js';

export const MAX_IMPORT_BYTES = 200 * 1024;

/* ------------------------------------------------------------------ */
/* Technology name resolution                                          */
/* ------------------------------------------------------------------ */

// Short names used by skillicons.dev, devicon and common badge labels → catalog ids.
const TECH_ALIASES = {
  js: 'javascript', javascript: 'javascript', ts: 'typescript', py: 'python', html: 'html5', html5: 'html5', css3: 'css', css: 'css',
  nodejs: 'nodedotjs', node: 'nodedotjs', nodedotjs: 'nodedotjs', vue: 'vuedotjs', vuejs: 'vuedotjs', nextjs: 'nextdotjs', next: 'nextdotjs',
  nuxtjs: 'nuxt', reactjs: 'react', reactnative: 'reactnative', angularjs: 'angular', tailwind: 'tailwindcss', postgres: 'postgresql',
  mongo: 'mongodb', gcp: 'googlecloud', googlecloudplatform: 'googlecloud', amazonwebservices: 'aws', awslambda: 'awslambda',
  cpp: 'cplusplus', 'c++': 'cplusplus', cs: 'csharp', 'c#': 'csharp', golang: 'go', bash: 'gnubash', shell: 'gnubash', sh: 'gnubash',
  k8s: 'kubernetes', sklearn: 'scikitlearn', scikit: 'scikitlearn', rails: 'rubyonrails', unreal: 'unrealengine', godot: 'godotengine',
  vscode: 'vscode', visualstudiocode: 'vscode', idea: 'intellijidea', intellij: 'intellijidea', md: 'markdown', ps: 'photoshop',
  ai: 'illustrator', pr: 'premierepro', ae: 'aftereffects', dotnet: 'dotnet', netcore: 'dotnet', aspnet: 'dotnet', express: 'express',
  expressjs: 'express', nestjs: 'nestjs', threejs: 'threedotjs', d3js: 'd3', chartjs: 'chartdotjs', socketio: 'socketdotio',
  sqlite3: 'sqlite', mssql: 'mssql', sqlserver: 'mssql', microsoftsqlserver: 'mssql', jupyternotebook: 'jupyter', ipynb: 'jupyter',
  tf: 'tensorflow', torch: 'pytorch', hf: 'huggingface', gh: 'github', githubactions: 'githubactions', gitlabci: 'gitlab',
  elasticsearch: 'elasticsearch', elastic: 'elasticsearch', alpinejs: 'alpinedotjs', emberjs: 'emberdotjs', windows: 'windows',
  apple: 'macos', mac: 'macos', macos: 'macos', ubuntu: 'ubuntu', arch: 'archlinux', archlinux: 'archlinux', nvim: 'neovim',
  materialui: 'mui', mui: 'mui', styledcomponents: 'styledcomponents', reactrouter: 'reactrouter', redux: 'redux', heroku: 'heroku',
  azure: 'azure', azuredevops: 'azuredevops', java: 'java', openjdk: 'java', matlab: 'matlab', r: 'r', c: 'c', go: 'go',
};

export function techResolver(catalog) {
  const byKey = new Map();
  const norm = s => String(s || '').toLowerCase().replace(/\.js$/, 'js').replace(/[^a-z0-9#+]/g, '');
  for (const i of catalog) {
    byKey.set(norm(i.id), i);
    byKey.set(norm(i.name), i);
    if (i.logo) byKey.set(norm(i.logo), i);
  }
  const byId = new Map(catalog.map(i => [i.id, i]));
  return name => {
    const k = norm(name);
    if (!k) return null;
    const alias = TECH_ALIASES[k] || TECH_ALIASES[String(name || '').toLowerCase().trim()];
    if (alias && byId.get(alias)) return byId.get(alias);
    return byKey.get(k) || byKey.get(k.replace(/(original|plain|line|wordmark|icon|logo)+$/, '')) || null;
  };
}

/* ------------------------------------------------------------------ */
/* Platform matching by URL                                            */
/* ------------------------------------------------------------------ */

// Patterns are matched against "hostname/path" (lower-case, without "www.").
const DONATION_HOSTS = [
  ['githubsponsors', /^github\.com\/sponsors\//], ['buymeacoffee', /^(buymeacoffee\.com|buymeacoff\.ee)\//], ['kofi', /^ko-fi\.com\//],
  ['patreon', /^patreon\.com\//], ['opencollective', /^opencollective\.com\//], ['paypal', /^paypal\.(me|com)\//],
];
const SOCIAL_HOSTS = [
  ['linkedin', /^([a-z]{2}\.)?linkedin\.com\//], ['x', /^(twitter|x)\.com\//], ['facebook', /^(facebook|fb)\.com\//], ['instagram', /^instagram\.com\//],
  ['youtube', /^(youtube\.com|youtu\.be)\//], ['tiktok', /^tiktok\.com\//], ['discord', /^discord\.(gg|com)\//], ['reddit', /^(old\.)?reddit\.com\//],
  ['medium', /^([\w-]+\.)?medium\.com\//], ['devto', /^dev\.to\//], ['hashnode', /^([\w-]+\.)?hashnode\.(com|dev)\//], ['stackoverflow', /^stackoverflow\.com\//],
  ['twitch', /^twitch\.tv\//], ['bluesky', /^bsky\.app\//], ['kaggle', /^kaggle\.com\//], ['leetcode', /^leetcode\.(com|cn)\//],
  ['dribbble', /^dribbble\.com\//], ['behance', /^behance\.net\//], ['substack', /^[\w-]+\.substack\.com\//], ['telegram', /^(t\.me|telegram\.(me|org))\//],
  ['whatsapp', /^(wa\.me|api\.whatsapp\.com|whatsapp\.com)\//], ['mastodon', /^(mastodon\.[\w.]+|[\w.-]+)\/@[\w]+\/?$/], ['github', /^github\.com\/[\w-]+\/?$/],
];

export function platformForUrl(url) {
  if (/^mailto:/i.test(url)) return { kind: 'social', id: 'email' };
  const u = parseUrl(String(url || '').trim());
  if (!u || !/^https?:$/.test(u.protocol)) return null;
  const key = u.hostname.toLowerCase().replace(/^www\./, '') + (u.pathname || '/');
  for (const [id, re] of DONATION_HOSTS) if (re.test(key)) return { kind: 'donation', id };
  for (const [id, re] of SOCIAL_HOSTS) if (re.test(key)) return { kind: 'social', id };
  return null;
}

/* ------------------------------------------------------------------ */
/* Low-level extraction                                                */
/* ------------------------------------------------------------------ */

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? decodeEntities(m[2] ?? m[3] ?? m[4] ?? '') : '';
};

function decodeEntities(s) {
  return String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ');
}

function parseUrl(u) {
  try { return new URL(u.startsWith('//') ? 'https:' + u : u); } catch { return null; }
}

const stripTags = s => decodeEntities(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const stripMd = s => String(s).replace(/\*\*|__|`/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim();

/**
 * Pulls images (with their wrapping links) and text links out of a block,
 * returning the leftover text with those pieces removed.
 */
function extract(block) {
  const images = [];
  const links = [];
  let rest = block;
  // <a href><img></a>  (whitespace and <picture>/<source> tolerated)
  rest = rest.replace(/<a\b[^>]*>\s*(?:<picture>[\s\S]*?)?(<img\b[^>]*>)\s*(?:<\/picture>)?\s*<\/a>/gi, (m, img) => {
    images.push({ src: attr(img, 'src'), alt: attr(img, 'alt'), href: attr(m.match(/<a\b[^>]*>/i)[0], 'href'), width: attr(img, 'width') });
    return ' ';
  });
  // [![alt](src)](href)
  rest = rest.replace(/\[!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (m, alt, src, href) => {
    images.push({ src, alt, href });
    return ' ';
  });
  // ![alt](src)
  rest = rest.replace(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (m, alt, src) => {
    images.push({ src, alt, href: '' });
    return ' ';
  });
  // <img>
  rest = rest.replace(/<img\b[^>]*>/gi, tag => {
    images.push({ src: attr(tag, 'src'), alt: attr(tag, 'alt'), href: '', width: attr(tag, 'width') });
    return ' ';
  });
  // text links: [text](href) and <a href>text</a>
  rest = rest.replace(/\[([^\]]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (m, text, href) => {
    links.push({ text: stripMd(text), href, raw: m });
    return m; // keep in text (may belong to a paragraph); classification decides later
  });
  rest.replace(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (m, href, text) => {
    links.push({ text: stripTags(text), href: decodeEntities(href), raw: m });
    return m;
  });
  return { images, links, rest };
}

/** Splits the README into sections at Markdown and HTML headings. */
function splitSections(md) {
  // Normalise multi-line HTML headings into one line.
  const text = md.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (m, lvl, inner) => `\n<h${lvl}>${inner.replace(/\s*\n\s*/g, ' ').trim()}</h${lvl}>\n`);
  const sections = [{ heading: '', level: 0, lines: [], htmlHeading: false }];
  let fence = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    let m = !fence && line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (m) { sections.push({ heading: m[2].trim(), level: m[1].length, lines: [], htmlHeading: false }); continue; }
    m = !fence && line.match(/^\s*<h([1-6])>(.*?)<\/h\1>\s*$/i);
    if (m) { sections.push({ heading: stripTags(m[2]), rawHeading: m[2], level: +m[1], lines: [], htmlHeading: true }); continue; }
    sections[sections.length - 1].lines.push(line);
  }
  return sections.map(s => ({ ...s, body: s.lines.join('\n') }));
}

/* ------------------------------------------------------------------ */
/* Classifiers                                                         */
/* ------------------------------------------------------------------ */

const qp = (u, k) => u.searchParams.get(k) ?? '';
const truthy = v => v === 'true' || v === '1';

/** Parses a static Shields.io badge path into label/message/color. */
export function parseShieldsBadge(u) {
  const m = u.pathname.match(/^\/badge\/(.+)$/);
  if (!m) return null;
  const raw = decodeURIComponent(m[1].replace(/\.(svg|png)$/, ''));
  // Split on single dashes; "--" is a literal dash, "__" a literal underscore, "_" a space.
  const parts = raw.replace(/--/g, '\u0000').split('-').map(p => p.replace(/\u0000/g, '-').replace(/__/g, '\u0001').replace(/_/g, ' ').replace(/\u0001/g, '_'));
  let label = '', message = '', color = '';
  if (parts.length >= 3) { color = parts.pop(); message = parts.pop(); label = parts.join('-'); }
  else if (parts.length === 2) { color = parts[1]; label = parts[0]; }
  else label = parts[0];
  return {
    label: label.trim(), message: message.trim(), color: color.replace(/^#/, ''),
    style: qp(u, 'style') || 'flat', logo: qp(u, 'logo'), logoColor: qp(u, 'logoColor'), labelColor: qp(u, 'labelColor'),
  };
}

function classifyImage(img, ctx) {
  const u = parseUrl(img.src);
  if (!u) return { type: 'image' };
  const host = u.hostname.toLowerCase();
  const path = u.pathname.replace(/\/+$/, '');
  const username = qp(u, 'username') || qp(u, 'user');

  if (host.includes('readme-typing-svg')) {
    const lines = (qp(u, 'lines') || '').split(';').map(s => s.replace(/\+/g, ' ').trim()).filter(Boolean);
    return { type: 'typing', lines, color: qp(u, 'color'), font: qp(u, 'font') };
  }
  if (host.includes('capsule-render')) return { type: 'banner', text: (qp(u, 'text') || '').replace(/\+/g, ' '), color: qp(u, 'color'), section: qp(u, 'section') };
  if (host.includes('streak')) return { type: 'streak', username, theme: qp(u, 'theme'), hideBorder: truthy(qp(u, 'hide_border')) };
  if (host.includes('activity-graph') || /\/graph$/.test(path) && username) return { type: 'activity', username, theme: qp(u, 'theme') };
  if (host.includes('profile-summary-cards') || path.includes('/api/cards/')) return { type: 'summary', username, theme: qp(u, 'theme') };
  if (host.includes('trophy')) {
    return { type: 'trophies', username, theme: qp(u, 'theme'), column: +qp(u, 'column') || 0, row: +qp(u, 'row') || 0, noFrame: truthy(qp(u, 'no-frame')), noBg: truthy(qp(u, 'no-bg')), marginW: +qp(u, 'margin-w') || 0, title: qp(u, 'title') };
  }
  if (/\/api\/top-langs$/.test(path)) return { type: 'langs', username, theme: qp(u, 'theme'), layout: qp(u, 'layout'), count: +qp(u, 'langs_count') || 0, hideBorder: truthy(qp(u, 'hide_border')) };
  if (/\/api\/pin$/.test(path)) return { type: 'pin', username, repo: qp(u, 'repo'), theme: qp(u, 'theme') };
  if (/\/api$/.test(path) && username && !host.includes('shields')) {
    return { type: 'stats', username, theme: qp(u, 'theme'), showIcons: truthy(qp(u, 'show_icons')), hideBorder: truthy(qp(u, 'hide_border')), allCommits: truthy(qp(u, 'include_all_commits')), countPrivate: truthy(qp(u, 'count_private')), hideTitle: truthy(qp(u, 'hide_title')) };
  }
  if (host.includes('komarev.com') || host.includes('visitor-badge') || host.includes('hits.seeyoufarm') || host.includes('profile-counter') || path.endsWith('visitor-counter.php') || /\/api\/views\//.test(path)) {
    return { type: 'visitor', username: username || (path.match(/\/api\/views\/([\w-]+)/) || [])[1] || '', label: qp(u, 'label'), color: qp(u, 'color'), style: qp(u, 'style'), self: path.endsWith('visitor-counter.php') || path.includes('/api/views/') };
  }
  if (host.includes('quotes-github-readme')) return { type: 'quote', theme: qp(u, 'theme'), layout: qp(u, 'type') };
  if (host.includes('readme-jokes')) return { type: 'joke', theme: qp(u, 'theme') };
  if (host === 'skillicons.dev' || host.endsWith('.skillicons.dev')) {
    return { type: 'techList', names: (qp(u, 'i') || qp(u, 'icons')).split(',').map(s => s.trim()).filter(Boolean) };
  }
  const devicon = img.src.match(/devicon[^"']*?\/icons\/([a-z0-9.+-]+)\//i);
  if (devicon) return { type: 'techIcon', name: devicon[1] };
  if (host === 'cdn.simpleicons.org') return { type: 'techIcon', name: path.split('/')[1] || '' };
  if (host.includes('shields.io')) {
    const badge = parseShieldsBadge(u);
    return badge ? { type: 'shield', badge } : { type: 'shieldDynamic' };
  }
  if (host.includes('avatars.githubusercontent.com') || /avatar|profile\s*(pic|photo|image)/i.test(img.alt || '')) return { type: 'avatar' };
  if (ctx?.allowTechIconsByAlt && img.alt && ctx.resolveTech(img.alt)) return { type: 'techIcon', name: img.alt };
  return { type: 'image' };
}

/* ------------------------------------------------------------------ */
/* About-me bullets                                                    */
/* ------------------------------------------------------------------ */

const PROMPT_PATTERNS = [
  ['working_on', /🔭|currently working on|working on/i, /^.*?working on\s*:?\s*/i],
  ['learning', /🌱|currently learning|learning/i, /^.*?learning\s*:?\s*/i],
  ['collaborate', /👯|collaborat/i, /^.*?collaborate on\s*:?\s*/i],
  ['help_with', /🤔|🤝|help with/i, /^.*?help with\s*:?\s*/i],
  ['ask_me', /💬|ask me about/i, /^.*?ask me about\s*:?\s*/i],
  ['reach_me', /📫|reach me/i, /^.*?reach me\s*(at|on|via)?\s*:?\s*/i],
  ['pronouns', /😄|pronouns/i, /^.*?pronouns\s*:?\s*/i],
  ['fun_fact', /⚡|fun fact/i, /^.*?fun facts?\s*:?\s*/i],
];

function parseAboutLines(text) {
  const prompts = {};
  const keep = [];
  for (const line of text.split('\n')) {
    const bullet = line.match(/^\s*[-*+]\s+(.*)$/) || line.match(/^\s*<li>(.*?)<\/li>\s*$/i);
    if (bullet) {
      const content = stripTags(bullet[1]);
      const hit = PROMPT_PATTERNS.find(([key, test]) => !prompts[key] && test.test(content));
      if (hit) {
        // Keep Markdown links in the value; drop bold/code markers.
        const value = content.replace(hit[2], '').replace(/\*\*|__|`/g, '').replace(/^[\s:–—-]+/, '').replace(/[.!]\s*$/, '').trim();
        if (value) { prompts[hit[0]] = value.slice(0, 160); continue; }
      }
    }
    keep.push(line);
  }
  return { prompts, text: cleanText(keep.join('\n')) };
}

/** Removes leftover layout HTML (alignment wrappers, <br>, &nbsp;) and collapses blank lines. */
function cleanText(s) {
  return String(s)
    .replace(/<\/?(p|div|center|span|br|hr|picture|source)\b[^>]*>/gi, '\n')
    .replace(/&nbsp;/g, ' ')
    .replace(/^\s*(---|\*\*\*|___)\s*$/gm, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const meaningful = s => stripTags(stripMd(s)).replace(/[\s|·•,]+/g, '').length > 0;

/* ------------------------------------------------------------------ */
/* Main parser                                                         */
/* ------------------------------------------------------------------ */

export function parseReadme(markdown, { catalog = [], platforms = {} } = {}) {
  let md = String(markdown || '').replace(/\r\n?/g, '\n');
  if (md.length > MAX_IMPORT_BYTES) md = md.slice(0, MAX_IMPORT_BYTES);
  md = md.replace(/<!--[\s\S]*?-->/g, '');
  const resolveTech = techResolver(catalog);
  const ctx = { resolveTech, allowTechIconsByAlt: false };

  const r = {
    username: '', profile: {}, about: { text: '', prompts: {} }, tech: [], techStyle: '', techBadgeStyle: '',
    social: [], socialStyle: '', socialBadgeStyle: '', donations: [], badges: [], projects: [], projectsStyle: '',
    stats: null, trophies: null, visitor: null, fun: {}, custom: [], headings: {}, order: [], footer: '',
    align: /align\s*=\s*["']?center/i.test(md) ? 'center' : 'left', dividers: /^\s*---\s*$/m.test(md),
  };
  const seenTech = new Set();
  const seenSocial = new Set();
  const pushOrder = id => { if (!r.order.includes(id)) r.order.push(id); };
  const addTech = (item, style) => {
    if (!item || seenTech.has(item.id)) return;
    seenTech.add(item.id);
    r.tech.push(techRecord(item));
    if (style && !r.techStyle) r.techStyle = style;
  };
  const addSocial = (platform, url, label, style) => {
    if (seenSocial.has(platform + url)) return;
    seenSocial.add(platform + url);
    const value = platform === 'email' ? url.replace(/^mailto:/i, '') : url;
    r.social.push({ uid: uid(), platform, value, label: '' });
    if (style && !r.socialStyle) r.socialStyle = style;
    if (label) r._socialLabels = true;
  };
  const usernameFrom = u => { if (u && validGithubUsername(u) && !r.username) r.username = u; };

  const sections = splitSections(md);

  /* ---- Header zone: text before the first real section, the title heading and a tagline sub-heading ---- */
  const GREETING = /\b(hi|hello|hey|welcome|greetings|namaste|salam|hola|i['’]m|i am)\b|👋/i;
  const SECTION_WORDS = /about|connect|contact|social|find me|language|tool|tech|stack|skill|stat|activit|contribution|project|work|trophies|support|donat|sponsor|blog|post|experience|education|certific|interest|fun|quote|meme|joke|visitor|view/i;
  let headerEnd = 0; // index of last section that belongs to the header zone
  let title = '';
  if (sections[1] && (sections[1].level === 1 || GREETING.test(sections[1].heading)) && !SECTION_WORDS.test(sections[1].heading.replace(GREETING, ''))) {
    title = sections[1].heading;
    headerEnd = 1;
    const sub = sections[2];
    // A sub-heading is a section title (not a tagline) if it ends with ":" or IS a typical section name.
    const SECTION_TITLE = /^(about( me)?|who am i|connect( with me)?|contact( me)?|socials?|find me( on)?|languages?( (and|&) tools)?|tools( (and|&) technologies)?|tech( stack)?|technologies|skills|my skills|(github )?stat(s|istics)|projects|featured projects|my projects|trophies|support( me)?|sponsors?|blog( posts)?|latest (blog )?posts|experience|education|certifications?|interests|fun( facts)?|quotes?)$/;
    const labelLike = h => /:\s*$/.test(h) || SECTION_TITLE.test(h.toLowerCase().replace(/[^\p{L}\p{N}&\s]/gu, '').replace(/\s+/g, ' ').trim());
    if (sub && sub.level > sections[1].level - (sections[1].level === 1 ? 0 : 1) && !labelLike(sub.heading) && sub.heading.length <= 140) {
      r.profile.tagline = sub.heading;
      headerEnd = 2;
    }
  }
  if (title) parseTitle(title, r);
  processBlock(sections.slice(0, headerEnd + 1).map(x => x.body).join('\n'), '', true);
  const pushOrderLater = [];
  for (let i = headerEnd + 1; i < sections.length; i++) {
    processBlock(sections[i].body, sections[i].heading.replace(/\s+/g, ' ').replace(/[:：]\s*$/, '').trim(), false, i === sections.length - 1);
  }
  pushOrderLater.forEach(pushOrder);
  return r;

  /* ---- Block processing ---- */
  function processBlock(body, heading, isHeader, isLast = false) {
    // A short closing line after the final divider is the footer.
    if (isLast) {
      const parts = body.split(/^\s*(?:---|\*\*\*|___)\s*$/m);
      const tail = parts.length > 1 ? parts[parts.length - 1] : '';
      const tailText = stripTags(stripMd(tail.replace(/!\[[^\]]*\]\([^)]*\)|<img[^>]*>/g, '')));
      if (tail && tailText && tailText.length < 200 && !/<img|!\[/i.test(tail) && !/^\s*[-*]\s/m.test(tail)) {
        r.footer = tailText.slice(0, 160);
        body = parts.slice(0, -1).join('\n---\n');
        pushOrderLater.push('footer');
      }
    }
    const { images, links, rest } = extract(body);
    const found = [];
    const mark = f => { if (!found.includes(f)) found.push(f); };
    const addPlatformLink = (plat, link, label, style) => {
      if (plat.kind === 'donation') {
        if (!r.donations.some(d => d.value === link)) r.donations.push({ uid: uid(), platform: plat.id, value: link, text: '' });
        mark('donations');
      } else { addSocial(plat.id, link, '', style); mark('social'); }
    };
    let restText = rest;

    for (const img of images) {
      const c = classifyImage(img, ctx);
      const link = img.href || '';
      const plat = link ? platformForUrl(link) : null;
      switch (c.type) {
        case 'typing':
          r.profile.headerStyle = 'typing';
          r.profile.typingLines = c.lines.slice(0, 8);
          if (c.color) r.profile.typingColor = c.color.replace('#', '').slice(0, 6);
          if (c.font) r.profile.typingFont = c.font.replace(/\+/g, ' ');
          if (!r.profile.tagline && c.lines.length) { r.profile.tagline = c.lines[0]; r.profile.typingLines = c.lines.slice(1, 9); }
          break;
        case 'banner':
          if (c.section !== 'footer') { r.profile.headerStyle = 'banner'; if (c.text && !r.profile.name) r.profile.name = c.text; }
          break;
        case 'avatar':
          if (isHeader) { r.profile.showAvatar = true; r.profile.avatar = img.src; }
          else restText += `\n![${img.alt || ''}](${img.src})`;
          break;
        case 'stats': case 'langs': case 'streak': case 'activity': case 'summary': {
          usernameFrom(c.username);
          r.stats = r.stats || { showStats: false, showLangs: false, showStreak: false, showActivity: false, showSummary: false, layout: 'stacked' };
          r.stats[{ stats: 'showStats', langs: 'showLangs', streak: 'showStreak', activity: 'showActivity', summary: 'showSummary' }[c.type]] = true;
          if ((c.type === 'stats' || !r.stats.theme) && c.theme) r.stats.theme = c.theme;
          if (c.hideBorder) r.stats.hideBorder = true;
          if (c.type === 'stats') Object.assign(r.stats, { showIcons: c.showIcons, includeAllCommits: c.allCommits, countPrivate: c.countPrivate, hideTitle: c.hideTitle });
          if (c.type === 'langs') { if (c.layout) r.stats.langsLayout = c.layout; if (c.count) r.stats.langsCount = c.count; }
          mark('github_stats');
          break;
        }
        case 'trophies':
          usernameFrom(c.username);
          r.trophies = { theme: c.theme || 'flat', column: c.column || 7, row: c.row || 1, noFrame: c.noFrame, noBg: c.noBg, marginW: c.marginW || 15 };
          mark('trophies');
          break;
        case 'visitor':
          usernameFrom(c.username);
          r.visitor = { provider: c.self ? 'self' : 'komarev', label: c.label || 'Profile views', color: (c.color || '').replace('#', ''), style: c.style || 'flat' };
          mark('visitor_counter');
          break;
        case 'pin':
          usernameFrom(c.username);
          if (c.repo && !r.projects.some(p => p.name === c.repo)) r.projects.push({ uid: uid(), name: c.repo, owner: c.username, url: link || '', description: '', language: '', stars: 0, forks: 0 });
          r.projectsStyle = 'cards';
          mark('projects');
          break;
        case 'quote': r.fun.quote = { enabled: true, theme: c.theme || 'dark', layout: c.layout === 'vertical' ? 'vertical' : 'horizontal' }; mark('fun'); break;
        case 'joke': r.fun.joke = { enabled: true, theme: c.theme || 'default' }; mark('fun'); break;
        case 'techList':
          c.names.forEach(n => addTech(resolveTech(n), 'icons'));
          mark('tech_stack');
          break;
        case 'techIcon': {
          if (plat) { addPlatformLink(plat, link, img.alt, 'icons'); break; }
          const t = resolveTech(c.name) || resolveTech(img.alt);
          if (t) { addTech(t, 'icons'); mark('tech_stack'); } else restText += `\n<img src="${img.src}" alt="${img.alt || ''}" />`;
          break;
        }
        case 'shield': {
          const b = c.badge;
          if (plat && plat.kind === 'donation') {
            r.donations.push({ uid: uid(), platform: plat.id, value: link, text: b.message || b.label });
            if (!r.donationsBadgeStyle) r.donationsBadgeStyle = b.style;
            mark('donations');
            break;
          }
          if (plat) { addSocial(plat.id, link, b.label, 'badges'); if (!r.socialBadgeStyle) r.socialBadgeStyle = b.style; mark('social'); break; }
          const t = !b.message ? (resolveTech(b.label) || resolveTech(b.logo)) : null;
          if (t) { addTech(t, 'badges'); if (!r.techBadgeStyle) r.techBadgeStyle = b.style; mark('tech_stack'); break; }
          r.badges.push({ uid: uid(), label: b.label, message: b.message, color: b.color, labelColor: b.labelColor, style: b.style, logo: b.logo, logoColor: b.logoColor, link, customUrl: '' });
          mark('badges');
          break;
        }
        case 'shieldDynamic':
          r.badges.push({ uid: uid(), label: img.alt || 'Badge', message: '', color: '', labelColor: '', style: 'flat', logo: '', logoColor: '', link, customUrl: img.src });
          mark('badges');
          break;
        default: {
          if (plat) { addPlatformLink(plat, link, img.alt, 'icons'); break; }
          if (isHeader && /\.gif(\?|$)/i.test(img.src) && !r.fun.codingGif) {
            r.fun.codingGif = { enabled: true, url: img.src, width: Math.min(800, +img.width || 400) };
            mark('fun');
            break;
          }
          restText += '\n' + (img.href ? `[![${img.alt || ''}](${img.src})](${img.href})` : `![${img.alt || ''}](${img.src})`);
        }
      }
    }

    // Text links to social/donation platforms
    const platformLinks = links.filter(l => platformForUrl(l.href));
    const stripped = restText.replace(/\[[^\]]*\]\([^)]*\)|<a\b[^>]*>[\s\S]*?<\/a>/gi, '').replace(/[|·•\-–—,]/g, '');
    if (platformLinks.length && (!meaningful(stripped) || /connect|contact|find me|social|reach|elsewhere/i.test(heading))) {
      for (const l of platformLinks) {
        const p = platformForUrl(l.href);
        if (p.kind === 'donation') r.donations.push({ uid: uid(), platform: p.id, value: l.href, text: l.text });
        else addSocial(p.id, l.href, l.text, 'text');
        restText = restText.replace(l.raw, ' ');
      }
      mark(platformLinks.some(l => platformForUrl(l.href).kind === 'social') ? 'social' : 'donations');
    }
    restText = cleanText(restText);

    if (isHeader) {
      for (const l of links) { const p = platformForUrl(l.href); if (p && p.kind === 'social') addSocial(p.id, l.href, '', ''); }
      const { prompts, text } = parseAboutLines(restText);
      Object.assign(r.about.prompts, prompts);
      const paras = text.split(/\n\s*\n/).map(x => x.trim()).filter(meaningful);
      if (paras.length && !r.profile.intro && !/^\s*[-*+]\s/.test(paras[0]) && paras[0].length <= 600) r.profile.intro = stripTags(paras.shift());
      if (paras.length) r.about.text = paras.join('\n\n');
      pushOrder('header');
      if (Object.keys(prompts).length || r.about.text) pushOrder('about');
      found.forEach(pushOrder);
      return;
    }

    const looks = {
      about: /about|who\s*am\s*i|^me$|intro|whoami|myself/i.test(heading),
      projects: /project|portfolio|repos|built|showcase|work\b/i.test(heading),
      tech_stack: /tech|stack|skill|tool|language|technolog|framework/i.test(heading),
      github_stats: /stat|activit|contribution|metric|insight|analytics/i.test(heading),
      social: /connect|contact|social|find me|reach|elsewhere|follow/i.test(heading),
      trophies: /troph|achievement/i.test(heading),
      donations: /support|donat|sponsor|coffee/i.test(heading),
    };

    // Markdown project list
    if (looks.projects && !found.includes('projects')) {
      const items = [];
      for (const line of restText.split('\n')) {
        const m = line.match(/^\s*[-*+]\s+(?:\*\*)?\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)(?:\*\*)?\s*[-—–:|]*\s*(.*)$/);
        if (m) {
          const gh = m[2].match(/github\.com\/([\w-]+)\/([\w.-]+)/i);
          items.push({ uid: uid(), name: stripMd(m[1]).slice(0, 100), owner: gh ? gh[1] : '', url: m[2], description: stripMd(stripTags(m[3])).slice(0, 400), language: '', stars: 0, forks: 0 });
        }
      }
      if (items.length) {
        r.projects.push(...items.filter(i => !r.projects.some(p => p.name === i.name)));
        r.projectsStyle = r.projectsStyle || 'list';
        mark('projects');
        restText = cleanText(restText.split('\n').filter(l => !/^\s*[-*+]\s+(?:\*\*)?\[[^\]]+\]\(https?:/.test(l)).join('\n'));
      }
    }

    // Plain-text tech list ("Python · Go · Docker")
    if (looks.tech_stack && !found.includes('tech_stack') && restText) {
      const tokens = stripTags(stripMd(restText)).split(/[,·•|/\n]+|\s{2,}/).map(x => x.replace(/^[-*+]\s*/, '').trim()).filter(Boolean);
      const matched = tokens.map(resolveTech).filter(Boolean);
      if (matched.length >= 2 && matched.length >= tokens.length * 0.6) {
        matched.forEach(t => addTech(t, 'names'));
        mark('tech_stack');
        restText = '';
      }
    }

    // About section (or about-style emoji bullets anywhere)
    if ((looks.about && !found.length) || (!found.length && /🔭|🌱|💬|📫|⚡/.test(restText))) {
      const { prompts, text } = parseAboutLines(restText);
      if (looks.about || Object.keys(prompts).length) {
        const before = r.social.length;
        for (const l of links) { const p = platformForUrl(l.href); if (p && p.kind === 'social') addSocial(p.id, l.href, '', ''); }
        if (r.social.length > before) pushOrderLater.push('social');
        Object.assign(r.about.prompts, prompts);
        if (text) r.about.text = [r.about.text, text].filter(Boolean).join('\n\n');
        if (!r.headings.about) r.headings.about = heading;
        pushOrder('about');
        return;
      }
    }

    // The heading goes to the component it describes; other components in the same block get none.
    if (found.length) {
      const owner = found.find(f => looks[f]) || found[0];
      for (const f of found) if (!(f in r.headings)) r.headings[f] = f === owner ? heading : '';
      found.forEach(pushOrder);
    }

    // Leftover content → custom section (or footer)
    if (meaningful(restText)) {
      if (isLast && !heading && restText.length < 200 && !/\n\s*[-*]/.test(restText)) {
        r.footer = stripTags(stripMd(restText)).slice(0, 160);
        pushOrder('footer');
        return;
      }
      const c = { uid: uid(), heading: heading || 'More', content: restText.slice(0, 20000), image: '', imageWidth: '', links: [] };
      r.custom.push(c);
      pushOrder('custom:' + c.uid);
    }
  }
}

function parseTitle(title, r) {
  const t = stripTags(title).replace(/\s+/g, ' ').trim();
  const m = t.match(/^(.*?\b(?:I['’]m|I am|this is|it['’]s)\b)\s+(.+?)[\s!.,]*$/i);
  if (m) {
    r.profile.greeting = m[1].trim();
    r.profile.name = m[2].replace(/[👋✨🚀]+/gu, '').replace(/[!.]+$/, '').trim().slice(0, 80);
  } else if (/^(hi|hello|hey|welcome|greetings|namaste|salam|hola)\b/i.test(t)) {
    r.profile.greeting = t.slice(0, 60);
  } else {
    r.profile.name = t.slice(0, 80);
    r.profile.greeting = '';
  }
}

/* ------------------------------------------------------------------ */
/* Summary + apply                                                     */
/* ------------------------------------------------------------------ */

export function summarize(r) {
  const s = [];
  const prof = ['name', 'tagline', 'intro'].filter(k => r.profile[k]).length + (r.profile.typingLines?.length ? 1 : 0);
  if (prof || r.username || r.profile.greeting) s.push({ key: 'profile', label: 'Header & profile', detail: [r.profile.name || r.profile.greeting, r.profile.tagline, r.username && '@' + r.username, r.profile.headerStyle && r.profile.headerStyle + ' header', r.profile.intro && 'intro'].filter(Boolean).join(' · ') });
  const prompts = Object.keys(r.about.prompts).length;
  if (r.about.text || prompts) s.push({ key: 'about', label: 'About me', detail: [r.about.text && 'text', prompts && `${prompts} quick fact${prompts === 1 ? '' : 's'}`].filter(Boolean).join(' + ') });
  if (r.tech.length) s.push({ key: 'tech', label: 'Tech stack', detail: `${r.tech.length}: ${r.tech.slice(0, 8).map(t => t.name).join(', ')}${r.tech.length > 8 ? '…' : ''}` });
  if (r.social.length) s.push({ key: 'social', label: 'Social links', detail: `${r.social.length}: ${[...new Set(r.social.map(l => l.platform))].join(', ')}` });
  if (r.stats) s.push({ key: 'stats', label: 'GitHub statistics', detail: Object.entries({ stats: r.stats.showStats, languages: r.stats.showLangs, streak: r.stats.showStreak, activity: r.stats.showActivity, summary: r.stats.showSummary }).filter(([, v]) => v).map(([k]) => k).join(', ') + (r.stats.theme ? ` · ${r.stats.theme}` : '') });
  if (r.trophies) s.push({ key: 'trophies', label: 'Trophies', detail: r.trophies.theme });
  if (r.projects.length) s.push({ key: 'projects', label: 'Projects', detail: `${r.projects.length}: ${r.projects.slice(0, 5).map(p => p.name).join(', ')}` });
  if (r.badges.length) s.push({ key: 'badges', label: 'Badges', detail: String(r.badges.length) });
  if (r.donations.length) s.push({ key: 'donations', label: 'Donation links', detail: [...new Set(r.donations.map(d => d.platform))].join(', ') });
  if (r.visitor) s.push({ key: 'visitor', label: 'Visitor counter', detail: r.visitor.provider === 'self' ? 'this server' : 'external counter → Komarev' });
  if (Object.keys(r.fun).length) s.push({ key: 'fun', label: 'Fun components', detail: Object.keys(r.fun).join(', ') });
  if (r.custom.length) s.push({ key: 'custom', label: 'Custom sections', detail: r.custom.map(c => c.heading).join(', ') });
  return s;
}

const SECTION_FOR_KEY = { profile: ['header'], about: ['about'], tech: ['tech_stack'], social: ['social'], stats: ['github_stats'], trophies: ['trophies'], projects: ['projects'], badges: ['badges'], donations: ['donations'], visitor: ['visitor_counter'], fun: ['fun'], custom: [] };

/**
 * Applies an import result to a copy of the state.
 *  mode 'replace': start from a blank profile (provider settings kept)
 *  mode 'merge':   keep existing content, fill empty fields, append new list items
 */
export function applyImport(current, r, { mode = 'replace', include = null } = {}) {
  const on = key => !include || include[key] !== false;
  const base = JSON.parse(JSON.stringify(current));
  const s = mode === 'replace' ? Object.assign(defaultState(), { providers: base.providers, templateId: base.templateId }) : base;
  const set = (obj, key, value) => { if (value === undefined || value === null || value === '') return; if (mode === 'replace' || !String(obj[key] ?? '').trim()) obj[key] = value; };

  if (on('profile')) {
    if (r.username) set(s.github, 'username', r.username);
    for (const [k, v] of Object.entries(r.profile)) {
      if (Array.isArray(v)) { if (mode === 'replace' || !s.profile[k]?.length) s.profile[k] = v; }
      else if (typeof v === 'boolean') { if (mode === 'replace' || !s.profile[k]) s.profile[k] = v; }
      else if (k === 'headerStyle' || k === 'greeting') { if (mode === 'replace') s.profile[k] = v; }
      else set(s.profile, k, v);
    }
  }
  if (on('about')) {
    if (r.about.text) s.about.text = mode === 'replace' || !s.about.text.trim() ? r.about.text : s.about.text + '\n\n' + r.about.text;
    for (const [k, v] of Object.entries(r.about.prompts)) set(s.about.prompts, k, v);
  }
  if (on('tech') && r.tech.length) {
    const have = new Set(s.tech.items.map(i => i.id));
    s.tech.items.push(...r.tech.filter(i => !have.has(i.id)));
    if (mode === 'replace') { if (r.techStyle) s.tech.style = r.techStyle; if (r.techBadgeStyle) s.tech.badgeStyle = r.techBadgeStyle; }
  }
  if (on('social') && r.social.length) {
    const have = new Set(s.social.links.map(l => l.platform + '|' + l.value.toLowerCase()));
    s.social.links.push(...r.social.filter(l => !have.has(l.platform + '|' + l.value.toLowerCase())));
    if (mode === 'replace') { if (r.socialStyle) s.social.style = r.socialStyle; if (r.socialBadgeStyle) s.social.badgeStyle = r.socialBadgeStyle; }
  }
  if (on('stats') && r.stats) Object.assign(s.stats, mode === 'replace' ? r.stats : Object.fromEntries(Object.entries(r.stats).filter(([k]) => k.startsWith('show') ? r.stats[k] : true)));
  if (on('trophies') && r.trophies) {
    const hideFromTitle = r.trophies.title ? null : undefined;
    Object.assign(s.trophies, { theme: r.trophies.theme, column: r.trophies.column, row: r.trophies.row, noFrame: r.trophies.noFrame, noBg: r.trophies.noBg, marginW: r.trophies.marginW });
    void hideFromTitle;
  }
  if (on('projects') && r.projects.length) {
    const have = new Set(s.projects.items.map(p => p.name.toLowerCase()));
    s.projects.items.push(...r.projects.filter(p => !have.has(p.name.toLowerCase())).slice(0, 30 - s.projects.items.length));
    if (r.projectsStyle && (mode === 'replace' || !s.projects.items.length)) s.projects.style = r.projectsStyle;
  }
  if (on('badges') && r.badges.length) s.badges.items.push(...r.badges.slice(0, 40 - s.badges.items.length));
  if (on('donations') && r.donations.length) {
    s.donations.items.push(...r.donations.slice(0, 20 - s.donations.items.length));
    if (r.donationsBadgeStyle && mode === 'replace') s.donations.badgeStyle = r.donationsBadgeStyle;
  }
  if (on('visitor') && r.visitor) {
    Object.assign(s.visitor, { provider: r.visitor.provider, label: r.visitor.label });
    if (r.visitor.color) s.visitor.color = r.visitor.color;
    if (['flat', 'flat-square', 'plastic', 'for-the-badge'].includes(r.visitor.style)) s.visitor.style = r.visitor.style;
  }
  if (on('fun')) for (const [k, v] of Object.entries(r.fun)) s.fun[k] = { ...s.fun[k], ...v };
  if (r.footer && (mode === 'replace' || !s.footer.text)) s.footer.text = r.footer;

  // Headings found in the README
  for (const [id, text] of Object.entries(r.headings)) {
    const key = Object.entries(SECTION_FOR_KEY).find(([, ids]) => ids.includes(id))?.[0];
    if (!key || on(key)) s.headings[id] = text;
  }

  // Custom sections
  const customs = on('custom') ? r.custom : [];
  if (mode === 'replace') s.custom = customs.slice(0, 20);
  else s.custom.push(...customs.slice(0, 20 - s.custom.length));

  // Section order: imported order first (enabled), then everything else.
  if (mode === 'replace') {
    s.align = r.align;
    s.dividers = r.dividers;
    const imported = r.order.filter(id => {
      if (id.startsWith('custom:')) return customs.some(c => 'custom:' + c.uid === id);
      const key = Object.entries(SECTION_FOR_KEY).find(([, ids]) => ids.includes(id))?.[0];
      return id === 'footer' || !key || on(key);
    });
    if (!imported.includes('header')) imported.unshift('header');
    const all = s.sections.map(x => x.id).filter(id => !imported.includes(id) && !id.startsWith('custom:'));
    s.sections = [
      ...imported.map(id => ({ id, enabled: true })),
      ...all.filter(id => id !== 'footer').map(id => ({ id, enabled: false })),
      ...(imported.includes('footer') ? [] : [{ id: 'footer', enabled: !!r.footer }]),
    ];
    if (!r.footer) s.footer.text = '';
  } else {
    for (const id of r.order) {
      const existing = s.sections.find(x => x.id === id);
      if (existing) existing.enabled = true;
      else if (id.startsWith('custom:') && customs.some(c => 'custom:' + c.uid === id)) {
        const footer = s.sections.findIndex(x => x.id === 'footer');
        s.sections.splice(footer >= 0 ? footer : s.sections.length, 0, { id, enabled: true });
      }
    }
  }
  // Headings that weren't in the README fall back to the defaults (replace mode only)
  if (mode === 'replace') for (const [id, text] of Object.entries(DEFAULT_HEADINGS)) if (!(id in r.headings)) s.headings[id] = text;
  return s;
}
