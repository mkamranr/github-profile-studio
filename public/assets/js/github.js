/**
 * Public GitHub data. Uses this server's caching proxy first; if the proxy is
 * unreachable or rate-limited, falls back to calling api.github.com directly
 * from the browser (which uses the visitor's own rate-limit allowance).
 */
import { validGithubUsername, safeUrl, uid } from './markdown/markdown-utils.js';

export class GitHubError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const MESSAGES = {
  invalid_username: 'That doesn\'t look like a valid GitHub username.',
  not_found: 'GitHub user not found. Check the spelling and try again.',
  rate_limited: 'GitHub\'s API rate limit was reached. Please try again in a few minutes.',
  network: 'Network unavailable. Check your connection and try again.',
  unavailable: 'GitHub\'s API is unavailable right now. Please try again later.',
};

export function normalizeUsername(input) {
  let v = String(input || '').trim();
  const m = v.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#\s]+)/i);
  if (m) v = m[1];
  return v.replace(/^@/, '');
}

async function viaProxy(apiBase, endpoint, params) {
  const qs = new URLSearchParams(params).toString();
  let res;
  try {
    res = await fetch(`${apiBase}${endpoint}?${qs}`, { headers: { Accept: 'application/json' } });
  } catch {
    return { fallback: true };
  }
  const type = res.headers.get('content-type') || '';
  if (!type.includes('application/json')) return { fallback: true }; // e.g. static hosting without PHP
  const json = await res.json().catch(() => null);
  if (json?.success) return { data: json.data, meta: json.meta };
  const code = json?.error?.code || 'unavailable';
  if (code === 'invalid_username' || code === 'not_found') throw new GitHubError(code, MESSAGES[code]);
  return { fallback: true, code };
}

async function direct(path) {
  let res;
  try {
    res = await fetch(`https://api.github.com${path}`, { headers: { Accept: 'application/vnd.github+json' } });
  } catch {
    throw new GitHubError('network', MESSAGES.network);
  }
  if (res.status === 404) throw new GitHubError('not_found', MESSAGES.not_found);
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') throw new GitHubError('rate_limited', MESSAGES.rate_limited);
  if (!res.ok) throw new GitHubError('unavailable', MESSAGES.unavailable);
  return res.json();
}

export async function fetchProfile(username, apiBase) {
  const u = normalizeUsername(username);
  if (!validGithubUsername(u)) throw new GitHubError('invalid_username', MESSAGES.invalid_username);
  const p = await viaProxy(apiBase, 'github-profile.php', { username: u });
  if (!p.fallback) return p.data;
  const raw = await direct(`/users/${encodeURIComponent(u)}`);
  return normalizeProfile(raw);
}

export async function fetchRepositories(username, apiBase, { page = 1 } = {}) {
  const u = normalizeUsername(username);
  if (!validGithubUsername(u)) throw new GitHubError('invalid_username', MESSAGES.invalid_username);
  const p = await viaProxy(apiBase, 'github-repositories.php', { username: u, page, per_page: 100, sort: 'updated' });
  if (!p.fallback) return { items: p.data.items, hasMore: !!p.meta?.has_more };
  const raw = await direct(`/users/${encodeURIComponent(u)}/repos?per_page=100&sort=updated&type=owner&page=${page}`);
  const items = (Array.isArray(raw) ? raw : []).map(normalizeRepo);
  return { items, hasMore: items.length === 100 };
}

export function normalizeProfile(u) {
  return {
    username: u.login || '', name: u.name || '', avatar: u.avatar_url || '', bio: u.bio || '',
    company: u.company || '', location: u.location || '', blog: safeUrl(u.blog || ''), email: u.email || '',
    twitter_username: u.twitter_username || '', public_repos: u.public_repos || 0, followers: u.followers || 0,
    following: u.following || 0, created_at: u.created_at || '', html_url: u.html_url || '',
  };
}

export function normalizeRepo(r) {
  return {
    name: r.name || '', full_name: r.full_name || '', description: r.description || '', url: r.html_url || '',
    homepage: r.homepage || '', language: r.language || '', stars: r.stargazers_count || 0, forks: r.forks_count || 0,
    fork: !!r.fork, archived: !!r.archived, topics: r.topics || [], updated_at: r.pushed_at || r.updated_at || '',
  };
}

/**
 * Copies public profile data into the editor state. Only empty fields are
 * filled so nothing the user typed is overwritten. Returns the number of fields filled.
 */
export function applyProfile(state, p) {
  let filled = 0;
  const fill = (obj, key, value) => {
    if (value && !String(obj[key] || '').trim()) { obj[key] = value; filled++; }
  };
  state.github.username = p.username;
  fill(state.profile, 'name', p.name);
  fill(state.profile, 'intro', p.bio);
  fill(state.profile, 'location', p.location);
  fill(state.profile, 'company', (p.company || '').replace(/^@/, ''));
  fill(state.profile, 'website', p.blog);
  if (p.avatar) state.profile.avatar = p.avatar;
  if (p.email) fill(state.about.prompts, 'reach_me', p.email);

  const has = id => state.social.links.some(l => l.platform === id);
  const add = (platform, value) => { state.social.links.push({ uid: uid(), platform, value, label: '' }); filled++; };
  if (!has('github')) add('github', p.username);
  if (p.twitter_username && !has('x')) add('x', p.twitter_username);
  if (p.blog && !has('website')) add('website', p.blog);
  if (p.email && !has('email')) add('email', p.email);
  return filled;
}

/**
 * Simple totals from public, non-forked repositories. Uses the server
 * endpoint (cached) when available, otherwise computes the same numbers from
 * the repository list in the browser.
 */
export async function fetchStatistics(username, apiBase, loadRepos) {
  const u = normalizeUsername(username);
  if (!validGithubUsername(u)) throw new GitHubError('invalid_username', MESSAGES.invalid_username);
  const p = await viaProxy(apiBase, 'statistics.php', { username: u });
  if (!p.fallback) return p.data;
  return computeStatistics(await loadRepos());
}

export function computeStatistics(repos) {
  const own = repos.filter(r => !r.fork);
  const languages = {};
  for (const r of own) if (r.language) languages[r.language] = (languages[r.language] || 0) + 1;
  const sorted = Object.fromEntries(Object.entries(languages).sort((a, b) => b[1] - a[1]));
  return {
    repositories_counted: repos.length,
    original_repositories: own.length,
    forked_repositories: repos.length - own.length,
    total_stars: own.reduce((n, r) => n + (r.stars || 0), 0),
    total_forks: own.reduce((n, r) => n + (r.forks || 0), 0),
    languages_by_repo: sorted,
    top_repositories: [...own].sort((a, b) => b.stars - a.stars).slice(0, 6).map(r => ({ name: r.name, stars: r.stars, language: r.language, url: r.url })),
    note: 'Computed from public, non-forked repositories only.',
  };
}

/** GitHub's language names → technology catalog ids, where they differ. */
export const LANGUAGE_ALIASES = {
  'c++': 'cplusplus', 'c#': 'csharp', 'html': 'html5', 'css': 'css', 'scss': 'sass', 'sass': 'sass', 'shell': 'gnubash',
  'jupyter notebook': 'jupyter', 'vue': 'vuedotjs', 'dockerfile': 'docker', 'objective-c': 'apple', 'hcl': 'terraform',
  'f#': 'fsharp', 'powershell': 'powershell', 'vim script': 'vim', 'tex': 'latex', 'svelte': 'svelte', 'astro': 'astro',
  'jsonnet': '', 'makefile': '',
};

/** The user's current profile README (Markdown). Proxy first, then GitHub directly. */
export async function fetchProfileReadme(username, apiBase) {
  const u = normalizeUsername(username);
  if (!validGithubUsername(u)) throw new GitHubError('invalid_username', MESSAGES.invalid_username);
  const p = await viaProxy(apiBase, 'github-readme.php', { username: u }).catch(err => {
    if (err.code === 'not_found') throw new GitHubError('not_found', `No profile README found. GitHub shows one only from a public repository named "${u}".`);
    throw err;
  });
  if (!p.fallback) return p.data.markdown;
  let res;
  try {
    res = await fetch(`https://api.github.com/repos/${encodeURIComponent(u)}/${encodeURIComponent(u)}/readme`, { headers: { Accept: 'application/vnd.github.raw' } });
  } catch {
    throw new GitHubError('network', MESSAGES.network);
  }
  if (res.status === 404) throw new GitHubError('not_found', `No profile README found. GitHub shows one only from a public repository named "${u}".`);
  if (!res.ok) throw new GitHubError(res.status === 403 ? 'rate_limited' : 'unavailable', res.status === 403 ? MESSAGES.rate_limited : MESSAGES.unavailable);
  return (await res.text()).slice(0, 200 * 1024);
}
