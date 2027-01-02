// What the owner's own season teaches: transfers, patience, bench, hits and chips. Judged only on what happened afterwards.
import { CHIPS } from './advice.js';
const AFTER = 4, SOON = 2;
const got = (past, i, gw) => past[gw]?.[i]?.[0] || 0;

// Each ordinary transfer with what both players scored in the four gameweeks after it. Transfers with fewer than three behind them wait.
export function judged(team, past) {
  const last = Math.max(0, ...Object.keys(past).map(Number)), special = new Set((team.chips || []).filter(([, c]) => c === 'wildcard' || c === 'freehit').map(([g]) => g));
  return (team.moves || []).filter(([gw]) => !special.has(gw) && last - gw >= 2).map(([gw, out, into]) => {
    let gain = 0;
    for (let g = gw; g <= Math.min(last, gw + AFTER - 1); g++) gain += got(past, into, g) - got(past, out, g);
    return { gw, out, into, gain };
  });
}
// Players sold within two gameweeks of being bought.
export function hasty(team) {
  const special = new Set((team.chips || []).filter(([, c]) => c === 'freehit').map(([g]) => g)), bought = new Map(), found = [];
  for (const [gw, out, into] of team.moves || []) {
    if (special.has(gw)) continue;
    if (bought.has(out) && gw - bought.get(out) <= SOON && gw > bought.get(out)) found.push({ id: out, from: bought.get(out), to: gw });
    bought.delete(out); bought.set(into, gw);
  }
  return found;
}
export const boughtAt = (team, id) => [...(team?.moves || [])].reverse().find(([, , into]) => into === id)?.[0] ?? null;

// [{ good: true, false or null, text }], or nothing when the season is not known yet.
export function lessons(team, past, averages, name) {
  if (!team?.moves || !team.weeks?.length) return [];
  const out = [], moves = judged(team, past), sum = (l) => l.reduce((a, b) => a + b, 0), signed = (n) => `${n > 0 ? '+' : ''}${n}`;
  if (moves.length) {
    const total = sum(moves.map((m) => m.gain)), hits = sum(team.weeks.map((w) => w[3])), won = moves.filter((m) => m.gain > 0).length, best = moves.reduce((a, b) => (b.gain > a.gain ? b : a)), worst = moves.reduce((a, b) => (b.gain < a.gain ? b : a));
    out.push({ good: total - hits > 0, text: `Your transfers: ${won} of ${moves.length} did better than the player sold, ${signed(total)} points in all over the four gameweeks after each${hits ? `, before ${hits} points paid for extra ones` : ''}.` });
    if (best.gain > 0) out.push({ good: true, text: `Best move: ${name(best.into)} for ${name(best.out)} in Gameweek ${best.gw}, ${signed(best.gain)}.` });
    if (worst.gain < 0) out.push({ good: false, text: `Worst move: ${name(worst.into)} for ${name(worst.out)} in Gameweek ${worst.gw}, ${signed(worst.gain)}.` });
  }
  const quick = hasty(team);
  if (quick.length > 1) out.push({ good: false, text: `Patience: ${quick.length} times you sold a player within two gameweeks of buying them (${[...new Set(quick.map((q) => name(q.id)))].join(', ')}). Each one used up a transfer.` });
  const bench = sum(team.weeks.map((w) => w[2])), most = team.weeks.reduce((a, b) => (b[2] > a[2] ? b : a));
  if (bench) out.push({ good: bench / team.weeks.length < 5, text: `Bench: ${bench} points left there in ${team.weeks.length} gameweeks, ${most[2]} of them in Gameweek ${most[0]}.` });
  for (const [gw, chip] of team.chips || []) {
    const week = team.weeks.find((w) => w[0] === gw), usual = averages?.[gw];
    if (!week || !usual) continue;
    out.push({ good: null, text: `${CHIPS[chip] || chip} in Gameweek ${gw}: ${week[1]} points when the average manager had ${usual}.` });
  }
  return out;
}
