// Two longer views: the best weeks for the second set of chips, and how to catch or hold off one rival.
import { specialWeeks } from './advice.js';
import { bestEleven } from './planner.js';

// Expected points in any week left, near or far.
export function pointsIn(p, gw, forecast) {
  if (p.points[gw] != null) return p.points[gw];
  const k = (forecast.later || []).indexOf(gw);
  return k < 0 ? 0 : p.far?.[k] || 0;
}

// What the 2026/27 cup dates are expected to do, from fixture experts in December 2026. Confirmed fixtures always win over this.
const EXPECTED = { season: '2026-2027', doubles: [32, 35, 36], blanks: [
  { gw: 30, clubs: ['EVE', 'MCI', 'LIV', 'CRY'], text: 'Gameweek 30: the EFL Cup final is that weekend, so about four clubs should not play. The finalists come from Everton or Man City, and Liverpool or Crystal Palace.' },
  { gw: 33, clubs: [], text: 'Gameweek 33: the FA Cup semi-finals are that weekend, so some clubs should not play. We will know which in April.' }] };
const expected = (forecast) => (forecast.season === EXPECTED.season ? EXPECTED : { doubles: [], blanks: [] });

// Blanks still to be confirmed, with the owner's players who could miss them, opponents included.
export function atRisk(ids, forecast, players) {
  const sure = new Set(specialWeeks(forecast).filter((s) => s.none.length).map((s) => s.gw)), e = expected(forecast);
  const list = e.blanks.filter((b) => b.gw >= forecast.gw && !sure.has(b.gw)).map((b) => {
    const teams = new Set((forecast.fixtures[b.gw] || []).filter((m) => m.some((t) => b.clubs.includes(forecast.teams[t]))).flat());
    return { gw: b.gw, text: b.text, mine: ids.filter((i) => teams.has(players.get(i).team)) };
  });
  const doubles = specialWeeks(forecast).some((s) => s.twice.length) ? [] : e.doubles.filter((g) => g >= forecast.gw);
  if (doubles.length) list.push({ gw: doubles[0], text: `The moved matches usually come back as double gameweeks, most likely in ${doubles.join(', ').replace(/, (\d+)$/, ' or $1')}.`, mine: [] });
  return list;
}

// When to play the second set. A week is named only when its double or blank is confirmed; until then the chip is held.
export function chipWeeks(ids, left, forecast, players) {
  const special = specialWeeks(forecast).filter((s) => s.gw >= 20), e = expected(forecast), late = (list) => list.filter((g) => g >= forecast.gw), or = (list) => list.join(', ').replace(/, (\d+)$/, ' or $1');
  const week = (gw) => {
    const at = new Map(ids.map((i) => { const p = players.get(i); return [i, { ...p, points: { [gw]: pointsIn(p, gw, forecast) } }]; })), x = bestEleven(ids, gw, at);
    return { gw, eleven: x.points, captain: x.captain, '3xc': at.get(x.captain).points[gw], bboost: x.bench.reduce((sum, i) => sum + at.get(i).points[gw], 0) };
  };
  const doubles = special.filter((s) => s.twice.length).map((s) => week(s.gw)), blanks = special.filter((s) => s.none.length >= 2).map((s) => ({ ...week(s.gw), miss: ids.filter((i) => s.none.includes(players.get(i).team)).length }));
  const best = (list, key) => [...list].sort((a, b) => b[key] - a[key] || a.gw - b.gw)[0], picks = [], hoped = or(late(e.doubles)), free = late(e.blanks.map((b) => b.gw));
  const triple = left.includes('3xc') ? best(doubles, '3xc') : null, boost = left.includes('bboost') ? best(doubles.filter((d) => d !== triple), 'bboost') : null;
  const wait = `Wait for a double gameweek${hoped ? `, most likely ${hoped}` : ''}`;
  if (left.includes('wildcard')) {
    const target = boost?.gw || (doubles.length ? doubles[0].gw : null);
    picks.push({ chip: 'wildcard', gw: target ? Math.max(20, forecast.gw, target - 1) : null, why: target ? `Just before the Gameweek ${target} double, to fill your team with clubs that play twice` : `Use it just before the first big double gameweek${late(e.doubles).length ? `, around ${late(e.doubles)[0] - 1}` : ''}, or earlier if injuries pile up` });
  }
  if (left.includes('bboost')) picks.push({ chip: 'bboost', gw: boost?.gw || null, why: boost ? `Double gameweek. Your bench now is worth about ${boost.bboost.toFixed(1)} points` : wait });
  if (left.includes('3xc')) picks.push({ chip: '3xc', gw: triple?.gw || null, why: triple ? `Double gameweek. ${players.get(triple.captain).name} is worth about ${triple['3xc'].toFixed(1)} more` : wait });
  if (left.includes('freehit')) {
    const gap = best(blanks, 'miss');
    picks.push({ chip: 'freehit', gw: gap?.miss >= 4 ? gap.gw : null, why: gap?.miss >= 4 ? `${gap.miss} of your players do not play` : `Keep it for a week when many of your players do not play${free.length ? `, most likely ${or(free)}` : ''}` });
  }
  return { picks: picks.sort((a, b) => (a.gw || 99) - (b.gw || 99)), special };
}

// Behind: players the rival does not have. Ahead: players the rival has and you do not, so that they cannot gain on you.
export function againstRival(team, rival, gw, players) {
  const theirs = rival.ids.filter((i) => players.has(i)), mine = team.ids, weeks = Object.keys(players.get(mine[0]).points).map(Number);
  const chase = !(team.points != null && rival.points != null && team.points > rival.points);
  const total = (p) => weeks.reduce((s, g) => s + (p.points[g] || 0), 0), squad = (ids) => weeks.reduce((s, g) => s + bestEleven(ids, g, players).points, 0);
  const wanted = [...players.values()].filter((p) => !mine.includes(p.id) && theirs.includes(p.id) !== chase && p.status === 'a' && p.start >= 0.7);
  const before = squad(mine), found = [];
  for (const pos of [1, 2, 3, 4]) {
    const top = wanted.filter((p) => p.pos === pos).sort((a, b) => total(b) - total(a)).slice(0, 12);
    for (const out of mine.filter((i) => players.get(i).pos === pos)) {
      const cash = team.bank + (team.sell?.[out] ?? players.get(out).price), rest = mine.filter((i) => i !== out);
      for (const p of top) {
        if (p.price > cash + 0.001 || rest.filter((i) => players.get(i).team === p.team).length >= 3) continue;
        found.push({ out, into: p.id, gain: squad([...rest, p.id]) - before });
      }
    }
  }
  const moves = [], used = new Set();
  for (const m of found.sort((a, b) => b.gain - a.gain)) if (m.gain > 0 && !used.has(m.into) && !used.has(m.out) && moves.length < 3) { moves.push(m); used.add(m.into); used.add(m.out); }
  const point = (i) => players.get(i).points[gw] || 0, after = chase && moves.length ? mine.map((i) => (i === moves[0].out ? moves[0].into : i)) : mine, my = bestEleven(after, gw, players), cap = theirs.length >= 11 ? theirs.slice().sort((a, b) => point(b) - point(a))[0] : null;
  const other = my.starters.filter((i) => i !== cap).sort((a, b) => point(b) - point(a))[0];
  return { chase, moves, theirCaptain: cap, captain: chase ? other : my.starters.includes(cap) ? cap : my.captain, cost: chase ? point(my.captain) - point(other) : 0 };
}
