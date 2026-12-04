/* Runs before first paint to avoid a theme flash. Kept tiny and synchronous. */
(function () {
  var t = null;
  try { t = localStorage.getItem('gps:theme'); } catch (e) { /* storage blocked */ }
  if (t !== 'light' && t !== 'dark') {
    t = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  document.documentElement.setAttribute('data-theme', t);
})();
