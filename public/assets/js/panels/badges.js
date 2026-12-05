/** Badge builder panel (Shields.io static badges or custom badge image URLs). */
import { h, panelHead, card, sectionBar, sortableList, moveItem, button, toast, fieldWrap, collapsible } from '../components.js';
import { badgeUrl, BADGE_STYLES } from '../markdown/badge-builder.js';
import { createContext } from '../markdown/section-builder.js';
import { uid, safeUrl } from '../markdown/markdown-utils.js';
import { badgeDataUrl, loadLogoPath } from '../badge-renderer.js';

const PRESETS = [
  { label: 'Open to work', message: '', color: '2EA043', logo: 'linkedin', style: 'for-the-badge' },
  { label: 'License', message: 'MIT', color: 'blue', logo: '', style: 'flat' },
  { label: 'Made with', message: 'Love', color: 'E11D48', logo: 'githubsponsors', style: 'flat' },
  { label: 'PRs', message: 'welcome', color: 'brightgreen', logo: 'github', style: 'flat-square' },
  { label: 'Status', message: 'Learning', color: '7C3AED', logo: '', style: 'flat' },
];

export function render(root, app) {
  const { store } = app;
  root.append(panelHead('Badges', 'Build any Shields.io badge — status, availability, certifications, links.'));
  root.append(sectionBar(store, 'badges'));

  const draft = { label: 'Available for', message: 'Freelance', color: '2F81F7', labelColor: '', style: 'for-the-badge', logo: '', logoColor: '', link: '', customUrl: '' };
  const preview = h('div', { class: 'badge-preview' });
  const inputs = {};
  const mk = (key, label, attrs = {}) => {
    const el = attrs.options
      ? h('select', {}, attrs.options.map(o => h('option', { value: o, text: o, selected: o === draft[key] })))
      : h('input', { type: 'text', value: draft[key], maxlength: attrs.max || 60, placeholder: attrs.placeholder || '', spellcheck: 'false' });
    el.addEventListener(attrs.options ? 'change' : 'input', () => { draft[key] = el.value; drawPreview(); });
    inputs[key] = el;
    return fieldWrap(label, el, { help: attrs.help });
  };
  const remote = h('div', { class: 'badge-remote' });
  let drawToken = 0;
  const drawPreview = async () => {
    const token = ++drawToken;
    const ctx = createContext(store.state, app.runtime);
    const src = badgeUrl(ctx, draft);
    if (!src) {
      preview.replaceChildren(h('span', { class: 'muted', text: 'Enter a label or message.' }));
      remote.replaceChildren();
      return;
    }
    // Instant local rendering (works offline), then the real Shields.io image for comparison.
    const logoPath = await loadLogoPath(app.base, draft.logo);
    if (token !== drawToken) return;
    preview.replaceChildren(h('img', { src: badgeDataUrl({ ...draft, logoPath }), alt: `Badge preview: ${[draft.label, draft.message].filter(Boolean).join(' ')}` }));
    clearTimeout(drawPreview.t);
    drawPreview.t = setTimeout(() => {
      const img = h('img', { src, alt: 'Badge as rendered by Shields.io', referrerpolicy: 'no-referrer', loading: 'lazy' });
      img.addEventListener('error', () => remote.replaceChildren(h('span', { class: 'muted', text: 'Shields.io could not be reached — the local preview above is an approximation.' })), { once: true });
      remote.replaceChildren(h('span', { class: 'muted', text: 'Shields.io:' }), img);
    }, 500);
  };

  const builder = card('Badge builder',
    h('div', { class: 'grid-2' },
      mk('label', 'Label', { placeholder: 'Left text' }),
      mk('message', 'Message', { placeholder: 'Right text (optional)' }),
      mk('color', 'Colour', { placeholder: 'Hex or name, e.g. 2F81F7, blue' }),
      mk('labelColor', 'Label colour', { placeholder: 'Optional, e.g. 555' }),
      mk('style', 'Style', { options: BADGE_STYLES }),
      mk('logo', 'Logo', { placeholder: 'Simple Icons slug, e.g. python', help: 'Any slug from simpleicons.org.' }),
      mk('logoColor', 'Logo colour', { placeholder: 'e.g. white' }),
      mk('link', 'Link (optional)', { placeholder: 'https://…', max: 300 })),
    h('div', { class: 'field' }, h('span', { class: 'field-label', text: 'Preview' }), preview, remote),
    h('div', { class: 'row-flex' },
      button('Add badge', { cls: 'btn btn-primary btn-sm', icon: 'plus', onClick: () => addBadge(draft) }),
      h('span', { class: 'muted', text: 'Presets:' }),
      ...PRESETS.map(p => button(p.label, { cls: 'btn btn-ghost btn-sm', onClick: () => {
        Object.assign(draft, { labelColor: '', logoColor: '', link: '', customUrl: '' }, p);
        for (const [k, el] of Object.entries(inputs)) el.value = draft[k] ?? '';
        drawPreview();
      } }))));
  root.append(builder);

  const custom = h('input', { type: 'url', placeholder: 'https://img.shields.io/github/license/user/repo', maxlength: 600 });
  const customLink = h('input', { type: 'url', placeholder: 'https://… (optional)', maxlength: 300 });
  root.append(collapsible('Add a badge from an image URL', false,
    h('p', { class: 'help muted', text: 'Paste any HTTPS badge URL, for example a dynamic Shields.io badge, a CI status badge or a certification badge.' }),
    h('div', { class: 'grid-2' }, fieldWrap('Image URL', custom), fieldWrap('Link', customLink)),
    h('div', {}, button('Add', { cls: 'btn btn-sm btn-primary', icon: 'plus', onClick: () => {
      if (!safeUrl(custom.value, { httpsOnly: true })) { toast('Enter an https:// image URL.', 'error'); return; }
      addBadge({ label: 'Custom badge', message: '', color: '', labelColor: '', style: 'flat', logo: '', logoColor: '', link: customLink.value.trim(), customUrl: custom.value.trim() });
    } }))));

  function addBadge(b) {
    if (b.link && !safeUrl(b.link, { allowMailto: true })) { toast('The link is not a valid URL.', 'error'); return; }
    store.mutate(s => {
      s.badges.items.push({ uid: uid(), ...b });
      const sec = s.sections.find(x => x.id === 'badges');
      if (sec) sec.enabled = true;
    }, { reason: 'structure' });
    toast('Badge added.');
  }

  const ctx = createContext(store.state, app.runtime);
  root.append(card(`Your badges (${store.state.badges.items.length})`, sortableList({
    items: store.state.badges.items, label: 'badge', empty: 'No badges yet.',
    renderItem: b => {
      const src = badgeUrl(ctx, b);
      let thumb;
      if (!src) thumb = h('span', { class: 'muted', text: 'invalid' });
      else if (b.customUrl) {
        thumb = h('img', { src, alt: '', referrerpolicy: 'no-referrer', height: 20 });
        thumb.addEventListener('error', () => thumb.replaceWith(h('span', { class: 'muted', text: 'preview unavailable' })), { once: true });
      } else {
        thumb = h('img', { src: badgeDataUrl(b), alt: '', height: 20 });
        loadLogoPath(app.base, b.logo).then(logoPath => { if (logoPath) thumb.src = badgeDataUrl({ ...b, logoPath }); });
      }
      const name = [b.label, b.message].filter(Boolean).join(': ') || 'Badge';
      return { title: name, titleText: name, sub: thumb };
    },
    onMove: (a, c) => store.mutate(s => moveItem(s.badges.items, a, c), { reason: 'structure' }),
    onRemove: i => store.mutate(s => { s.badges.items.splice(i, 1); }, { reason: 'structure' }),
  })));
  drawPreview();
}
