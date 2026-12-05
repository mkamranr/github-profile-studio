/*
 * Interface translation. Classic script (not a module) placed at the end of
 * <body> so server-rendered text is translated before first paint.
 *
 * The dictionary for the current language is embedded by PHP as
 *   <script type="application/json" id="gps-i18n">{ "lang", "strings": {English: Translation}, "patterns": {...} }</script>
 * English is the source language, so with no dictionary this script does nothing.
 *
 * Text inside the README preview, the Markdown source, form values, code and
 * anything marked data-no-i18n is never translated.
 */
(function () {
  var el = document.getElementById('gps-i18n');
  var dict = null;
  try { dict = el ? JSON.parse(el.textContent) : null; } catch (e) { dict = null; }
  if (!dict || !dict.strings) return;

  var strings = dict.strings;
  // Patterns: "Selected ({n})" style keys with {placeholders}.
  var patterns = [];
  Object.keys(dict.patterns || {}).forEach(function (key) {
    var names = [];
    var re = key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{(\w+)\\?\}/g, function (m, name) { names.push(name); return '(.+?)'; });
    patterns.push({ re: new RegExp('^' + re + '$'), names: names, out: dict.patterns[key] });
  });

  var SKIP = 'script,style,textarea,pre,code,svg,[data-no-i18n],.markdown-body,#md-source,.tech-chip,.repo-row .grow';
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

  function tr(text) {
    var t = text.trim();
    if (!t || t.length > 600) return null;
    if (Object.prototype.hasOwnProperty.call(strings, t)) return text.replace(t, strings[t]);
    for (var i = 0; i < patterns.length; i++) {
      var m = t.match(patterns[i].re);
      if (m) {
        var p = patterns[i];
        // Placeholder values are translated too when they are known strings (e.g. "Fix: {x}").
        var out = p.out.replace(/\{(\w+)\}/g, function (all, name) {
          var idx = p.names.indexOf(name);
          if (idx < 0) return all;
          var v = m[idx + 1];
          return Object.prototype.hasOwnProperty.call(strings, v) ? strings[v] : v;
        });
        return text.replace(t, out);
      }
    }
    return null;
  }

  function skipped(node) {
    var e = node.nodeType === 1 ? node : node.parentElement;
    return !e || !!e.closest(SKIP);
  }

  function translate(root) {
    if (root.nodeType === 3) {
      if (!skipped(root)) { var r = tr(root.nodeValue); if (r !== null && r !== root.nodeValue) root.nodeValue = r; }
      return;
    }
    if (root.nodeType !== 1 || skipped(root)) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { return skipped(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; },
    });
    var n;
    while ((n = walker.nextNode())) {
      var r2 = tr(n.nodeValue);
      if (r2 !== null && r2 !== n.nodeValue) n.nodeValue = r2;
    }
    var withAttrs = root.querySelectorAll('[placeholder],[title],[aria-label],[alt]');
    var list = [root].concat(Array.prototype.slice.call(withAttrs));
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.closest && e.closest('[data-no-i18n],.markdown-body')) continue;
      for (var a = 0; a < ATTRS.length; a++) {
        var v = e.getAttribute && e.getAttribute(ATTRS[a]);
        if (v) { var t2 = tr(v); if (t2 !== null && t2 !== v) e.setAttribute(ATTRS[a], t2); }
      }
    }
  }

  translate(document.body);
  document.title = tr(document.title) || document.title;

  // Editor panels, toasts and dialogs are rendered later: translate them as they appear.
  new MutationObserver(function (records) {
    for (var i = 0; i < records.length; i++) {
      var added = records[i].addedNodes;
      for (var j = 0; j < added.length; j++) translate(added[j]);
    }
  }).observe(document.body, { childList: true, subtree: true });

  window.GPS_I18N = { lang: dict.lang, t: function (s) { return tr(s) || s; } };
})();
