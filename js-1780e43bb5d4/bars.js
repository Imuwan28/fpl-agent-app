// Small charts drawn as plain shapes. Bars start at zero, and every number is also written or in a table.
const safe = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// One line for each name, longest bar = highest number. The first is the one that matters.
export function lines(rows) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return `<dl class="bars">${rows.map((r, i) => `<div${i ? '' : ' class="lead"'}><dt>${safe(r.name)}</dt><dd><svg viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true"><rect width="${(Math.max(0, r.value) / top * 100).toFixed(1)}" height="14" rx="1.5"/></svg><b class="num">${safe(r.value)}</b></dd></div>`).join('')}</dl>`;
}
// Your points in each gameweek. Tap a column to read it.
export function season(weeks, chosen) {
  if (weeks.length < 2) return '';
  const top = Math.max(1, ...weeks.map((w) => w[1])), wide = 320 / weeks.length, now = weeks.find((w) => w[0] === chosen) || weeks.at(-1);
  return `<p class="picked"><strong>Gameweek ${now[0]}: ${now[1]} points</strong><span class="soft">${now[2] ? `Rank ${Number(now[2]).toLocaleString('en-GB')}` : ''}</span></p><div class="season">${weeks.map(([g, p]) => `<button data-act="week" data-id="${g}" aria-label="Gameweek ${g}: ${p} points"${g === now[0] ? ' aria-pressed="true"' : ''}><svg viewBox="0 0 ${wide.toFixed(1)} 100" preserveAspectRatio="none" aria-hidden="true"><rect x="1" y="${(100 - p / top * 100).toFixed(1)}" width="${(wide - 2).toFixed(1)}" height="${(p / top * 100).toFixed(1)}" rx="2"/></svg></button>`).join('')}</div><p class="ends soft"><span>Gameweek ${weeks[0][0]}</span><span>Gameweek ${weeks.at(-1)[0]}</span></p>`;
}
