/**
 * Live preview: Markdown → HTML with the bundled `marked` parser, sanitised
 * with DOMPurify. User content can never run scripts: scripts, event
 * handlers, inline styles, forms, iframes and javascript: URLs are stripped.
 */

const PURIFY_CONFIG = {
  FORBID_TAGS: ['style', 'script', 'iframe', 'frame', 'form', 'input', 'button', 'textarea', 'select', 'object', 'embed', 'link', 'meta', 'base', 'svg', 'math'],
  FORBID_ATTR: ['style', 'class', 'id'],
  ADD_ATTR: ['align', 'target'],
  ALLOW_DATA_ATTR: false,
  RETURN_DOM_FRAGMENT: true,
};

export function createPreview({ body, source, stats, warnings, selfBase }) {
  let lastHtml = null;
  const imageCache = new Map(); // src -> loaded <img>, reused to avoid flicker while typing

  function render(markdown, warningList = []) {
    source.value = markdown;
    stats.textContent = markdown ? `${markdown.split('\n').length} lines · ${new Blob([markdown]).size.toLocaleString()} bytes` : '';
    renderWarnings(warningList);

    if (!markdown.trim()) {
      body.replaceChildren(el('p', 'pv-empty', 'Your README preview will appear here. Start by entering your name or GitHub username.'));
      lastHtml = '';
      return;
    }
    if (!window.marked || !window.DOMPurify) {
      // Parser failed to load: show the raw Markdown rather than nothing.
      const pre = document.createElement('pre');
      pre.textContent = markdown;
      body.replaceChildren(pre);
      return;
    }
    const html = window.marked.parse(markdown, { gfm: true, breaks: false, async: false });
    if (html === lastHtml) return;
    lastHtml = html;
    const frag = window.DOMPurify.sanitize(html, PURIFY_CONFIG);

    frag.querySelectorAll('a[href]').forEach(a => {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer nofollow');
    });
    const used = new Set();
    frag.querySelectorAll('img').forEach(img => {
      let src = img.getAttribute('src') || '';
      if (!/^https?:\/\//i.test(src)) { img.replaceWith(fallback(img, 'invalid image URL')); return; }
      // Preview must not increment the user's own visitor counter.
      if (selfBase && src.startsWith(selfBase) && src.includes('visitor-counter.php')) {
        src += (src.includes('?') ? '&' : '?') + 'peek=1';
        img.setAttribute('src', src);
      }
      const cached = imageCache.get(src + '|' + (img.getAttribute('width') || '') + '|' + (img.getAttribute('height') || ''));
      if (cached && cached.complete && cached.naturalWidth && !used.has(cached)) {
        used.add(cached);
        img.replaceWith(cached);
        return;
      }
      img.setAttribute('loading', 'lazy');
      img.setAttribute('decoding', 'async');
      img.setAttribute('referrerpolicy', 'no-referrer');
      img.addEventListener('error', () => img.replaceWith(fallback(img)), { once: true });
      img.addEventListener('load', () => imageCache.set(src + '|' + (img.getAttribute('width') || '') + '|' + (img.getAttribute('height') || ''), img), { once: true });
    });
    body.replaceChildren(frag);
    if (imageCache.size > 300) imageCache.clear();
  }

  function renderWarnings(list) {
    warnings.replaceChildren(...list.map(w => el('div', '', '⚠ ' + w)));
  }

  return { render };
}

function fallback(img, reason) {
  let host = '';
  try { host = new URL(img.getAttribute('src')).hostname; } catch { /* ignore */ }
  const alt = img.getAttribute('alt') || 'image';
  const span = el('span', 'img-fallback', `${alt}${host ? ' · ' + host : ''}`);
  span.title = reason || 'This image could not be loaded in the preview. It may still work on GitHub.';
  return span;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
