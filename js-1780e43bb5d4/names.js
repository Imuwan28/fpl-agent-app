// Finds the player a typed name means, with room for spelling mistakes.
export const words = (text) => text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/ø/gi, 'o').replace(/đ/gi, 'd').replace(/ł/gi, 'l').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function apart(a, b) {                                          // How many letters differ, counting two swapped letters as one.
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

// The players in `pool` that the typed name could mean: exact names first, then parts of names, then near spellings.
export function find(typed, pool, teams) {
  let parts = words(typed).split(' ').filter(Boolean);
  const codes = Object.fromEntries(Object.entries(teams).map(([id, code]) => [code.toLowerCase(), Number(id)])), club = parts.length > 1 && parts.map((p) => codes[p]).find(Boolean);
  if (club) { pool = pool.filter((p) => p.team === club); parts = parts.filter((p) => codes[p] !== club); }
  const text = parts.join(' ');
  if (text.length < 2) return [];
  const all = (p) => [...words(p.name).split(' '), ...words(p.full || '').split(' ')];
  const ways = [(p) => words(p.name) === text, (p) => parts.every((t) => all(p).includes(t)), (p) => text.length > 2 && parts.every((t) => all(p).some((n) => n.startsWith(t)))];
  for (const way of ways) { const hit = pool.filter(way); if (hit.length) return hit; }
  if (text.length < 4) return [];
  const near = pool.map((p) => [Math.min(apart(text, words(p.name)), ...(parts.length === 1 ? all(p).filter((n) => n.length > 3).map((n) => apart(text, n)) : [])), p]);
  const best = Math.min(...near.map(([d]) => d));
  return best <= Math.max(1, Math.floor(text.length / 4)) ? near.filter(([d]) => d === best).map(([, p]) => p) : [];
}
