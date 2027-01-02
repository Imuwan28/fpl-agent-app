// A team to leave alone for a long time: one fixed eleven, judged by its average gameweek over the whole absence.
import { pointsIn } from './ahead.js';
import { plans } from './planner.js';

// Nobody is there to replace injured players, so the bench plays far more often than usual.
export const SEATS = [0.05, 0.35, 0.2, 0.1];

export function awayPlan({ squad, bank, free, sell = {}, wildcard, forecast, players, from = forecast.gw, until = 38, seats = SEATS }) {
  const gw = forecast.gw, weeks = [...forecast.gws, ...(forecast.later || [])].filter((g) => g >= from && g <= until);
  const average = (p) => weeks.reduce((sum, g) => sum + pointsIn(p, g, forecast), 0) / weeks.length;
  const long = new Map([...players].map(([i, p]) => [i, { ...p, points: { [gw]: average(p) } }]));
  const ask = { squad, bank, players: long, gw, horizon: 1, sell, seats, saved: [0, 0, 0, 0, 0, 0] };   // A saved transfer is worth nothing to someone who is away.
  const made = plans({ ...ask, free, chips: wildcard ? [['wildcard', gw, gw]] : [], chipPlans: 1 });
  const best = wildcard ? made.find((p) => p.weeks[0].chip === 'wildcard') : made[0], still = made.find((p) => !p.weeks[0].into.length && !p.weeks[0].chip);
  if (!best) throw new Error('No team could be found for that money.');
  // Captain and vice-captain from different clubs, so that one missing match cannot cost both.
  const week = best.weeks[0], e = week.eleven, points = (i) => long.get(i).points[gw], club = (i) => players.get(i).team;
  const vice = e.starters.filter((i) => club(i) !== club(e.captain)).sort((a, b) => points(b) - points(a))[0];
  return { week: { ...week, eleven: { ...e, vice } }, weeks: weeks.length, gain: (best.value - still.value) * weeks.length, average: Object.fromEntries(week.squad.map((i) => [i, points(i)])) };
}
