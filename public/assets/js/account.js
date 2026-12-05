/**
 * Optional visitor features in the editor: GitHub sign-in, contribution
 * stats, cloud-saved profiles and AI suggestions. Nothing here runs unless
 * the site owner enabled the feature (flags come from editor.php).
 */
import { h, icon, button, toast, modal, card } from './components.js';

export function initAccount(app) {
  const f = app.config.features || {};
  const acc = { features: f, user: null, csrf: '', ready: Promise.resolve() };
  app.account = acc;
  if (!f.oauth && !f.ai) return acc;

  acc.ready = fetch(app.apiBase + 'me.php', { credentials: 'same-origin' })
    .then(r => r.json())
    .then(j => {
      if (!j.success) return;
      acc.user = j.data.user;
      acc.csrf = j.data.csrf;
      Object.assign(acc.features, j.data.features);
    })
    .catch(() => {})
    .finally(() => renderTopbar(app));

  // Result of a sign-in round trip
  const params = new URLSearchParams(location.search);
  const signin = params.get('signin');
  if (signin) {
    params.delete('signin');
    history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
    acc.ready.then(() => {
      if (signin === 'ok' && acc.user) toast(`Signed in as @${acc.user.login}.`);
      else if (signin === 'cancelled') toast('Sign-in was cancelled.', 'info');
      else if (signin !== 'ok') toast('Sign-in failed. Please try again.', 'error');
      app.rerender();
    });
  }
  return acc;
}

export async function api(app, path, { method = 'GET', body } = {}) {
  const res = await fetch(app.apiBase + path, {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json', 'X-CSRF-Token': app.account.csrf } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!json?.success) {
    const err = new Error(json?.error?.message || 'Something went wrong. Please try again.');
    err.code = json?.error?.code;
    throw err;
  }
  return json.data;
}

export function signInUrl(app, hash = '') {
  return `${app.base}auth/github.php?return=${encodeURIComponent(location.pathname + (hash ? '#' + hash : ''))}`;
}

function renderTopbar(app) {
  const acc = app.account;
  const slot = document.getElementById('account-slot');
  if (!slot || !acc.features.oauth) return;
  if (!acc.user) {
    slot.replaceChildren(h('a', { class: 'btn btn-outline', href: signInUrl(app, app.current || ''), 'aria-label': 'Sign in with GitHub' }, icon('github'), h('span', { class: 'tb-label', text: 'Sign in' })));
    return;
  }
  const btn = h('button', { type: 'button', class: 'btn btn-ghost account-btn', title: `Signed in as @${acc.user.login}`, 'aria-label': `Account: @${acc.user.login}` },
    acc.user.avatar ? h('img', { src: acc.user.avatar, alt: '', width: 24, height: 24, referrerpolicy: 'no-referrer' }) : icon('user'),
    h('span', { class: 'tb-label', text: acc.user.login }));
  btn.addEventListener('click', () => modal({
    title: `Signed in as @${acc.user.login}`,
    body: h('p', { class: 'muted', text: 'Your GitHub access is used only on this server, for contribution statistics and saved profiles. It is never stored in your browser.' }),
    actions: [
      { label: 'Close' },
      { label: 'Sign out', danger: true, fn: async () => {
        try { await api(app, 'signout.php', { method: 'POST', body: {} }); } catch { /* ignore */ }
        acc.user = null;
        await fetch(app.apiBase + 'me.php', { credentials: 'same-origin' }).then(r => r.json()).then(j => { acc.csrf = j.data?.csrf || ''; }).catch(() => {});
        renderTopbar(app);
        app.rerender();
        toast('Signed out.', 'info');
      } },
    ],
  }));
  slot.replaceChildren(btn);
}

/* ---------- Contribution stats (Profile panel) ---------- */

export function contributionsCard(app) {
  const acc = app.account;
  if (!acc?.features.oauth) return null;
  if (!acc.user) {
    return card('Contribution stats',
      h('p', { class: 'muted', text: 'Sign in with GitHub to see your commits, pull requests, reviews and streaks for the last year — including private contribution counts if you share them on GitHub.' }),
      h('div', {}, h('a', { class: 'btn btn-outline btn-sm', href: signInUrl(app, 'profile') }, icon('github'), ' Sign in with GitHub')));
  }
  const body = h('div', { class: 'panel-loading' }, icon('loader-circle', 'icon spin'), 'Loading contribution stats…');
  const box = card(h('span', {}, 'Contribution stats ', h('span', { class: 'muted', text: `@${acc.user.login} · last 12 months` })), body);
  (acc.contrib ? Promise.resolve(acc.contrib) : api(app, 'contributions.php')).then(d => {
    acc.contrib = d;
    const n = v => Number(v || 0).toLocaleString();
    body.replaceWith(h('div', { class: 'stack' },
      h('div', { class: 'insight-nums' }, [
        ['zap', d.total_contributions, 'contributions'], ['git-fork', d.commits, 'commits'], ['folder-git-2', d.pull_requests, 'pull requests'], ['check', d.reviews, 'reviews'],
        ['circle-alert', d.issues, 'issues'], ['star', d.current_streak, 'day current streak'], ['award', d.longest_streak, 'day longest streak'], ['layers', d.repositories_contributed_to, 'repos contributed to'],
      ].map(([ic, v, label]) => h('div', { class: 'insight' }, icon(ic), h('b', { text: n(v) }), h('span', { text: label })))),
      d.private_contributions ? h('p', { class: 'help muted', text: `Includes ${n(d.private_contributions)} private contributions (counts only).` }) : null,
      h('p', { class: 'help muted', text: 'These numbers come straight from GitHub for your signed-in account. The stats cards in your README are rendered by the stats provider and may differ.' })));
  }, err => {
    body.replaceWith(h('p', { class: 'muted', text: err.message }));
  });
  return box;
}

/* ---------- Saved profiles (Settings panel) ---------- */

export function savedProfilesCard(app) {
  const acc = app.account;
  if (!acc?.features.accounts) return null;
  if (!acc.user) {
    return card('Saved profiles',
      h('p', { class: 'muted', text: 'Sign in with GitHub to save profiles on this server and open them on any device.' }),
      h('div', {}, h('a', { class: 'btn btn-outline btn-sm', href: signInUrl(app, 'settings') }, icon('github'), ' Sign in with GitHub')));
  }
  const list = h('div', { class: 'stack' }, h('div', { class: 'panel-loading' }, icon('loader-circle', 'icon spin'), 'Loading…'));
  const name = h('input', { type: 'text', maxlength: 80, placeholder: 'Profile name, e.g. "Main profile"', 'aria-label': 'Name for the saved profile' });
  const refresh = () => api(app, 'profiles.php').then(({ items, limit }) => {
    if (!items.length) { list.replaceChildren(h('div', { class: 'empty', text: 'No saved profiles yet.' })); return; }
    list.replaceChildren(h('p', { class: 'help muted', text: `${items.length} of ${limit} used.` }), ...items.map(p => h('div', { class: 'saved-row' },
      h('div', { class: 'grow' }, h('strong', { text: p.name }), h('div', { class: 'muted small', text: 'Saved ' + new Date(p.updated_at).toLocaleString() })),
      button('Open', { cls: 'btn btn-outline btn-sm', onClick: async () => {
        try {
          const d = await api(app, 'profiles.php?id=' + p.id);
          app.store.replace(d.state);
          app.currentSaved = { id: p.id, name: p.name };
          toast(`Opened "${p.name}".`, 'success', { action: { label: 'Undo', fn: () => app.store.undo() } });
        } catch (e) { toast(e.message, 'error'); }
      } }),
      button('Update', { cls: 'btn btn-ghost btn-sm', title: 'Overwrite with the current profile', onClick: () => save(p.id, p.name) }),
      button('', { cls: 'btn btn-ghost btn-sm btn-icon btn-danger', icon: 'trash-2', ariaLabel: `Delete ${p.name}`, onClick: async () => {
        try { await api(app, 'profiles.php', { method: 'POST', body: { action: 'delete', id: p.id } }); toast('Deleted.', 'info'); refresh(); } catch (e) { toast(e.message, 'error'); }
      } }))));
  }, e => list.replaceChildren(h('p', { class: 'muted', text: e.message })));
  const save = async (id = null, existingName = '') => {
    try {
      const r = await api(app, 'profiles.php', { method: 'POST', body: { id, name: existingName || name.value.trim() || 'My profile', state: app.store.state } });
      toast(`Saved "${r.name}".`);
      name.value = '';
      refresh();
    } catch (e) { toast(e.message, 'error'); }
  };
  refresh();
  return card('Saved profiles',
    h('p', { class: 'help muted', text: 'Stored on this server under your GitHub account. Only you can see them.' }),
    h('div', { class: 'row-flex' }, h('div', { class: 'grow-flex' }, name), button('Save current profile', { cls: 'btn btn-primary btn-sm', icon: 'upload', onClick: () => save() })),
    list);
}

/* ---------- AI suggestions ---------- */

/**
 * A "Suggest" button for a text field. `apply(text)` writes the chosen
 * suggestion; `context()` returns what the model may use.
 */
export function aiSuggest(app, field, { apply, context }) {
  const acc = app.account;
  if (!acc?.features.ai) return null;
  const out = h('div', { class: 'suggestions ai-out', 'aria-live': 'polite' });
  const tone = h('select', { class: 'auto-width ai-tone', 'aria-label': 'Tone' }, ['friendly', 'professional', 'concise', 'playful'].map(t => h('option', { value: t, text: t[0].toUpperCase() + t.slice(1) })));
  const btn = button('Suggest with AI', { cls: 'btn btn-ghost btn-sm', icon: 'wand-sparkles', onClick: async () => {
    if (acc.features.ai_requires_sign_in && !acc.user) { location.href = signInUrl(app, app.current); return; }
    btn.disabled = true;
    out.replaceChildren(h('span', { class: 'muted small' }, icon('loader-circle', 'icon icon-sm spin'), ' Thinking…'));
    try {
      const { suggestions } = await api(app, 'ai-suggest.php', { method: 'POST', body: { field, context: { ...context(), tone: tone.value } } });
      out.replaceChildren(...suggestions.map(s => h('button', { type: 'button', class: 'ai-pick', text: s, title: 'Use this text', on: { click: () => { apply(s); out.replaceChildren(); toast('Suggestion applied — edit it to make it yours.', 'success', { action: { label: 'Undo', fn: () => app.store.undo() } }); } } })));
    } catch (e) {
      out.replaceChildren(h('span', { class: 'muted small', text: e.message }));
    } finally {
      btn.disabled = false;
    }
  } });
  return h('div', { class: 'ai-box' }, h('div', { class: 'row-flex' }, btn, tone, h('span', { class: 'muted small', text: 'Suggestions can be wrong — always review them.' })), out);
}
