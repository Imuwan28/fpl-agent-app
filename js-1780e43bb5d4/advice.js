// Turns plans into the facts the Advice and Rivals screens show.
import { chance } from './chance.js';
import { bestEleven, checkSquad } from './planner.js';

export const CHIPS = { wildcard: 'Wildcard', freehit: 'Free Hit', bboost: 'Bench Boost', '3xc': 'Triple Captain' };
const HOUR = 3600e3, CLOSE = 1;

// `made` is when the player news last changed and `checked` when we last looked.
export function dataAge(made, now, checked = null) {
  const hours = Math.floor((now - new Date(made)) / HOUR);
  if (!Number.isFinite(hours)) return { hours: null, firm: false, text: 'The age of the forecasts is unknown.' };
  const said = hours < 1 ? 'less than an hour' : hours < 48 ? `${hours} hour${hours === 1 ? '' : 's'}` : `${Math.floor(hours / 24)} days`;
  if (hours >= 72) return { hours, firm: false, text: `The player news is ${said} old. That is too old for firm advice.` };
  if (hours >= 36) return { hours, firm: true, old: true, text: `Careful: the player news is ${said} old.` };
  return { hours, firm: true, text: `Player news is ${said} old${checked ? `, checked ${ago(checked, now)}` : ''}.` };
}

const ago = (then, now) => { const h = Math.floor((now - new Date(then)) / HOUR); return h < 1 ? 'within the last hour' : `${h} hour${h === 1 ? '' : 's'} ago`; };

// The players, with the owner's own team news put in for the next gameweek: {id: true (starts) or false (benched)}.
// Tips sent in Telegram come from predicted line-ups, so they are taken as likely (sure: false), not certain. `told` lets the council's voters know.
const LIKELY = 0.85;
// The newest team news for this gameweek, whether marked in the app or sent in Telegram.
export const newestNews = (gw, ...all) => all.filter((n) => n?.gw === gw).sort((a, b) => (b.at || 0) - (a.at || 0))[0] || null;
// How often the owner's tips were right. Half a match or more counts as a start.
export function tipsRecord(log, past) {
  const all = Object.entries(log || {}).flatMap(([gw, e]) => (past[gw] ? Object.entries(e.tips || {}).map(([i, starts]) => ((past[gw][i]?.[1] || 0) >= 45) === starts) : []));
  return { right: all.filter(Boolean).length, all: all.length };
}
export function withNews(forecast, news) {
  const marks = news?.gw === forecast.gw ? news.marks : {};
  return new Map(forecast.players.map((p) => {
    const mark = marks[p.id];
    if (mark === undefined || !p.if) return [p.id, p];
    const start = news.sure === false ? (mark ? LIKELY : 1 - LIKELY) : mark ? 1 : 0, now = start * p.if[0] + (1 - start) * p.if[1];
    return [p.id, { ...p, start, told: [mark, now], points: { ...p.points, [forecast.gw]: now } }];
  }));
}
// "About 6 times in 10", never more certain than the sums allow.
export function oddsText(chance, than) {
  if (chance < 0.55) return `Counting luck, this and ${than} are close to a coin toss.`;
  return `Counting luck, this should beat ${than} about ${Math.min(9, Math.round(chance * 10))} times in 10.`;
}

// First set of chips ends at Gameweek 19. `used` is {first: [names], second: [names]}.
// FPL does not allow a Free Hit in two gameweeks running, so one in Gameweek 19 rules out 20.
export function chipsInHand(used, freeHitAt = 0) {
  const left = (half) => Object.keys(CHIPS).filter((c) => !(used?.[half] || []).includes(c));
  return [...left('first').map((c) => [c, c === 'wildcard' || c === 'freehit' ? 2 : 1, 19]), ...left('second').map((c) => [c, c === 'freehit' ? Math.max(20, (freeHitAt || 0) + 2) : 20, 38])];
}

// Confirmed weeks when clubs play twice or not at all. A cup tie moves league matches, so these appear as the season goes on.
export function specialWeeks(forecast) {
  const clubs = Object.keys(forecast.teams).map(Number);
  return [...forecast.gws, ...(forecast.later || [])].filter((g) => forecast.fixtures[g]?.length).map((gw) => {
    const games = new Map(clubs.map((t) => [t, 0]));
    for (const [home, away] of forecast.fixtures[gw]) { games.set(home, games.get(home) + 1); games.set(away, games.get(away) + 1); }
    return { gw, twice: clubs.filter((t) => games.get(t) > 1), none: clubs.filter((t) => !games.get(t)) };
  }).filter((s) => s.twice.length || s.none.length);
}
// The second Bench Boost, Triple Captain and Free Hit are kept for double and blank gameweeks. From 34 it is use or lose.
export function holdChips(chips, forecast) {
  const near = specialWeeks(forecast).filter((s) => forecast.gws.includes(s.gw));
  return chips.flatMap(([chip, first, last]) => {
    if (last !== 38 || chip === 'wildcard' || forecast.gw >= 34) return [[chip, first, last]];
    const weeks = near.filter((s) => s.gw >= first && (chip === 'freehit' ? s.none.length >= 2 || s.twice.length >= 4 : s.twice.length)).map((s) => s.gw);
    return weeks.length ? [[chip, Math.min(...weeks), Math.max(...weeks)]] : [];
  });
}

// FPL keeps half of any rise, rounded down, and takes a fall in full.
export const soldFor = (paid, now) => (now > paid ? Math.round(paid * 10 + Math.floor(Math.round((now - paid) * 10) / 2)) / 10 : now);

export function nextGames(forecast, team, gw) {
  return (forecast.fixtures[gw] || []).filter((m) => m.includes(team))
    .map(([home, away]) => (home === team ? `${forecast.teams[away]} (H)` : `${forecast.teams[home]} (A)`));
}

export function reasons(player, gw, forecast) {
  const total = Object.values(player.points).reduce((a, b) => a + b, 0), games = nextGames(forecast, player.team, gw);
  const said = [`${Math.round(player.start * 100)}% likely to start`,
    `${(player.points[gw] || 0).toFixed(1)} points expected this week, ${total.toFixed(1)} over ${Object.keys(player.points).length} weeks`,
    games.length ? `plays ${games.join(' and ')}` : 'has no match this week'];
  said.push(...warnings(player, gw).filter((w) => !w.startsWith('Might')));
  if (player.news) said.push(player.news);
  return said;
}

// A ban comes with the 5th yellow card by Gameweek 19, the 10th by Gameweek 32, and the 15th at any time.
// A bought player who would be the third from one club: one bad day there then hurts three times.
export function crowded(moves, squad, players, forecast) {
  return moves.map(({ into }) => [into, squad.filter((i) => i !== into && players.get(i).team === players.get(into).team)]).filter(([, mates]) => mates.length >= 2)
    .map(([into, mates]) => `Risk: ${players.get(into).name} would be your third ${forecast.teams[players.get(into).team]} player, with ${mates.map((i) => players.get(i).name).join(' and ')}. One bad match would hurt all three.`);
}
export function warnings(player, gw) {
  const said = [], limit = [[5, 19], [10, 32], [15, 38]].find(([cards, last]) => gw <= last && player.yellow < cards)?.[0];
  if (player.status === 's') said.push('Suspended');
  else if (player.status === 'u') said.push('Not available');
  else if (player.status !== 'a' || (player.chance != null && player.chance < 100)) said.push(player.chance == null ? 'Injury or fitness doubt' : `${player.chance}% chance of playing`);
  if (limit && player.yellow === limit - 1) said.push(`One yellow card from a ban (has ${player.yellow})`);
  if (!said.length && player.start < 0.75) said.push(`Might not start (${Math.round(player.start * 100)}%)`);
  return said;
}

export function moves(week, players) {
  const by = (a, b) => players.get(a).pos - players.get(b).pos || a - b;
  const out = [...week.out].sort(by), into = [...week.into].sort(by);
  return out.map((o, k) => ({ out: o, into: into[k] }));
}

export function summary(plans, players, forecast) {
  const [best, next] = plans, week = best.weeks[0], waiting = plans.find((p) => !p.weeks[0].into.length && !p.weeks[0].chip);
  const lead = next ? best.value - next.value : 0, whole = week.chip === 'freehit' || week.chip === 'wildcard';
  const mine = new Set([...week.eleven.starters, ...week.eleven.bench]);
  const point = (i) => players.get(i).points[week.gw] || 0;
  return {
    week, whole, lead, close: Boolean(next) && lead < CLOSE, moves: whole ? [] : moves(week, players),
    odds: waiting && waiting !== best ? oddsText(chance(best, waiting, players), 'making no transfer') : next ? oddsText(chance(best, next, players), 'the next best option') : '',
    overWaiting: waiting && waiting !== best ? best.value - waiting.value : 0,
    tightCaptain: point(week.eleven.captain) - point(week.eleven.vice) < 0.5,
    others: plans.slice(1, 5).map((p) => ({ behind: best.value - p.value, chip: p.weeks[0].chip, week: p.weeks[0] })),
    later: best.weeks.slice(1).filter((w) => w.chip).map((w) => ({ gw: w.gw, chip: w.chip })),
    differentials: forecast.players.filter((p) => !mine.has(p.id) && p.own < 10 && p.start >= 0.75 && p.status !== 'u')
      .sort((a, b) => Object.values(b.points).reduce((x, y) => x + y, 0) - Object.values(a.points).reduce((x, y) => x + y, 0)).slice(0, 3),
  };
}

export function compareRival(mine, rival, gw, players) {
  const theirs = rival.ids.filter((i) => players.has(i)), my = mine.ids.filter((i) => players.has(i));
  const point = (i) => players.get(i).points[gw] || 0, sort = (list) => list.sort((a, b) => point(b) - point(a));
  const full = theirs.length === 15 && !checkSquad(theirs, players).length && my.length === 15;
  return {
    gap: mine.points != null && rival.points != null ? mine.points - rival.points : null,
    shared: sort(my.filter((i) => theirs.includes(i))), onlyMine: sort(my.filter((i) => !theirs.includes(i))),
    onlyTheirs: sort(theirs.filter((i) => !my.includes(i))),
    swing: full ? bestEleven(my, gw, players).points - bestEleven(theirs, gw, players).points : null,
  };
}

// How the next opponents did against each other, newest first.
export function lastMeetings(forecast, team, other = null) {
  const both = (pair) => { const clubs = pair.split('-').map(Number); return clubs.includes(team) && (other === null || clubs.includes(other)); };
  return Object.entries(forecast.met || {}).filter(([pair]) => both(pair))
    .flatMap(([, games]) => games.map(([home, a, b, away]) => `${forecast.teams[home] || '?'} ${a}-${b} ${forecast.teams[away] || '?'}`).reverse());
}
// The same history as one team's record: "Won 3, drew 1, lost 4 since 2022/23".
export function record(forecast, team, other = null) {
  const games = Object.entries(forecast.met || {}).filter(([pair]) => { const clubs = pair.split('-').map(Number); return clubs.includes(team) && (other === null || clubs.includes(other)); }).flatMap(([, g]) => g);
  const gap = games.map(([home, a, b]) => (home === team ? a - b : b - a)), many = (f) => gap.filter(f).length;
  return games.length ? `${forecast.teams[team] || '?'} won ${many((x) => x > 0)}, drew ${many((x) => x === 0)}, lost ${many((x) => x < 0)} since 2022/23` : '';
}
// Starters who play against each other, where one doing well costs the other: a defender or keeper against a midfielder or forward.
// With each comes the cheapest change from the bench that avoids it.
export function clashes(eleven, players, forecast) {
  const gw = forecast.gw, P = (i) => players.get(i), worth = (i) => P(i).points[gw] || 0, back = (i) => P(i).pos <= 2;
  const meet = (a, b) => back(a) !== back(b) && (forecast.fixtures[gw] || []).some((m) => m.includes(P(a).team) && m.includes(P(b).team) && P(a).team !== P(b).team);
  const count = (ids) => ids.reduce((n, i) => { n[P(i).pos] += 1; return n; }, [0, 0, 0, 0, 0]), allowed = (n) => n[1] === 1 && n[2] >= 3 && n[3] >= 2 && n[4] >= 1;
  const pairs = (ids) => ids.filter(back).flatMap((d) => ids.filter((a) => !back(a) && meet(d, a)).map((a) => [d, a]));
  const all = pairs(eleven.starters);
  return all.map(([d, a]) => {
    const ways = [d, a].filter((i) => i !== eleven.captain).flatMap((out) => eleven.bench.map((into) => {
      const ids = [...eleven.starters.filter((i) => i !== out), into];
      return { out, into, cost: worth(out) - worth(into), ok: allowed(count(ids)) && pairs(ids).length < all.length };
    })).filter((w) => w.ok).sort((x, y) => x.cost - y.cost);
    return { back: d, front: a, way: ways[0] || null };
  });
}
export function clashText(c, players, forecast) {
  const name = (i) => players.get(i).name, met = lastMeetings(forecast, players.get(c.back).team, players.get(c.front).team);
  return `${name(c.back)} plays against ${name(c.front)}, so both rarely do well.${c.way ? ` Starting ${name(c.way.into)} instead of ${name(c.way.out)} avoids it, for about ${Math.max(0, c.way.cost).toFixed(1)} fewer points.` : ''}${met.length ? ` Last meetings: ${met.slice(0, 2).join(', ')} (${record(forecast, players.get(c.back).team, players.get(c.front).team)}).` : ''}`;
}

// The owner's team once this week's transfers have been made in FPL, which FPL itself keeps hidden until the deadline.
export function afterMoves(team, week, players) {
  const ids = [...team.ids.filter((i) => !week.out.includes(i)), ...week.into], got = week.out.reduce((sum, i) => sum + (team.sell?.[i] ?? players.get(i).price), 0), paid = week.into.reduce((sum, i) => sum + players.get(i).price, 0);
  const without = (map) => Object.fromEntries(Object.entries(map || {}).filter(([i]) => ids.includes(Number(i)))), cost = Object.fromEntries(week.into.map((i) => [i, players.get(i).price]));
  const { fromFpl, fplAt, ...kept } = team, e = week.eleven;
  return { ...kept, ids, bank: Math.round((team.bank + got - paid) * 10) / 10, free: Math.max(0, team.free - week.into.length), bench: e.bench, captain: e.captain, vice: e.vice,
    sell: { ...without(team.sell), ...cost }, ...(team.bought ? { bought: { ...without(team.bought), ...cost } } : {}), ...(team.priced ? { priced: { ...without(team.priced), ...cost } } : {}), edited: true };
}
