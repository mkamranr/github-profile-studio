/** Template picker. Applying a template restyles the README but keeps your content. */
import { h, panelHead, toast, button, card } from '../components.js';
import { extractPreset, encodePreset, presetUrl } from '../presets.js';

export async function render(root, app) {
  const { templates } = await app.load('templates');
  const current = app.store.state.templateId;
  const surprise = async () => {
    const pool = templates.filter(t => t.id !== app.store.state.templateId);
    const t = pool[Math.floor(Math.random() * pool.length)];
    await app.applyTemplateById(t.id);
    toast(`Surprise! Template applied: ${t.name}`, 'success', { action: { label: 'Undo', fn: () => app.store.undo() } });
  };
  root.append(panelHead('Templates', `Pick one of ${templates.length} starting layouts. Section order, headings and styles change; your text, links and stack are kept.`,
    button('Surprise me', { cls: 'btn btn-primary btn-sm', icon: 'sparkles', onClick: surprise })));
  const grid = h('div', { class: 'tpl-pick' });
  for (const t of templates) {
    const thumb = h('div', { class: 'tpl-thumb' + (t.align === 'left' ? '' : ' centered'), 'aria-hidden': 'true' },
      h('div', { class: 'bar title' }), h('div', { class: 'bar w70' }),
      h('div', { class: 'pills' }, h('i'), h('i'), h('i'), h('i')), h('div', { class: 'bar w40' }));
    thumb.style.setProperty('--tpl-accent', t.accent || '#7c5cff');
    const btn = h('button', { type: 'button', 'aria-pressed': String(t.id === current) },
      thumb, h('div', { class: 'meta' }, h('strong', { text: t.name }), h('span', { text: t.description })));
    btn.addEventListener('click', async () => {
      await app.applyTemplateById(t.id);
      toast(`Template applied: ${t.name}`, 'success', { action: { label: 'Undo', fn: () => app.store.undo() } });
    });
    grid.append(btn);
  }
  root.append(grid);
  root.append(shareCard(app));
}

function shareCard(app) {
  const includeTech = h('input', { type: 'checkbox' });
  const out = h('input', { type: 'text', readonly: true, 'aria-label': 'Share link', placeholder: 'Your link appears here' });
  const make = async () => {
    const code = await encodePreset(extractPreset(app.store.state, { includeTech: includeTech.checked }));
    out.value = presetUrl(location.href, code);
    out.select();
    try {
      await navigator.clipboard.writeText(out.value);
      toast('Share link copied. It contains your layout and styles only — no name, links or text.');
    } catch {
      toast('Link created — copy it from the box.', 'info');
    }
  };
  return card('Share your layout',
    h('p', { class: 'help muted', text: 'Create a link that opens the editor with your current design: section order, headings, header style, badge styles and themes. Your name, links, text and username are never included.' }),
    h('label', { class: 'check' }, includeTech, 'Include my tech stack'),
    h('div', { class: 'row-flex' }, button('Create share link', { cls: 'btn btn-primary btn-sm', icon: 'link', onClick: make }), h('div', { class: 'grow-flex' }, out)));
}
