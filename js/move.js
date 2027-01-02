// Movement: quick, only in answer to a tap, and off when the phone is set to reduce motion.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, SOFT = 'cubic-bezier(.2,.8,.2,1)';

// The bright pill under the menu glides to the open section.
export function pill(nav) {
  const mark = nav.querySelector('.pill'), on = nav.querySelector('[aria-current]');
  if (!mark || !on) return;
  mark.style.width = `${on.offsetWidth}px`;
  mark.style.transform = `translateX(${on.offsetLeft}px)`;
}
export function slide(view, way) {
  if (way && !calm()) view.animate([{ transform: `translateX(${way * 46}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: SOFT });
}
// Remember where each player stands, draw again, then let each one travel to the new place.
export function travel(view, draw) {
  const spots = () => [...view.querySelectorAll('.spot')], from = new Map(spots().map((s) => [s.dataset.id, s.getBoundingClientRect()]));
  draw();
  if (calm()) return;
  for (const s of spots()) {
    const a = from.get(s.dataset.id), b = s.getBoundingClientRect();
    if (!a || Math.abs(a.left - b.left) + Math.abs(a.top - b.top) < 4) continue;
    s.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`, zIndex: 2 }, { transform: 'none', zIndex: 2 }], { duration: 450, easing: SOFT });
  }
}
// A whole number inside a text counts up to itself. The text always ends exactly as it was written.
export function counted(text, part) {
  const m = /\d[\d,]*(\.\d+)?/.exec(text);
  if (!m || part >= 1) return text;
  const digits = m[1] ? m[1].length - 1 : 0, value = Number(m[0].replaceAll(',', '')) * part;
  return text.slice(0, m.index) + value.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits }) + text.slice(m.index + m[0].length);
}
export function countUp(view) {
  if (calm()) return;
  for (const el of view.querySelectorAll('[data-count]')) {
    const text = el.textContent, start = performance.now();
    const step = (now) => { const t = Math.min(1, (now - start) / 600); el.textContent = counted(text, 1 - (1 - t) ** 3); if (t < 1 && el.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}
// Pull a sheet down by its top to close it.
export function pullToClose(sheet) {
  let from = null, by = 0;
  sheet.addEventListener('touchstart', (e) => { from = sheet.scrollTop <= 0 && !e.target.closest('input, select, textarea') ? e.touches[0].clientY : null; by = 0; }, { passive: true });
  sheet.addEventListener('touchmove', (e) => { if (from === null) return; by = Math.max(0, e.touches[0].clientY - from); if (sheet.scrollTop > 0) by = 0; sheet.style.transform = by > 8 ? `translateY(${by}px)` : ''; }, { passive: true });
  const end = () => { if (from === null) return; from = null; sheet.style.transform = ''; if (by > 110) sheet.close(); };
  sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', () => { by = 0; end(); });
}
