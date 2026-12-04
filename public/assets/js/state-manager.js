/**
 * Editor state store: path-based get/set, undo/redo history, change
 * subscriptions and debounced autosave to localStorage.
 *
 * Event reasons:
 *   'edit'     – a control changed one value (panels keep their DOM)
 *   'replace'  – state replaced wholesale (import, template, reset, GitHub fill) → panels re-render
 *   'history'  – undo/redo → panels re-render
 *   'structure'– list add/remove/reorder → open panel re-renders
 */
const HISTORY_LIMIT = 100;
const COALESCE_MS = 1000;

export class Store {
  constructor({ key, initial, sanitize }) {
    this.key = key;
    this.sanitize = sanitize;
    this.undoStack = [];
    this.redoStack = [];
    this.listeners = new Set();
    this.last = { key: null, t: 0 };
    this.storageOk = true;
    this.restored = false;
    this.state = initial;
    const saved = this.readStorage();
    if (saved) {
      this.state = sanitize(saved);
      this.restored = true;
    }
    this.saveSoon = debounce(() => this.save(), 400);
  }

  get(path) {
    return getIn(this.state, path);
  }

  set(path, value, opts = {}) {
    if (getIn(this.state, path) === value) return;
    this.mutate(s => setIn(s, path, value), { ...opts, path });
  }

  /** Mutate in place via fn(state). History is captured before the change. */
  mutate(fn, { coalesce = null, path = null, reason = 'edit' } = {}) {
    const now = Date.now();
    const merge = coalesce && this.last.key === coalesce && now - this.last.t < COALESCE_MS;
    if (!merge) this.pushUndo(JSON.stringify(this.state));
    this.last = { key: coalesce, t: now };
    this.redoStack.length = 0;
    fn(this.state);
    this.emit({ reason, path });
  }

  replace(next, reason = 'replace') {
    this.pushUndo(JSON.stringify(this.state));
    this.redoStack.length = 0;
    this.last = { key: null, t: 0 };
    this.state = this.sanitize(next);
    this.emit({ reason });
  }

  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(JSON.stringify(this.state));
    this.state = JSON.parse(this.undoStack.pop());
    this.last = { key: null, t: 0 };
    this.emit({ reason: 'history' });
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(JSON.stringify(this.state));
    this.state = JSON.parse(this.redoStack.pop());
    this.last = { key: null, t: 0 };
    this.emit({ reason: 'history' });
    return true;
  }

  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(evt) {
    this.saveSoon();
    for (const fn of this.listeners) {
      try { fn(evt); } catch (e) { console.error(e); }
    }
  }

  pushUndo(snapshot) {
    this.undoStack.push(snapshot);
    if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
  }

  readStorage() {
    try {
      const raw = localStorage.getItem(this.key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  save() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.state));
      this.storageOk = true;
    } catch (e) {
      if (this.storageOk) this.emit({ reason: 'storage-error', error: e });
      this.storageOk = false;
    }
  }

  clearStorage() {
    try { localStorage.removeItem(this.key); } catch { /* ignore */ }
  }
}

export function getIn(obj, path) {
  const parts = Array.isArray(path) ? path : String(path).split('.');
  let cur = obj;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur;
}

export function setIn(obj, path, value) {
  const parts = Array.isArray(path) ? path : String(path).split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (p === '__proto__' || p === 'constructor' || p === 'prototype') return;
    if (cur[p] == null || typeof cur[p] !== 'object') cur[p] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    cur = cur[p];
  }
  const last = parts[parts.length - 1];
  if (last === '__proto__' || last === 'constructor' || last === 'prototype') return;
  cur[last] = value;
}

function debounce(fn, ms) {
  let t;
  return () => { clearTimeout(t); t = setTimeout(fn, ms); };
}
