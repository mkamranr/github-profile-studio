/**
 * Admin panel behaviour (CSP-safe, no inline handlers):
 *  - forms with data-confirm ask before submitting
 *  - data-bg swatches/tiles get their colour
 *  - colour pickers sync with their hex text field
 */
document.addEventListener('submit', e => {
  const msg = e.target.getAttribute('data-confirm');
  if (msg && !window.confirm(msg)) e.preventDefault();
});
document.querySelectorAll('[data-bg]').forEach(el => {
  const c = el.getAttribute('data-bg');
  if (!/^#[0-9a-f]{6}$/i.test(c)) return;
  el.style.background = c;
  el.style.color = textOn(c); // readable initials on bright brand colours
});

function textOn(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#000' : '#fff';
}
document.querySelectorAll('input[type=color][data-sync]').forEach(picker => {
  const text = document.getElementById(picker.dataset.sync);
  if (!text) return;
  picker.addEventListener('input', () => { text.value = picker.value.slice(1).toUpperCase(); });
  text.addEventListener('input', () => { if (/^#?[0-9a-f]{6}$/i.test(text.value)) picker.value = '#' + text.value.replace('#', ''); });
});
