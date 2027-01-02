// The owner's own Free Hit or Wildcard team. FPL hides it until the deadline, so they tell Gaffer. It counts for one gameweek only, and the
// normal team stays as it is underneath: { gw, chip, ids, bench, captain, vice, at }, or { gw, off: true, at } when they took it back.
import { CHIPS, chipsInHand } from './advice.js';
import { bestEleven, checkSquad, clubExtra } from './planner.js';
import { find, words } from './names.js';

export const OWN = /^\s*(?:(?:my|own|play(?:ing)?|played|using)\s+)*(free ?hit|wild ?card)\b(?:\s+(?:team|squad|is|has))*\s*:?/i;
export const TYPE = (chip) => `Send all 15 names in one message, like this:\n\n${CHIPS[chip].toLowerCase()}: the 11 who start, bench: the 4 on the bench in order, captain Salah, vice Saka`;
export const chipNamed = (text) => { const m = text.match(OWN); return m ? (/^free/i.test(m[1]) ? 'freehit' : 'wildcard') : null; };
export const wholeChips = (team, gw) => chipsInHand(team.used || { first: [], second: [] }, team.freeHitAt).filter(([c, first, last]) => ['freehit', 'wildcard'].includes(c) && first <= gw && gw <= last).map(([c]) => c);

// The newest one that counts for this gameweek, or null.
export function ownNow(all, forecast, players) {
  const o = all.filter((x) => x?.gw === forecast.gw).sort((a, b) => b.at - a.at)[0];
  return o && !o.off && o.ids.every((i) => players.has(i)) ? o : null;
}
export const ownEleven = (o) => ({ starters: o.ids.filter((i) => !o.bench.includes(i)), bench: o.bench, captain: o.captain, vice: o.vice });

const first = (name) => name.normalize('NFD').replace(/\p{M}/gu, '').split(/[\s-]+/).filter(Boolean).map((w) => w[0]).join('').toLowerCase();
// Reads the typed team. Throws an Error that says what to put right.
export function readOwn(text, chip, forecast, players, now = Date.now()) {
  const open = [...players.values()].filter((p) => p.status !== 'u'), at = (i) => players.get(i).points?.[forecast.gw] || 0;
  const one = (typed) => {
    let hit = find(typed, open, forecast.teams);
    if (!hit.length && /^[a-z]{3}$/i.test(typed)) hit = open.filter((p) => first(p.full || '') === typed.toLowerCase());
    const shown = hit.length > 1 ? hit.filter((p) => words(typed).split(' ').every((t) => words(p.name).split(' ').includes(t))) : [];      // The name FPL shows counts before a legal name.
    if (shown.length) hit = shown;
    const [a, b] = [...hit].sort((x, y) => (y.own || 0) - (x.own || 0));
    if (!a) throw new Error(`I could not find "${typed}".`);
    if (b && !(a.own >= 5 && a.own >= 8 * (b.own || 0))) throw new Error(`"${typed}" could be ${hit.slice(0, 5).map((p) => `${p.name} ${forecast.teams[p.team]}`).join(' or ')}. Add the club after the name.`);
    return a.id;
  };
  const named = [], bench = [], role = {};
  let sitting = false;
  for (const raw of text.replace(OWN, '').split(/[,;\n]+|\band\b|(?<=\p{L}{2})\.(?=\s|$)|(?=\b(?:bench|subs|captain|vice)\b(?!\)))/iu)) {
    let bit = raw.replace(/^[\s\-•*\d.)]+/, '').replace(/[\s.!]+$/, '').trim(), m;
    if (/^(?:vice|captain)\s*-?\s*$/i.test(bit)) throw new Error('Name the captain and vice-captain like this: captain Salah, vice Saka.');
    if ((m = bit.match(/^(?:bench|subs(?:titutes)?)\b\s*(?:has|is|are)?\s*:?\s*(.*)$/i))) { sitting = true; bit = m[1].trim(); }
    else if ((m = bit.match(/^(?:start(?:ers|ing)?(?: (?:xi|11|eleven))?|goalkeepers?|keepers?|defen[cs]e|defenders?|midfield(?:ers)?|forwards?|attack)\s*:\s*(.*)$/i))) { sitting = false; bit = m[1].trim(); }
    if (!bit) continue;
    let as = null;
    if ((m = bit.match(/^(?:vice(?:[ -]?captain)?|vc)\b\s*(?:is)?\s*:?\s*(.+)$/i) || bit.match(/^(.+?)\s*(?:\(vc?\)|\bvc)$/i))) { as = 'vice'; bit = m[1]; }
    else if ((m = bit.match(/^(?:captain|cap|c)\b\s*(?:is)?\s*:?\s+(.+)$/i) || bit.match(/^(.+?)\s*(?:\(c\)|\b(?:captain|cap))$/i))) { as = 'captain'; bit = m[1]; }
    const i = one(bit.trim());
    if (as) { if (role[as] && role[as] !== i) throw new Error(`You named two players as ${as === 'vice' ? 'vice-captain' : 'captain'}.`); role[as] = i; }
    if (sitting && !as) { if (!bench.includes(i)) bench.push(i); } else if (!named.includes(i)) named.push(i);
  }
  const ids = [...new Set([...named, ...bench])], name = (i) => players.get(i).name;
  if (ids.length !== 15) throw new Error(`I read ${ids.length} players, and a team needs 15: ${ids.map(name).join(', ')}.`);
  const wrong = [...checkSquad(ids, players), ...clubExtra(ids, new Map(ids.map((i) => [i, { ...players.get(i), club: forecast.teams[players.get(i).team] }])))];
  if (wrong.length) throw new Error(wrong[0]);
  const best = bestEleven(ids, forecast.gw, players);
  if (!bench.length) bench.push(...best.bench);
  else {
    const keepers = ids.filter((i) => players.get(i).pos === 1);
    if (bench.length === 3 && !bench.some((i) => keepers.includes(i))) bench.push(keepers.sort((a, b) => at(a) - at(b))[0]);
    if (bench.length !== 4) throw new Error(`The bench needs 4 players. I read ${bench.length}: ${bench.map(name).join(', ')}.`);
    bench.sort((a, b) => keepers.includes(b) - keepers.includes(a));
  }
  const starters = ids.filter((i) => !bench.includes(i)), many = [1, 2, 3, 4].map((pos) => starters.filter((i) => players.get(i).pos === pos).length);
  if (many[0] !== 1 || many[1] < 3 || many[2] < 2 || many[3] < 1) throw new Error('FPL would not allow that starting eleven. It needs 1 goalkeeper and at least 3 defenders, 2 midfielders and 1 forward.');
  for (const r of ['captain', 'vice']) if (role[r] && bench.includes(role[r])) throw new Error(`${name(role[r])} is on your bench.`);
  if (role.captain && role.captain === role.vice) throw new Error('The captain and the vice-captain must be two players.');
  const order = [...starters].sort((a, b) => at(b) - at(a) || a - b), captain = role.captain || order.find((i) => i !== role.vice), vice = role.vice || order.find((i) => i !== captain);
  return { gw: forecast.gw, chip, ids: [...starters, ...bench], bench, captain, vice, at: now };
}

// As if it were the planner's only plan, so that the Overseer can look at it.
export const ownPlan = (o, gw) => [{ value: 0, weeks: [{ gw, chip: o.chip, into: [], out: [], eleven: ownEleven(o) }] }];
// The Adviser's vote, as far as it is about this team. A transfer it spoke of before does not count now.
export function adviserOn(adviser, o) {
  if (!adviser || !o.ids.includes(adviser.captain)) return null;
  return adviser.moves ? { ...adviser, moves: null, first: null, reason: '' } : adviser;
}
// What Gaffer itself would do differently with these 15 players. Small differences are left out.
export function ownTips(o, players, forecast, least = 0.3) {
  const gw = forecast.gw, at = (i) => players.get(i).points[gw] || 0, name = (i) => players.get(i).name, e = ownEleven(o), best = bestEleven(o.ids, gw, players), lines = [];
  const start = best.starters.filter((i) => o.bench.includes(i)).sort((a, b) => at(b) - at(a)), sit = e.starters.filter((i) => !best.starters.includes(i)).sort((a, b) => at(a) - at(b));
  start.forEach((i, k) => { if (at(i) - at(sit[k]) >= least) lines.push(`Gaffer would start ${name(i)} (${at(i).toFixed(1)}) instead of ${name(sit[k])} (${at(sit[k]).toFixed(1)}).`); });
  if (at(best.captain) - at(o.captain) >= least) lines.push(`Gaffer would captain ${name(best.captain)} (${at(best.captain).toFixed(1)}) instead of ${name(o.captain)} (${at(o.captain).toFixed(1)}).`);
  return lines;
}
