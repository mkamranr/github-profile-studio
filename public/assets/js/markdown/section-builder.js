/**
 * Common section framing: headings, alignment and the build context
 * (validated username, provider URLs) passed to every component builder.
 */
import { escText, oneLine, safeUrl, validGithubUsername, alignBlock } from './markdown-utils.js';
import { DEFAULT_PROVIDERS } from '../state-defaults.js';

export function createContext(state, runtime = {}) {
  const username = validGithubUsername(state.github?.username) ? state.github.username.trim() : '';
  const providers = {};
  // Priority: the user's own setting → server-wide admin default → built-in default.
  const serverDefaults = runtime.providerDefaults || {};
  for (const [key, fallback] of Object.entries(DEFAULT_PROVIDERS)) {
    const custom = safeUrl(state.providers?.[key] || '', { httpsOnly: key !== 'self' });
    const server = key === 'self' ? '' : safeUrl(serverDefaults[key] || '', { httpsOnly: true });
    providers[key] = custom || server || fallback || '';
  }
  // Self-hosted base (visitor counter, icons) never has a trailing slash.
  providers.self = (providers.self || safeUrl(runtime.selfBase || '') || '').replace(/\/+$/, '');
  return {
    state,
    username,
    providers,
    align: state.align === 'left' ? 'left' : 'center',
    categories: runtime.categories || {},
    warnings: [],
  };
}

/**
 * Renders a heading for a section.
 * Centered layouts use an HTML heading so it centres; Markdown headings otherwise.
 */
export function heading(text, ctx, level = 2) {
  const t = oneLine(text);
  if (!t) return '';
  if (ctx.align === 'center') return `<h${level} align="center">${escText(t)}</h${level}>`;
  return `${'#'.repeat(level)} ${t}`;
}

/**
 * Assemble a section from a heading and body.
 * `centered` bodies are wrapped in an aligned block; text-heavy bodies stay left.
 */
export function section(ctx, headingText, body, { centered = true } = {}) {
  if (!body || !body.trim()) return '';
  const h = heading(headingText, ctx);
  const content = centered ? alignBlock(body.trim(), ctx.align) : body.trim();
  return [h, content].filter(Boolean).join('\n\n');
}

export function headingFor(ctx, id) {
  const h = ctx.state.headings?.[id];
  return typeof h === 'string' ? h : '';
}
