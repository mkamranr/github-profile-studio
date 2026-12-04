/** Template picker. Applying a template restyles the README but keeps your content. */
import { h, panelHead, toast } from '../components.js';

export async function render(root, app) {
  const { templates } = await app.load('templates');
  const current = app.store.state.templateId;
  root.append(panelHead('Templates', 'Pick a starting layout. Section order, headings and styles change; your text, links and stack are kept.'));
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
}
