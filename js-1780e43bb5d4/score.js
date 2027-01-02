// Real points for a team, counted the way FPL does, and the log of locked advice.
const LIMITS = { 2: 3, 3: 2, 4: 1 };       // fewest defenders, midfielders and forwards allowed

// `past` is {playerId: [points, minutes]} for players who played. `team` has starters, bench, captain, vice, chip, paid, pos.
export function teamPoints(team, past) {
  const played = (i) => Boolean(past[i]), got = (i) => past[i]?.[0] || 0, pos = (i) => team.pos[i];
  let on = [...team.starters];
  if (team.chip === 'bboost') on.push(...team.bench);
  else {
    const waiting = [...team.bench];
    for (const sub of waiting) {
      if (!played(sub)) continue;
      const off = on.find((i) => {
        if (played(i) || (pos(i) === 1) !== (pos(sub) === 1)) return false;
        const after = on.map((x) => (x === i ? sub : x));
        return [2, 3, 4].every((p) => after.filter((x) => pos(x) === p).length >= LIMITS[p]);
      });
      if (off !== undefined) on = on.map((x) => (x === off ? sub : x));
    }
  }
  const armband = played(team.captain) ? team.captain : played(team.vice) ? team.vice : null;
  const extra = armband === null ? 0 : got(armband) * (team.chip === '3xc' ? 2 : 1);
  return on.reduce((sum, i) => sum + got(i), 0) + extra - 4 * (team.paid || 0);
}

export function asTeam(eleven, players, chip = null, paid = 0) {
  const all = [...eleven.starters, ...eleven.bench];
  return { starters: [...eleven.starters], bench: [...eleven.bench], captain: eleven.captain, vice: eleven.vice, chip, paid,
    pos: Object.fromEntries(all.map((i) => [i, players.get(i).pos])) };
}

export const squadKey = (team) => [...team.starters, ...team.bench].sort((a, b) => a - b).join();

// Until the deadline the newest advice replaces the older one. After it, nothing changes the advice.
// It belongs to the squad it was given for: after the owner has made transfers, new advice must not take its place.
export function lockAdvice(log, gw, deadline, now, advised, nothing) {
  if (new Date(now) >= new Date(deadline)) return log;
  const old = log[gw] || {};
  if (old.nothing && squadKey(old.nothing) !== squadKey(nothing)) {
    // The owner made the advised transfers and there are no more to make: the line-up and captain may still improve.
    const followed = squadKey(old.advised) === squadKey(nothing) && squadKey(advised) === squadKey(nothing) && !['wildcard', 'freehit'].includes(old.advised.chip);
    return followed ? { ...log, [gw]: { ...old, savedAt: new Date(now).toISOString(), advised: { ...advised, paid: old.advised.paid } } } : log;
  }
  return { ...log, [gw]: { ...old, savedAt: new Date(now).toISOString(), advised, nothing } };
}

// The online record wins, except for advice this device gave with the owner's own team news.
export function joinLogs(mine, online) {
  const made = { ...mine };
  for (const [gw, entry] of Object.entries(online)) made[gw] = mine[gw]?.news ? { ...entry, advised: mine[gw].advised, news: true } : entry;
  return made;
}

export function recordActual(log, gw, actual) {
  return log[gw] ? { ...log, [gw]: { ...log[gw], actual } } : log;
}

// What others scored in the gameweeks that are over: the average manager, and a sample of the top 10k as it stood at the deadline.
export function addOthers(log, forecast, top, players, fewest = 50) {
  const made = { ...log };
  for (const gw of Object.keys(log)) {
    const past = forecast.past[gw], average = forecast.averages?.[gw];
    if (!past) continue;
    if (average) made[gw] = { ...made[gw], average };
    if (made[gw].top !== undefined || String(top?.gw) !== gw || !top.lineups) continue;
    const known = top.lineups.filter((t) => [...t.starters, ...t.bench].every((i) => players.has(i)));
    if (known.length >= fewest) made[gw] = { ...made[gw], top: Math.round(known.reduce((sum, t) => sum + teamPoints(asTeam(t, players, t.chip, t.paid), past), 0) / known.length * 10) / 10 };
  }
  return made;
}

export function results(log, past) {
  const rows = Object.keys(log).map(Number).sort((a, b) => a - b).map((gw) => {
    const entry = log[gw], real = past[gw], count = (team) => (real && team ? teamPoints(team, real) : null);
    return { gw, advised: count(entry.advised), nothing: count(entry.nothing), actual: count(entry.actual), average: (real && entry.average) || null, top: (real && entry.top) || null, done: Boolean(real) };
  });
  const done = rows.filter((r) => r.done), whole = done.filter((r) => r.actual !== null);
  const total = (list, key) => list.reduce((sum, r) => sum + r[key], 0);
  // Each comparison uses only the gameweeks where both scores are known.
  const against = (key) => { const both = done.filter((r) => r[key] !== null); return { weeks: both.length, advised: total(both, 'advised'), other: Math.round(total(both, key)) }; };
  return { rows, average: against('average'), top: against('top'), weeks: done.length, advised: total(done, 'advised'), nothing: total(done, 'nothing'),
    compared: whole.length, actual: total(whole, 'actual'), advisedThen: total(whole, 'advised') };
}
