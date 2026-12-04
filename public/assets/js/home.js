/** Homepage: colour the demo chips (CSP disallows inline style attributes). */
function luminance(hex) {
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Darken a brand colour just enough for white text to reach WCAG AA (4.5:1). */
function readable(hex) {
  let [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  for (let i = 0; i < 40; i++) {
    const h = [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
    if (1.05 / (luminance(h) + 0.05) >= 4.5) return '#' + h;
    [r, g, b] = [r, g, b].map(v => Math.max(0, Math.round(v * 0.92)));
  }
  return '#333333';
}
document.querySelectorAll('[data-chip]').forEach(el => {
  const c = el.getAttribute('data-chip');
  if (/^#[0-9a-f]{6}$/i.test(c)) el.style.background = readable(c.slice(1));
});
