/** Custom Sections panel: user-defined headings with raw Markdown, image and links. */
import { h, panelHead, card, button, toast, confirmDialog, fieldWrap } from '../components.js';
import { newCustomSection } from '../state-defaults.js';
import { safeUrl } from '../markdown/markdown-utils.js';

const STARTERS = {
  'Featured Projects': '- **Project One** — what it does and why it matters.\n- **Project Two** — a short, specific description.',
  'Current Projects': '- 🚧 Building …\n- 🔬 Experimenting with …',
  'Open Source Contributions': '- Contributed X to [project](https://github.com/org/project)\n- Maintainer of …',
  'Work Experience': '**Job Title** · Company · 2022 – present  \nWhat you built and the impact it had.\n\n**Previous Role** · Company · 2019 – 2022',
  'Education': '**B.Sc. Computer Science** · University · 2015 – 2019',
  'Certifications': '- AWS Certified Solutions Architect – Associate (2024)\n- …',
  'Achievements': '- 🥇 Won …\n- 🎤 Spoke at …',
  'Publications': '- *Paper title* — Venue, 2024. [PDF](https://example.com)',
  'Interests': 'Outside of code I enjoy …',
  'Contact Information': '📫 Email: you@example.com  \n💼 LinkedIn: …',
};

export function render(root, app) {
  const { store } = app;
  const list = store.state.custom;
  root.append(panelHead('Custom Sections', 'Add any section you like. Content is raw Markdown, so anything GitHub supports works.'));

  const add = heading => {
    if (store.state.custom.length >= 20) { toast('Up to 20 custom sections.', 'info'); return; }
    const c = newCustomSection(heading);
    c.content = STARTERS[heading] || '';
    store.mutate(s => {
      s.custom.push(c);
      const footer = s.sections.findIndex(x => x.id === 'footer');
      s.sections.splice(footer >= 0 ? footer : s.sections.length, 0, { id: 'custom:' + c.uid, enabled: true });
    }, { reason: 'structure' });
    toast(`"${heading}" added — reorder it under Sections.`);
  };

  root.append(card('Add a section',
    h('div', { class: 'suggestions' }, Object.keys(STARTERS).map(k => h('button', { type: 'button', text: '+ ' + k, on: { click: () => add(k) } }))),
    h('div', {}, button('Blank section', { cls: 'btn btn-sm btn-primary', icon: 'plus', onClick: () => add('New Section') }))));

  if (!list.length) {
    root.append(h('div', { class: 'empty', text: 'No custom sections yet.' }));
    return;
  }

  list.forEach((c, i) => {
    const sec = store.state.sections.find(x => x.id === 'custom:' + c.uid);
    const base = `custom.${i}`;
    const inp = (key, { validate, ...attrs }) => {
      const el = h('input', { type: 'text', value: c[key] || '', ...attrs });
      el.addEventListener('input', () => {
        store.set(`${base}.${key}`, el.value, { coalesce: `${base}.${key}` });
        if (validate) el.setAttribute('aria-invalid', String(!!el.value && !validate(el.value)));
      });
      return el;
    };
    const ta = h('textarea', { class: 'code', rows: 8, maxlength: 20000, spellcheck: 'true', 'aria-label': 'Markdown content' });
    ta.value = c.content || '';
    ta.addEventListener('input', () => store.set(`${base}.content`, ta.value, { coalesce: `${base}.content` }));

    const enabled = h('input', { type: 'checkbox', checked: !!sec?.enabled });
    enabled.addEventListener('change', () => store.mutate(s => { const x = s.sections.find(y => y.id === 'custom:' + c.uid); if (x) x.enabled = enabled.checked; }));

    const links = (c.links || []).map((l, j) => h('div', { class: 'grid-2' },
      fieldWrap('Link text', linkInput(store, `${base}.links.${j}.label`, l.label, 'Label')),
      fieldWrap('URL', linkInput(store, `${base}.links.${j}.url`, l.url, 'https://…', true))));

    root.append(h('section', { class: 'card' },
      h('div', { class: 'row-flex' },
        h('strong', { text: c.heading || 'Untitled section' }),
        h('span', { class: 'spacer' }),
        h('label', { class: 'switch' }, enabled, h('span', { class: 'track' }), h('span', { text: 'Visible' })),
        button('', { cls: 'btn btn-ghost btn-sm btn-icon btn-danger', icon: 'trash-2', ariaLabel: `Delete ${c.heading || 'section'}`, onClick: async () => {
          if (!(await confirmDialog(`Delete "${c.heading || 'Untitled section'}"? You can undo this.`, { okLabel: 'Delete', danger: true }))) return;
          store.mutate(s => {
            s.custom = s.custom.filter(x => x.uid !== c.uid);
            s.sections = s.sections.filter(x => x.id !== 'custom:' + c.uid);
          }, { reason: 'structure' });
          toast('Section deleted.', 'info', { action: { label: 'Undo', fn: () => store.undo() } });
        } })),
      h('div', { class: 'stack mt' },
        fieldWrap('Heading', inp('heading', { maxlength: 120, placeholder: 'Section heading (emoji welcome)' })),
        fieldWrap('Content (Markdown)', ta, { help: 'Supports headings, lists, links, tables, code blocks and GitHub-supported HTML.' }),
        h('div', { class: 'grid-2' },
          fieldWrap('Image URL (optional)', inp('image', { type: 'url', maxlength: 600, placeholder: 'https://…', validate: v => safeUrl(v) })),
          fieldWrap('Image width (optional)', inp('imageWidth', { maxlength: 5, placeholder: 'e.g. 400 or 60%' }))),
        links.length ? h('div', { class: 'stack' }, h('span', { class: 'field-label', text: 'Links' }), links) : null,
        h('div', {}, button('Add link', { cls: 'btn btn-sm btn-outline', icon: 'link', onClick: () => store.mutate(s => { s.custom[i].links.push({ label: '', url: '' }); }, { reason: 'structure' }) })))));
  });
}

function linkInput(store, path, value, placeholder, isUrl = false) {
  const el = h('input', { type: isUrl ? 'url' : 'text', value: value || '', placeholder, maxlength: isUrl ? 300 : 80 });
  el.addEventListener('input', () => {
    store.set(path, el.value, { coalesce: path });
    if (isUrl) el.setAttribute('aria-invalid', String(!!el.value && !safeUrl(el.value, { allowMailto: true })));
  });
  return el;
}

