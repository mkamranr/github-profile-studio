/** Settings: footer, provider URLs, configuration export/import and reset. */
import { h, panelHead, card, textInput, button, toast, confirmDialog, collapsible, sectionBar } from '../components.js';
import { DEFAULT_PROVIDERS, defaultState, sanitizeState, SCHEMA_VERSION } from '../state-defaults.js';
import { safeUrl } from '../markdown/markdown-utils.js';
import { savedProfilesCard } from '../account.js';

const PROVIDER_LABELS = {
  stats: 'Stats card', langs: 'Top languages card', pin: 'Repository pin card', streak: 'Streak stats',
  activity: 'Activity graph', summary: 'Profile summary card', trophies: 'Trophies', typing: 'Typing SVG',
  capsule: 'Banner (capsule-render)', quotes: 'Quote card', jokes: 'Joke card', simpleicons: 'Simple Icons CDN',
  shields: 'Shields.io', komarev: 'Komarev counter',
};
const MAX_IMPORT = 1024 * 1024;

export function render(root, app) {
  const { store } = app;
  root.append(panelHead('Settings', 'Footer, external providers, backup and reset.'));

  root.append(card('Footer', sectionBar(store, 'footer', { heading: false }),
    textInput(store, 'footer.text', { label: 'Footer text', maxlength: 160, placeholder: 'Thanks for visiting!' })));

  const saved = savedProfilesCard(app);
  if (saved) root.append(saved);

  /* Backup */
  const file = h('input', { type: 'file', accept: '.json,application/json', class: 'sr-only', 'aria-label': 'Import configuration file' });
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    if (f.size > MAX_IMPORT) { toast('That file is too large to be a configuration export.', 'error'); return; }
    try {
      const json = JSON.parse(await f.text());
      const state = json && typeof json === 'object' && json.state ? json.state : json;
      if (!state || typeof state !== 'object' || !('sections' in state || 'profile' in state)) throw new Error('not a config');
      store.replace(sanitizeState(state));
      toast('Configuration imported.', 'success', { action: { label: 'Undo', fn: () => store.undo() } });
    } catch {
      toast('Could not import: the file is not a valid profile-config.json.', 'error', { timeout: 6000 });
    }
  });
  root.append(card('Backup & restore',
    h('p', { class: 'help muted', text: 'Your work is autosaved in this browser. Export a copy to move it to another device or keep a backup.' }),
    h('div', { class: 'row-flex' },
      button('Export configuration', { cls: 'btn btn-outline btn-sm', icon: 'download', onClick: () => {
        const payload = { app: 'github-profile-studio', schema: SCHEMA_VERSION, exportedAt: new Date().toISOString(), state: store.state };
        app.downloadFile('profile-config.json', JSON.stringify(payload, null, 2), 'application/json');
        toast('profile-config.json downloaded.');
      } }),
      button('Import configuration', { cls: 'btn btn-outline btn-sm', icon: 'upload', onClick: () => file.click() }),
      file)));

  /* Providers */
  const providerFields = Object.keys(PROVIDER_LABELS).map(key => textInput(store, `providers.${key}`, {
    label: PROVIDER_LABELS[key], type: 'url', maxlength: 300, placeholder: app.runtime.providerDefaults?.[key] || DEFAULT_PROVIDERS[key],
    validate: v => (safeUrl(v, { httpsOnly: true }) ? '' : 'Must be an https:// URL. The default is used until this is valid.'),
  }));
  root.append(collapsible('External providers', false,
    h('p', { class: 'help muted', text: 'Leave a field empty to use the default. Point a field at your own deployment if a public instance is slow or rate-limited.' }),
    h('div', { class: 'grid-2' }, providerFields),
    textInput(store, 'providers.self', { label: 'This app\'s public URL (visitor counter & self-hosted icons)', type: 'url', maxlength: 300, placeholder: app.config.selfBase, validate: v => (safeUrl(v) ? '' : 'Enter a valid URL.') }),
    h('div', {}, button('Reset all providers to defaults', { cls: 'btn btn-sm btn-outline', icon: 'rotate-ccw', onClick: () => {
      // Empty values mean "use the default", which may be a server-wide default set by the admin.
      store.mutate(s => { s.providers = Object.fromEntries(Object.keys(DEFAULT_PROVIDERS).map(k => [k, ''])); }, { reason: 'structure' });
      toast('Providers reset.');
    } }))));

  /* Reset */
  const resetSection = async () => {
    const id = sectionSelect.value;
    if (!id) return;
    const d = defaultState();
    const map = { header: ['profile'], about: ['about'], tech_stack: ['tech'], social: ['social'], github_stats: ['stats'], trophies: ['trophies'], projects: ['projects'], badges: ['badges'], donations: ['donations'], fun: ['fun'], visitor_counter: ['visitor'], footer: ['footer'] };
    if (!(await confirmDialog(`Reset "${sectionSelect.selectedOptions[0].text}" to its defaults?`, { okLabel: 'Reset' }))) return;
    store.mutate(s => {
      for (const k of map[id] || []) s[k] = JSON.parse(JSON.stringify(d[k]));
      if (d.headings[id] !== undefined) s.headings[id] = d.headings[id];
    }, { reason: 'structure' });
    toast('Section reset.', 'info', { action: { label: 'Undo', fn: () => store.undo() } });
  };
  const sectionSelect = h('select', { 'aria-label': 'Section to reset' },
    [['header', 'Profile header'], ['about', 'About Me'], ['tech_stack', 'Tech Stack'], ['social', 'Social Links'], ['github_stats', 'Statistics'], ['trophies', 'Trophies'], ['projects', 'Projects'], ['badges', 'Badges'], ['donations', 'Donations'], ['fun', 'Fun Components'], ['visitor_counter', 'Visitor Counter'], ['footer', 'Footer']]
      .map(([v, t]) => h('option', { value: v, text: t })));

  root.append(card('Reset',
    h('div', { class: 'row-flex' }, sectionSelect, button('Reset section', { cls: 'btn btn-sm btn-outline', icon: 'rotate-ccw', onClick: resetSection })),
    h('div', { class: 'row-flex mt' },
      button('Reset entire profile', { cls: 'btn btn-sm btn-outline btn-danger', icon: 'trash-2', onClick: async () => {
        if (!(await confirmDialog('Start over with an empty profile? You can undo this until you reload the page.', { okLabel: 'Reset everything', danger: true }))) return;
        const fresh = defaultState();
        store.replace(fresh);
        await app.applyTemplateById(fresh.templateId).catch(() => {});
        toast('Profile reset.', 'info', { action: { label: 'Undo', fn: () => { store.undo(); store.undo(); } } });
      } }),
      button('Delete data stored in this browser', { cls: 'btn btn-sm btn-ghost btn-danger', onClick: async () => {
        if (!(await confirmDialog('This removes the autosaved profile, recent technologies and preferences from this browser and reloads the page.', { okLabel: 'Delete and reload', danger: true }))) return;
        try { ['gps:state:v1', 'gps:recentTech', 'gps:pvtheme', 'gps:theme'].forEach(k => localStorage.removeItem(k)); } catch { /* ignore */ }
        store.saveSoon = () => {}; // stop autosave from re-writing before reload
        location.reload();
      } }))));

  root.append(h('p', { class: 'muted help', text: `${app.config.appName} ${app.config.version} · Your README content never leaves this browser.` }));
}
