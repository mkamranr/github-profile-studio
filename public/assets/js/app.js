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
  // Language switcher: remember the choice (cookie for the server, storage for the client) and reload.
  document.querySelectorAll('[data-lang-switch]').forEach(sel => sel.addEventListener('change', () => {
    const v = sel.value;
    if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(v)) return;
    document.cookie = `gps_lang=${v}; path=/; max-age=31536000; SameSite=Lax`;
    location.reload();
  }));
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
  // Gallery "Surprise me": pick a fresh random template on every click (works without JS too).
  const rnd = document.querySelector('[data-random-template]');
  if (rnd) rnd.addEventListener('click', e => {
    const ids = [...document.querySelectorAll('[data-template-id]')].map(el => el.dataset.templateId);
    if (!ids.length) return;
    e.preventDefault();
    location.href = rnd.href.replace(/template=[^&]*/, 'template=' + encodeURIComponent(ids[Math.floor(Math.random() * ids.length)]));
  });
  // CSP forbids inline style attributes, so accents arrive as data attributes.
  document.querySelectorAll('[data-accent]').forEach(el => {
    const c = el.getAttribute('data-accent');
    if (/^#[0-9a-f]{6}$/i.test(c)) el.style.setProperty('--tpl-accent', c);
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
