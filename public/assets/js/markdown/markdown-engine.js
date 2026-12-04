/**
 * Markdown engine: walks the enabled sections in the user's order, asks each
 * component builder for its Markdown string, and joins the non-empty results.
 *
 *   generateReadme(state, runtime) -> { markdown, warnings }
 *
 * runtime = { selfBase, categories: {id: name}, platforms: {social: {id: p}, donation: {id: p}} }
 */
import { tidy } from './markdown-utils.js';
import { createContext } from './section-builder.js';
import { buildHeader, buildAbout, buildFooter } from './profile-builder.js';
import { buildSocial, buildDonations } from './social-builder.js';
import { buildTechStack } from './tech-stack-builder.js';
import { buildStats } from './stats-builder.js';
import { buildTrophies } from './trophy-builder.js';
import { buildProjects } from './project-builder.js';
import { buildBadges } from './badge-builder.js';
import { buildFun, buildVisitor } from './widget-builder.js';
import { buildCustomSection } from './custom-section-builder.js';

const BUILDERS = {
  header: buildHeader,
  about: buildAbout,
  social: buildSocial,
  tech_stack: buildTechStack,
  badges: buildBadges,
  github_stats: buildStats,
  trophies: buildTrophies,
  projects: buildProjects,
  donations: buildDonations,
  fun: buildFun,
  visitor_counter: buildVisitor,
  footer: buildFooter,
};

/** Register an extra section builder (extension point for new components). */
export function registerBuilder(id, fn) {
  BUILDERS[id] = fn;
}

export function generateReadme(state, runtime = {}) {
  const ctx = createContext(state, runtime);
  ctx.platforms = runtime.platforms || {};
  const blocks = [];
  for (const s of state.sections || []) {
    if (!s.enabled) continue;
    let md = '';
    try {
      if (s.id.startsWith('custom:')) {
        const c = (state.custom || []).find(x => 'custom:' + x.uid === s.id);
        md = buildCustomSection(ctx, c);
      } else if (BUILDERS[s.id]) {
        md = BUILDERS[s.id](ctx);
      }
    } catch (err) {
      // One broken component must never break the whole README.
      ctx.warnings.push(`Section "${s.id}" could not be generated.`);
      if (typeof console !== 'undefined') console.error(err);
    }
    if (md && md.trim()) blocks.push({ id: s.id, md: md.trim() });
  }

  const out = [];
  blocks.forEach((b, i) => {
    out.push(b.md);
    const next = blocks[i + 1];
    if (next && state.dividers) out.push('---');
  });

  const markdown = blocks.length ? tidy(out.join('\n\n')) : '';
  return { markdown, warnings: ctx.warnings, sections: blocks.map(b => b.id) };
}
