// The Overseer: written rules that look over the planner's own plans the way a careful friend would. It runs without any AI or chat.
// It hears everyone before it speaks, so it starts without a vote and has to earn one (see `earned`).
export const SURE = 0.7, TIE = 0.5, WORTH = 1, WEEKS = 10, APART = 3;
const WHOLE = ['wildcard', 'freehit'], EARLY = 2;
const percent = (n) => `${Math.round(n * 100)}%`;

// Why a transfer should wait, or an empty list. team.moves holds [gameweek, out, in].
function against(week, players, gw, team) {
  const name = (i) => players.get(i).name, lately = (k, i) => (team.moves || []).some((m) => m[k] === i && gw - m[0] <= EARLY && gw - m[0] >= 0);
  return [
    ...week.into.filter((i) => (players.get(i).start ?? 1) < SURE).map((i) => `${name(i)} is only ${percent(players.get(i).start)} likely to start`),
    ...week.into.filter((i) => lately(1, i)).map((i) => `you sold ${name(i)} only recently`),
    ...week.out.filter((i) => lately(2, i) && players.get(i).status === 'a').map((i) => `you bought ${name(i)} only recently and he is fit`)];
}

// { gw, captain, moves, chip, why } from the planner's plans, best first. moves is null when the whole team changes.
export function oversee(made, players, gw, team = {}, chips = []) {
  const best = made[0], name = (i) => players.get(i).name, why = [], whole = WHOLE.includes(best.weeks[0].chip);
  let pick = best;
  if (!whole) {
    const waiting = made.find((p) => !p.weeks[0].into.length && !p.weeks[0].chip), doubts = against(best.weeks[0], players, gw, team);
    if (doubts.length) {
      pick = made.find((p) => !WHOLE.includes(p.weeks[0].chip) && !against(p.weeks[0], players, gw, team).length) || best;
      if (pick !== best) why.push(`${doubts[0][0].toUpperCase()}${doubts[0].slice(1)}.`);
    }
    if (waiting && pick !== waiting && pick.weeks[0].into.length && !pick.weeks[0].chip && (team.free ?? 1) < 5 && pick.value - waiting.value < WORTH) {
      why.push(`The best transfer gains only ${Math.max(0, pick.value - waiting.value).toFixed(1)} points over ${pick.weeks.length} weeks, so save it.`);
      pick = waiting;
    }
  }
  const week = pick.weeks[0], at = (i) => players.get(i).points[gw] || 0, safe = week.eleven.starters.filter((i) => (players.get(i).start ?? 1) >= SURE);
  const race = (safe.length ? safe : week.eleven.starters).slice().sort((a, b) => at(b) - at(a) || a - b), close = race.filter((i) => at(race[0]) - at(i) < TIE);
  const captain = close.reduce((a, b) => ((players.get(b).own || 0) > (players.get(a).own || 0) ? b : a));
  if (captain !== race[0]) why.push(`${name(captain)} and ${name(race[0])} are nearly equal, and more managers own ${name(captain)}, so ${name(captain)} is the safer captain.`);
  const lost = chips.filter(([c, , last]) => last === gw && c !== week.chip).map(([c]) => c);
  return { gw, captain, moves: whole ? null : week.out.map((out, k) => [out, week.into[k]]), chip: week.chip || null, why, lost };
}

// Its picks against Gaffer's, for gameweeks that are over. Each side is its captain's points plus what its transfers gained that week.
export function rivalry(log, past) {
  return Object.entries(log || {}).filter(([gw, e]) => e.overseer && e.advised && past[gw]).map(([gw, { overseer: o, advised, nothing }]) => {
    const got = (i) => past[gw][i]?.[0] || 0, sum = (ids) => ids.reduce((n, i) => n + got(i), 0), all = (t) => [...t.starters, ...t.bench];
    const whole = WHOLE.includes(advised.chip) || !o.moves || !nothing, into = whole ? [] : all(advised).filter((i) => !all(nothing).includes(i)), out = whole ? [] : all(nothing).filter((i) => !all(advised).includes(i));
    const its = whole ? [] : o.moves, key = (list) => [...list].sort((a, b) => a - b).join();
    return { gw: Number(gw), its: got(o.captain) + sum(its.map((m) => m[1])) - sum(its.map((m) => m[0])), ours: got(advised.captain) + sum(into) - sum(out),
      apart: o.captain !== advised.captain || key(its.map((m) => m[1])) !== key(into) };
  }).sort((a, b) => b.gw - a.gw);
}
// It votes only after enough gameweeks, with real disagreements among them, and only while its picks have scored more than Gaffer's.
export function earned(log, past) {
  const rows = rivalry(log, past), its = rows.reduce((n, r) => n + r.its, 0), ours = rows.reduce((n, r) => n + r.ours, 0), apart = rows.filter((r) => r.apart).length;
  return { weeks: rows.length, apart, its, ours, vote: rows.length >= WEEKS && apart >= APART && its > ours };
}

export function overseerLines(o, players, gw, chipNames) {
  if (o?.gw !== gw || !players.has(o.captain)) return [];
  const name = (i) => players.get(i).name, move = o.moves && (o.moves.length ? o.moves.map(([out, into]) => `buy ${name(into)} for ${name(out)}`).join(' and ') : 'make no transfer');
  const does = [move, o.chip && !o.own ? `play ${chipNames[o.chip]}` : null, `captain ${name(o.captain)}`].filter(Boolean), last = does.pop();
  return [`The Overseer (${o.vote ? 'has a vote' : 'no vote yet'}) would ${does.length ? `${does.join(', ')} and ` : ''}${last}.${o.why.length ? ` ${o.why.join(' ')}` : o.own ? '' : ' It sees nothing against Gaffer\'s plan.'}`,
    ...o.lost.map((c) => `Your ${chipNames[c]} expires after this gameweek. Use it or lose it.`)];
}
