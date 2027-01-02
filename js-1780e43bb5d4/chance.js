// How likely one plan is to really score more than another, luck included.
// Each player's score in a week swings around its forecast. Plans that share players share that luck, so only the differences count.
const SWING = { base: 1.75, slope: 0.45 };   // measured on 14,755 player gameweeks from both seasons
export const swing = (points, s = SWING) => (points > 0 ? s.base + s.slope * points : 0);

function parts(plan) {
  const made = new Map(), add = (gw, i, n) => made.set(`${gw}|${i}`, (made.get(`${gw}|${i}`) || 0) + n);
  for (const w of plan.weeks) {
    for (const i of w.eleven.starters) add(w.gw, i, 1);
    add(w.gw, w.eleven.captain, w.chip === '3xc' ? 2 : 1);
    if (w.chip === 'bboost') for (const i of w.eleven.bench) add(w.gw, i, 1);
  }
  return made;
}
const paid = (plan) => plan.weeks.reduce((sum, w) => sum + 4 * (w.paid || 0), 0);

// Area under the bell curve up to z.
function below(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), tail = 0.3989423 * Math.exp((-z * z) / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - tail : tail;
}

export function difference(a, b, players, s) {
  const mine = parts(a), other = parts(b);
  let mean = paid(b) - paid(a), spread = 0;
  for (const key of new Set([...mine.keys(), ...other.keys()])) {
    const n = (mine.get(key) || 0) - (other.get(key) || 0), [gw, i] = key.split('|').map(Number), p = players.get(i)?.points[gw] || 0;
    mean += n * p; spread += (n * swing(p, s)) ** 2;
  }
  return { mean, spread: Math.sqrt(spread) };
}
export function chance(a, b, players, s) {
  const d = difference(a, b, players, s);
  return d.spread ? below(d.mean / d.spread) : 0.5;
}
