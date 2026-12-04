/**
 * Site-wide behaviour for every page: theme switching, mobile navigation
 * and template accent colours. No dependencies.
 */
export function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem('gps:theme', theme); } catch { /* ignore */ }
  document.dispatchEvent(new CustomEvent('gps:theme', { detail: theme }));
}

export function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function init() {
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-theme-toggle]');
    if (t) setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    const n = e.target.closest('[data-nav-toggle]');
    if (n) {
      const nav = document.getElementById(n.getAttribute('aria-controls'));
      const open = nav.classList.toggle('open');
      n.setAttribute('aria-expanded', String(open));
    }
  });
  // CSP forbids inline style attributes, so accents arrive as data attributes.
  document.querySelectorAll('[data-accent]').forEach(el => {
    const c = el.getAttribute('data-accent');
    if (/^#[0-9a-f]{6}$/i.test(c)) el.style.setProperty('--tpl-accent', c);
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
