import { bestEleven } from './planner.js';
// The council votes on the next gameweek, to show how sure to be. The plan uses the average in forecast.council.
// From Gameweek 18 forecast.voters holds the votes of brains that study different facts, so agreement says more. Without it the plan's brains vote.
export const BRAINS = [['Analyst', 'chances created, opponents and the whole plan'], ['Scout', 'who will start, and what such a starter is worth'], ['Learner', 'patterns it found in recent facts']];
const VOTERS = [BRAINS[0], ['Scout', 'who will play, and what they usually return'], ['Crowd', 'what other managers buy and sell, price and opponent']];
export const brains = (forecast) => (forecast.voters ? VOTERS : BRAINS);

// The three points for one player, in the order of `brains`, or null when the council has no view (no match, or two).
export function views(id, players, forecast) {
  const three = (forecast.voters || forecast.council)?.[id];
  if (!three || !players.has(id)) return null;
  const [starts, now] = players.get(id).told || [];               // Told that he starts, no voter gives less than that is worth. Told he is benched, none gives more.
  return now === undefined ? three : three.map((n) => (starts ? Math.max(n, now) : Math.min(n, now)));
}
// FPL Cat (fplcat.com) is an outside model. It votes on the captain and has a view on the line-up, for the next gameweek only. The plan never uses it.
export function catPoints(id, players, forecast) {
  const n = forecast.cat?.gw === forecast.gw ? forecast.cat.points[id] : undefined;
  if (n === undefined || !players.has(id)) return null;
  const [starts, now] = players.get(id).told || [];
  return now === undefined ? n : starts ? Math.max(n, now) : Math.min(n, now);
}
// The changes it would make to this eleven: [[start, instead of]], the clearest first. Small differences are left out.
export function catLineup(eleven, players, forecast, least = 0.3) {
  const all = [...eleven.starters, ...eleven.bench], its = new Map(all.map((i) => [i, catPoints(i, players, forecast)]));
  if ([...its.values()].includes(null)) return [];
  const seen = new Map(all.map((i) => [i, { ...players.get(i), points: { [forecast.gw]: its.get(i) } }])), best = bestEleven(all, forecast.gw, seen).starters, by = (a, b) => its.get(b) - its.get(a);
  const start = best.filter((i) => !eleven.starters.includes(i)).sort(by), sit = eleven.starters.filter((i) => !best.includes(i)).sort((a, b) => by(b, a));
  const keeper = (i) => players.get(i).pos === 1, pairs = [true, false].flatMap((k) => { const off = sit.filter((i) => keeper(i) === k); return start.filter((i) => keeper(i) === k).map((i, n) => [i, off[n]]); });
  return pairs.filter(([a, b]) => b !== undefined && its.get(a) - its.get(b) >= least);
}
const called = (brain) => (brain === 'FPL Cat' ? brain : `The ${brain}`);
// The Adviser's opinion for this gameweek ({ gw, captain, moves, reason }), or null. It gives picks, not points.
const seat = (adviser, forecast) => (adviser?.gw === forecast.gw ? adviser : null);
// When the online job asks it: from a day before the deadline, again a few hours before, and never in the last minutes. The job uses these same times.
export const ASKED = { day: 26 * 3600e3, last: 4.5 * 3600e3, never: 45 * 60e3 };
// One line about its next vote. `voted`: 'yes', 'no', or 'old' when its vote no longer fits the owner's team.
export function nextVote(deadline, now, voted, when) {
  const end = Date.parse(deadline), left = end - now, at = (ms) => `${when(new Date(end - ms).toISOString())} Nairobi time`;
  if (left > ASKED.day) return `Votes from ${at(ASKED.day)}`;
  const did = voted === 'old' ? 'Its vote no longer fits your changed team. ' : '';
  if (left > ASKED.last) return voted === 'no' ? `Has not voted yet. Asked about once an hour, and again from ${at(ASKED.last)}` : `${did}Votes again from ${at(ASKED.last)}`;
  if (voted === 'yes') return '';
  return left > ASKED.never ? `${did || 'Has not voted yet. '}Its last chance is before ${at(ASKED.never)}` : did.trim() || 'No vote this gameweek';
}
// What is left of its opinion after the owner has changed the team: a transfer already made, or a captain already sold, is not shown as advice.
export function upToDate(adviser, ids) {
  if (!adviser?.moves) return adviser;
  const moves = adviser.moves.every(([out, into]) => ids.includes(out) && !ids.includes(into)) ? adviser.moves : null;
  const captain = ids.includes(adviser.captain) || moves?.some(([, into]) => into === adviser.captain) ? adviser.captain : null;
  return moves === adviser.moves && captain === adviser.captain ? adviser : moves?.length || captain ? { ...adviser, moves, captain, reason: '', first: null } : null;
}
// The Overseer looks over the council's shoulder. It is counted here only once its record has earned it a vote.
const voting = (o, forecast) => (o?.vote && o.gw === forecast.gw ? o : null);
export function onTransfer(out, into, players, forecast, adviser = null, several = false, overseer = null) {
  const a = views(into, players, forecast), b = views(out, players, forecast);
  if (!a || !b) return null;
  const votes = brains(forecast).map(([brain], k) => ({ brain, yes: a[k] > b[k], into: a[k], out: b[k] })), guest = seat(adviser, forecast), over = voting(overseer, forecast);
  // It names one transfer at most. When Gaffer advises several, it only votes on the one it spoke about.
  if (guest?.moves && (!several || !guest.moves.length || guest.moves.some(([o, x]) => o === out || x === into))) votes.push({ brain: 'Adviser', yes: guest.moves.some(([o, x]) => o === out && x === into) });
  if (over?.moves) votes.push({ brain: 'Overseer', yes: over.moves.some(([o, x]) => o === out && x === into) });
  return { votes, yes: votes.filter((v) => v.yes).length };
}
export function onCaptain(starters, captain, players, forecast, adviser = null, overseer = null) {
  const seen = starters.map((i) => [i, views(i, players, forecast)]).filter(([, v]) => v);
  if (!seen.some(([i]) => i === captain)) return null;
  const votes = brains(forecast).map(([brain], k) => { const pick = seen.reduce((x, y) => (y[1][k] > x[1][k] ? y : x))[0]; return { brain, pick, yes: pick === captain }; }), guest = seat(adviser, forecast), over = voting(overseer, forecast);
  if (guest?.captain && players.has(guest.captain)) votes.push({ brain: 'Adviser', pick: guest.captain, yes: guest.captain === captain });
  const cat = starters.map((i) => [i, catPoints(i, players, forecast)]).filter(([, n]) => n !== null);
  if (cat.some(([i]) => i === captain)) { const pick = cat.reduce((x, y) => (y[1] > x[1] ? y : x))[0]; votes.push({ brain: 'FPL Cat', pick, yes: pick === captain }); }
  if (over && players.has(over.captain)) votes.push({ brain: 'Overseer', pick: over.captain, yes: over.captain === captain });
  return { votes, yes: votes.filter((v) => v.yes).length };
}
export const verdict = (yes, of = 3) => (!yes ? 'None of them agree' : yes === of ? `All ${of} agree` : yes === 1 ? `Only 1 of ${of} agrees` : `${yes} of ${of} agree`);
// Whether hearing the others changed what it had chosen alone.
export function heard(a, players) {
  if (!a?.first) return '';
  const text = (x) => JSON.stringify([x.captain, x.moves]), name = (i) => players.get(i)?.name || 'a player who left', f = a.first;
  if (text(a) === text(f)) return ' It chose this alone and kept it after hearing the others.';
  return ` Alone, it had chosen ${[f.moves && (f.moves.length ? f.moves.map(([out, into]) => `${name(into)} for ${name(out)}`).join(', ') : 'no transfer'), `captain ${name(f.captain)}`].filter(Boolean).join(' and ')}. It changed its mind after hearing the others.`;
}
// What the Adviser would do, in words.
export function adviserLines(adviser, players, forecast) {
  const a = seat(adviser, forecast), name = (i) => players.get(i).name;
  if (!a) return [];
  const move = !a.moves ? null : !a.moves.length ? 'make no transfer' : a.moves.every((m) => m.every((i) => players.has(i))) ? a.moves.map(([out, into]) => `buy ${name(into)} for ${name(out)}`).join(' and ') : null;
  const does = [move, players.has(a.captain) ? `captain ${name(a.captain)}` : null].filter(Boolean);
  return does.length ? [`The Adviser (new) would ${does.join(' and ')}.${heard(a, players)}${a.reason ? ` Its reason: ${a.reason}` : ''}`] : [];
}

// Short lines for the Telegram reminder.
export function councilLines(moves, eleven, players, forecast, adviser = null, overseer = null) {
  const name = (i) => players.get(i).name, lines = [];
  for (const m of moves) { const v = onTransfer(m.out, m.into, players, forecast, adviser, moves.length > 1, overseer); if (v) lines.push(`Council on ${name(m.into)} for ${name(m.out)}, this gameweek: ${verdict(v.yes, v.votes.length).toLowerCase()}.`); }
  const c = onCaptain(eleven.starters, eleven.captain, players, forecast, adviser, overseer);
  if (c) lines.push(`Council on captain ${name(eleven.captain)}: ${verdict(c.yes, c.votes.length).toLowerCase()}.${c.yes === c.votes.length ? '' : ` ${c.votes.filter((v) => !v.yes).map((v) => `${called(v.brain)} prefers ${name(v.pick)}`).join('. ')}.`}`);
  const swaps = eleven.bench ? catLineup(eleven, players, forecast) : [];
  if (swaps.length) lines.push(`FPL Cat would start ${swaps.map(([a, b]) => `${name(a)} instead of ${name(b)}`).join(', and ')}.`);
  return [...lines, ...adviserLines(adviser, players, forecast)];
}

// The FPL Companion's opinion, pasted by the owner: { gw, captain, moves }. It is shown beside the council and has no vote.
export function opinionLines(view, team, players, forecast) {
  const name = (i) => players.get(i).name, one = (i) => (players.get(i).points[forecast.gw] || 0).toFixed(1), lines = [];
  if (view?.gw !== forecast.gw) return lines;
  if (view.moves && !view.moves.length) lines.push('The Companion would make no transfer.');
  for (const [out, into] of view.moves || []) {
    if (!players.has(out) || !players.has(into)) continue;
    const v = onTransfer(out, into, players, forecast);
    lines.push(`The Companion would buy ${name(into)} for ${name(out)}.${v ? ` In the council, ${v.yes} of 3 agree${v.yes === 1 ? 's' : ''} for this gameweek.` : ''}`);
  }
  if (view.captain && players.has(view.captain)) {
    const starters = team.ids.filter((i) => !team.bench.includes(i)), best = starters.reduce((a, b) => ((players.get(b).points[forecast.gw] || 0) > (players.get(a).points[forecast.gw] || 0) ? b : a));
    lines.push(`The Companion would captain ${name(view.captain)} (${one(view.captain)} points expected)${best === view.captain ? ', the same as the council.' : `. The council has ${name(best)} on ${one(best)}.`}`);
  }
  return lines;
}
// How its picks did, for gameweeks that are over: [{ gw, captain, ours, moves }], where moves is points gained by its transfer that week.
// The Premier League's Scout Selection and predicted line-ups, as far as they are about the owner's players and the advised ones.
export function scoutLines(ids, bought, players, forecast) {
  const s = forecast.scout, name = (i) => players.get(i).name, lines = [], list = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]);
  if (s?.gw !== forecast.gw) return lines;
  if (s.team) {
    const mine = ids.filter((i) => s.team.includes(i) && !bought.includes(i)), captain = s.captain && players.has(s.captain) ? ` Its captain is ${name(s.captain)}.` : '';
    lines.push(`The Premier League's Scout Selection has ${mine.length ? `your ${list(mine.map(name))}` : 'none of your players'}.${captain}${bought.filter((i) => players.has(i)).map((i) => ` It ${s.team.includes(i) ? 'also has' : 'does not have'} ${name(i)}.`).join('')}`);
  }
  for (const i of [...bought, ...ids]) if (s.said?.[i] && players.has(i) && !lines.some((l) => l.includes(s.said[i]))) lines.push(`Predicted line-ups on ${name(i)}: "${s.said[i]}" (Premier League)`);
  return lines.slice(0, 5);
}
// What fpl.page's predicted line-ups say about these players.
export function lineupLines(ids, players, forecast) {
  const l = forecast.lineups, named = l?.gw === forecast.gw ? ids.filter((i) => l.in.includes(i) && players.has(i)).map((i) => players.get(i).name) : [];
  return named.length ? [`Predicted line-ups (fpl.page) expect ${named.length > 1 ? `${named.slice(0, -1).join(', ')} and ${named.at(-1)}` : named[0]} to come into the team.`] : [];
}
export function guestRecord(log, past, guest) {
  const got = (gw, i) => past[gw]?.[i]?.[0] || 0;
  return Object.entries(log || {}).filter(([gw, e]) => e[guest] && past[gw]).map(([gw, { [guest]: c, advised }]) => ({ gw: Number(gw), captain: c.captain ? got(gw, c.captain) : null, ours: advised?.captain ? got(gw, advised.captain) : null,
    moves: c.moves?.length ? c.moves.reduce((sum, [out, into]) => sum + got(gw, into) - got(gw, out), 0) : null })).sort((a, b) => b.gw - a.gw);
}
