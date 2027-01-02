// Squad rules, the best eleven, and transfer and chip plans.
// Gives the same answers as brain/planner.py; tests/examples.json checks that.
export const NEED = { 1: 2, 2: 5, 3: 5, 4: 3 };
const SHAPES = [];
for (const d of [3, 4, 5]) for (const m of [2, 3, 4, 5]) {
  const f = 10 - d - m;
  if (f >= 1 && f <= 3) SHAPES.push([d, m, f]);
}
const WEEK_WEIGHT = 0.9;
const BENCH_WEIGHT = [0.03, 0.18, 0.08, 0.03];
const SAVED = [0, 0, 1.5, 2.7, 3.7, 4.5];
const HIT_COST = 4, HIT_MARGIN = 2, WIDTH = 40;
const WORTH_IT = { wildcard: 12, freehit: 12, bboost: 12, '3xc': 8 };

const sum = (list) => list.reduce((a, b) => a + b, 0);
const money = (x) => Math.round(x * 10) / 10;
const byNumber = (a, b) => a - b;
const uniq = (list) => [...new Set(list)];
const counts = (list) => list.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());

export function checkSquad(ids, players) {
  const problems = [];
  if (new Set(ids).size !== 15) problems.push(`A squad needs 15 different players. This has ${new Set(ids).size}.`);
  const names = { 1: 'goalkeepers', 2: 'defenders', 3: 'midfielders', 4: 'forwards' };
  const pos = counts(ids.map((i) => players.get(i).pos));
  for (const p of [1, 2, 3, 4]) {
    const has = pos.get(p) || 0;
    if (has !== NEED[p]) problems.push(`${has} ${names[p]}. There should be ${NEED[p]}.`);
  }
  return problems;
}

// Four from one club is possible when a player you own changes club. FPL lets you keep them, so it is not an error.
export function clubExtra(ids, players) {
  const problems = [];
  for (const [team, many] of counts(ids.map((i) => players.get(i).team))) {
    if (many > 3) problems.push(`${many} players from ${players.get(ids.find((i) => players.get(i).team === team)).club || `club ${team}`}. The most allowed is 3.`);
  }
  return problems;
}

export function bestEleven(ids, gw, players) {
  const points = (i) => players.get(i)?.points[gw] || 0;
  const order = (a, b) => points(b) - points(a) || a - b;
  const line = {}, sums = {};
  for (const p of [1, 2, 3, 4]) {
    line[p] = ids.filter((i) => players.get(i).pos === p).sort(order);
    sums[p] = [0];
    for (const i of line[p]) sums[p].push(sums[p].at(-1) + points(i));
  }
  let best = -1, shape = null;
  for (const [d, m, f] of SHAPES) {
    if (d >= sums[2].length || m >= sums[3].length || f >= sums[4].length) continue;
    const total = sums[1][1] + sums[2][d] + sums[3][m] + sums[4][f];
    if (total > best) { best = total; shape = [d, m, f]; }
  }
  const [d, m, f] = shape;
  const starters = [...line[1].slice(0, 1), ...line[2].slice(0, d), ...line[3].slice(0, m), ...line[4].slice(0, f)];
  const [captain, vice] = [...starters].sort(order);
  const outfield = ids.filter((i) => !starters.includes(i) && players.get(i).pos !== 1).sort(order);
  return { starters, bench: [...line[1].slice(1), ...outfield], captain, vice, points: best + points(captain) };
}

class Finder {
  constructor(players, sell, gws, seats = BENCH_WEIGHT, saved = SAVED) {
    Object.assign(this, { players, sell, gws, seats, saved });
    this.elevens = new Map(); this.built = new Map(); this.lists = new Map();
    const top = Math.max(...players.keys()) + 1;
    this.pos = new Uint8Array(top);
    this.table = Object.fromEntries(gws.map((g) => [g, new Float64Array(top)]));
    for (const p of players.values()) {
      this.pos[p.id] = p.pos;
      for (const g of gws) this.table[g][p.id] = p.points[g] || 0;
    }
    this.lines = [0, 2, 5, 5, 3].map((n) => new Float64Array(n));
    this.size = new Uint8Array(5);
    this.buyable = [...players.values()].filter((p) => p.price && p.status !== 'u');
  }
  points(i, gw) { return this.players.get(i)?.points[gw] || 0; }
  sale(i) { return this.sell[i] ?? this.players.get(i)?.price ?? 0; }
  ahead(i, start) {
    return sum(this.gws.filter((g) => g >= start).map((g) => WEEK_WEIGHT ** (g - start) * this.points(i, g)));
  }
  worth(i, start) {                              // `ahead`, remembered
    const known = (this.known ||= {})[start] ||= new Map();
    if (!known.has(i)) known.set(i, this.ahead(i, start));
    return known.get(i);
  }
  eleven(squad, gw) {
    const key = `${gw}|${squad}`;
    if (!this.elevens.has(key)) this.elevens.set(key, bestEleven(squad, gw, this.players));
    return this.elevens.get(key);
  }
  // The hot path: the same sum as bestEleven plus the bench, without building any lists.
  weekValue(squad, gw, chip = null) {
    const table = this.table[gw], { lines, size, pos } = this;
    size.fill(0);
    for (let k = 0; k < squad.length; k++) {
      const id = squad[k], line = lines[pos[id]], v = table[id];
      let n = size[pos[id]]++;
      while (n > 0 && line[n - 1] < v) { line[n] = line[n - 1]; n--; }
      line[n] = v;
    }
    const [, gk, def, mid, fwd] = lines;
    let best = -1, shape = null;
    for (const s of SHAPES) {
      let total = gk[0];
      for (let k = 0; k < s[0]; k++) total += def[k];
      for (let k = 0; k < s[1]; k++) total += mid[k];
      for (let k = 0; k < s[2]; k++) total += fwd[k];
      if (total > best) { best = total; shape = s; }
    }
    const captain = Math.max(gk[0], def[0], mid[0], fwd[0]);
    let a = 0, b = 0, c = 0;                     // the three outfield substitutes, best first
    const seat = (v) => { if (v > a) { c = b; b = a; a = v; } else if (v > b) { c = b; b = v; } else if (v > c) c = v; };
    for (let k = shape[0]; k < 5; k++) seat(def[k]);
    for (let k = shape[1]; k < 5; k++) seat(mid[k]);
    for (let k = shape[2]; k < 3; k++) seat(fwd[k]);
    const bench = chip === 'bboost' ? gk[1] + a + b + c
      : gk[1] * this.seats[0] + a * this.seats[1] + b * this.seats[2] + c * this.seats[3];
    return best + captain + bench + (chip === '3xc' ? captain : 0);
  }
  teamAhead(squad, start) {
    let total = 0, weight = 1;
    for (const g of this.gws) if (g >= start) { total += weight * this.weekValue(squad, g); weight *= WEEK_WEIGHT; }
    return total;
  }
  // What `worth` gives for the squad after one swap, without making a new squad.
  tried(squad, out, id, worth) {
    const k = squad.indexOf(out);
    squad[k] = id;
    const value = worth(squad);
    squad[k] = out;
    return value;
  }
  targets(start, many = 12) {
    const key = `${start}|${many}`;
    if (this.lists.has(key)) return this.lists.get(key);
    const chosen = {};
    for (const pos of [1, 2, 3, 4]) {
      const pool = this.buyable.filter((p) => p.pos === pos).map((p) => [p, this.ahead(p.id, start)])
        .sort((a, b) => b[1] - a[1]).map((x) => x[0]);
      const kept = [];
      for (const p of pool) if (kept.filter((k) => k.price <= p.price).length < 3) kept.push(p);
      chosen[pos] = uniq([...pool.slice(0, many), ...kept].map((p) => p.id));
    }
    this.lists.set(key, chosen);
    return chosen;
  }
  swaps(squad, bank, targets, sale = (i) => this.sale(i)) {
    const clubs = counts(squad.map((i) => this.players.get(i).team)), found = [], full = Math.max(...clubs.values()) > 3;
    for (const out of squad) {
      if (full && clubs.get(this.players.get(out).team) <= 3) continue;   // The extra player has to be sold first.
      const old = this.players.get(out), cash = bank + sale(out) + 1e-9;
      for (const id of targets[old.pos]) {
        const p = this.players.get(id);
        if (p.price > cash || squad.includes(id)) continue;
        if ((clubs.get(p.team) || 0) - (old.team === p.team ? 1 : 0) >= 3) continue;
        found.push([out, id]);
      }
    }
    return found;
  }
  apply(squad, bank, [out, id], sale = (i) => this.sale(i)) {
    return [squad.map((i) => (i === out ? id : i)).sort(byNumber), money(bank + sale(out) - this.players.get(id).price)];
  }
  bestSquad(budget, gws) {
    const key = `${budget}|${gws}`;
    if (!this.built.has(key)) this.built.set(key, this.build(budget, gws));
    return this.built.get(key);
  }
  build(budget, gws) {
    const start = gws[0], targets = { ...this.targets(start, 16) }, price = (i) => this.players.get(i).price;
    let pool = [1, 2, 3, 4].flatMap((p) => targets[p]);
    for (const pos of [1, 2, 3, 4]) {
      const cheap = this.buyable.filter((p) => p.pos === pos)
        .sort((a, b) => a.price - b.price || this.ahead(b.id, start) - this.ahead(a.id, start)).slice(0, 8).map((p) => p.id);
      targets[pos] = uniq([...targets[pos], ...cheap]);
      pool.push(...cheap);
    }
    pool = uniq(pool);
    const worth = new Map(pool.map((i) => [i, sum(gws.map((g) => WEEK_WEIGHT ** (g - start) * this.points(i, g)))]));
    const value = (squad) => {
      let total = 0;
      for (const g of gws) total += WEEK_WEIGHT ** (g - start) * this.weekValue(squad, g);
      return total;
    };
    let best = null;
    for (const penalty of [0, 0.3, 0.6, 1, 1.5, 2.2, 3.5, 6]) {
      let squad = [];
      const clubs = {}, count = {};
      const cost = (i) => penalty * gws.length * price(i) - worth.get(i);
      for (const i of [...pool].sort((a, b) => cost(a) - cost(b))) {
        const p = this.players.get(i);
        if ((count[p.pos] || 0) < NEED[p.pos] && (clubs[p.team] || 0) < 3) {
          squad.push(i); clubs[p.team] = (clubs[p.team] || 0) + 1; count[p.pos] = (count[p.pos] || 0) + 1;
        }
      }
      const spent = sum(squad.map(price));
      if (squad.length < 15 || spent > budget + 1e-9) continue;
      squad.sort(byNumber);
      let bank = money(budget - spent), now = value(squad);
      for (;;) {
        let top = now + 1e-6, move = null;
        for (const s of this.swaps(squad, bank, targets, price)) {
          const v = this.tried(squad, s[0], s[1], value);
          if (v > top) { top = v; move = s; }
        }
        if (!move) break;
        now = top;
        [squad, bank] = this.apply(squad, bank, move, price);
      }
      if (!best || now > best[0]) best = [now, squad, bank];
    }
    return best;
  }
  search(squad, bank, free, chips, allowHits, budget) {
    let beam = [{ value: 0, squad, bank, free, path: [] }];
    this.gws.forEach((gw, step) => {
      const weight = WEEK_WEIGHT ** step, chip = chips[gw] || null, made = new Map();
      const add = (state, gain, newSquad, newBank, newFree, out, into, paid, shown = newSquad) => {
        const week = { gw, out, into, paid, chip, squad: shown, bank: newBank, saved: newFree };
        const path = [...state.path, week];
        const key = `${newSquad}|${newBank}|${newFree}|${path[0].out}>${path[0].into}`;
        const value = state.value + gain;
        if (!made.has(key) || made.get(key).value < value) {
          made.set(key, { value, squad: newSquad, bank: newBank, free: newFree, path });
        }
      };
      for (const s of beam) {
        if (chip === 'freehit') {
          const found = this.bestSquad(budget, [gw]);
          if (found) add(s, weight * found[0], s.squad, s.bank, s.free, [], found[1], 0, found[1]);
          continue;
        }
        if (chip === 'wildcard') {
          const found = this.bestSquad(budget, this.gws.filter((g) => g >= gw));
          if (found) {
            add(s, weight * this.weekValue(found[1], gw), found[1], found[2], s.free,
              s.squad.filter((i) => !found[1].includes(i)), found[1].filter((i) => !s.squad.includes(i)), 0);
          }
          continue;
        }
        const targets = this.targets(gw), now = this.teamAhead(s.squad, gw);
        const ahead = (squad) => this.teamAhead(squad, gw);
        const singles = this.swaps(s.squad, s.bank, targets)
          .map((swap) => ({ swap, gain: this.tried(s.squad, swap[0], swap[1], ahead) - now }))
          .sort((a, b) => b.gain - a.gain).slice(0, 30).map(({ swap, gain }) => {
            const [q, b] = this.apply(s.squad, s.bank, swap);
            return { moves: [swap], squad: q, bank: b, gain };
          });
        const options = [{ moves: [], squad: s.squad, bank: s.bank }, ...singles];
        if (s.free >= 2 || allowHits) {
          let pairs = [];
          for (const first of singles.slice(0, 12)) {
            const [[out, into]] = first.moves;
            for (const swap of this.swaps(first.squad, first.bank, targets)) {
              if (swap[0] === into || swap[1] === out) continue;
              pairs.push({ first, swap, rough: first.gain + this.worth(swap[1], gw) - this.worth(swap[0], gw) });
            }
          }
          pairs = pairs.sort((a, b) => b.rough - a.rough).slice(0, 80).map(({ first, swap }) => {
            const [q, b] = this.apply(first.squad, first.bank, swap);
            return { moves: [first.moves[0], swap], squad: q, bank: b, gain: this.teamAhead(q, gw) - now };
          }).sort((a, b) => b.gain - a.gain).slice(0, 40);
          options.push(...pairs);
          if (s.free >= 3) {                       // With three or more saved, also try a third on top of the best pairs.
            const third = [];
            for (const two of pairs.slice(0, 6)) {
              const outs = two.moves.map((m) => m[0]), ins = two.moves.map((m) => m[1]);
              for (const swap of this.swaps(two.squad, two.bank, targets)) {
                if (ins.includes(swap[0]) || outs.includes(swap[1])) continue;
                third.push({ two, swap, rough: two.gain + this.worth(swap[1], gw) - this.worth(swap[0], gw) });
              }
            }
            options.push(...third.sort((a, b) => b.rough - a.rough).slice(0, 30).map(({ two, swap }) => {
              const [q, b] = this.apply(two.squad, two.bank, swap);
              return { moves: [...two.moves, swap], squad: q, bank: b, gain: this.teamAhead(q, gw) - now };
            }).sort((a, b) => b.gain - a.gain).slice(0, 12));
          }
        }
        for (const o of options) {
          const paid = Math.max(0, o.moves.length - s.free);
          if (paid && !allowHits) continue;
          const left = Math.min(5, Math.max(0, s.free - o.moves.length) + 1);
          add(s, weight * (this.weekValue(o.squad, gw, chip) - HIT_COST * paid), o.squad, o.bank, left,
            o.moves.map((m) => m[0]), o.moves.map((m) => m[1]), paid);
        }
      }
      const rank = (x) => x.value + weight * this.saved[x.free];
      const ranked = [...made.values()].sort((a, b) => rank(b) - rank(a));
      beam = ranked.slice(0, WIDTH);
      const seen = new Set();
      for (const x of ranked.slice(WIDTH)) {
        const first = `${x.path[0].out}>${x.path[0].into}`;
        if (seen.has(first)) continue;
        seen.add(first);
        if (first === '>' || seen.size <= 8) beam.push(x);
      }
    });
    const end = WEEK_WEIGHT ** (this.gws.length - 1);
    return beam.map((s) => ({ value: s.value + end * this.saved[s.free], path: s.path }));
  }
}

// Every way to play the chips in hand: one a week, inside its dates, no Free Hit two weeks running.
export function allowedChips(chips, gws) {
  let ways = [{}];
  for (const [name, first, last] of chips) {
    ways = ways.flatMap((way) => [way, ...gws.filter((g) => g >= first && g <= last && !way[g])
      .map((g) => ({ ...way, [g]: name }))]);
  }
  return ways.filter((way) => !gws.some((g) => way[g] === 'freehit' && way[g + 1] === 'freehit'));
}

function goodChipPlans(finder, path, chips, budget, many) {
  const { gws } = finder, last = gws.at(-1), gain = {};
  for (const name of uniq(chips.map((c) => c[0]))) for (const gw of gws) {
    const { squad } = path.find((w) => w.gw === gw), key = `${name}${gw}`;
    if (name === 'bboost' || name === '3xc') gain[key] = finder.weekValue(squad, gw, name) - finder.weekValue(squad, gw);
    else {
      const rest = name === 'freehit' ? [gw] : gws.filter((g) => g >= gw);
      const own = sum(rest.map((g) => WEEK_WEIGHT ** (g - gw)
        * finder.weekValue(path.find((w) => w.gw === g).squad, g)));
      const found = finder.bestSquad(budget, rest);
      gain[key] = found ? found[0] - own : -Infinity;
    }
  }
  const scored = [];
  for (const way of allowedChips(chips, gws)) {
    const used = Object.entries(way).map(([g, name]) => [Number(g), name]);
    if (!used.length) continue;
    const early = used.some(([g, name]) => gain[`${name}${g}`] < WORTH_IT[name]
      && chips.some(([n, first, end]) => n === name && first <= g && g <= end && end > last));
    if (!early) scored.push([sum(used.map(([g, name]) => WEEK_WEIGHT ** (g - gws[0]) * gain[`${name}${g}`])), way]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, many).map((s) => s[1]);
}

// The owner's rule: three from one club is a high risk. A transfer that brings in the third must be better by this many points.
export const CROWD = 1;
const crowding = (squad, bought, players) => bought.filter((i) => squad.filter((x) => players.get(x).team === players.get(i).team).length >= 3).length;

// Best plans first, one for each different first week. `chips` is a list of [name, first gameweek, last gameweek].
export function plans({ squad, bank, free, chips = [], players, gw, horizon = 5, sell = {}, allowHits = false, chipPlans = 3, seats, saved, crowd = 0 }) {
  const problems = checkSquad(squad, players);
  if (problems.length) throw new Error(problems.join(' '));
  const gws = [];
  for (let g = gw; g < Math.min(39, gw + horizon); g++) gws.push(g);
  const finder = new Finder(players, sell, gws, seats, saved);
  const mine = [...squad].sort(byNumber);
  const budget = money(bank + sum(mine.map((i) => finder.sale(i))));
  const usable = chips.filter(([, first, last]) => first <= gws.at(-1) && last >= gws[0]);
  let found = finder.search(mine, bank, free, {}, false, budget);
  if (usable.length) {
    const base = found.reduce((a, b) => (b.value > a.value ? b : a)).path;
    for (const way of goodChipPlans(finder, base, usable, budget, chipPlans)) {
      found.push(...finder.search(mine, bank, free, way, false, budget));
    }
  }
  const bestFree = Math.max(...found.map((f) => f.value));
  if (allowHits) {
    found.push(...finder.search(mine, bank, free, {}, true, budget)
      .filter((f) => !f.path.some((w) => w.paid) || f.value >= bestFree + HIT_MARGIN));
  }
  if (crowd) found = found.map((f) => { const w = f.path[0]; return w.chip === 'wildcard' || w.chip === 'freehit' ? f : { ...f, value: f.value - crowd * crowding(w.squad, w.into, players) }; });
  found = found.sort((a, b) => b.value - a.value);
  const seen = new Set(), result = [];
  for (const { value, path } of found) {
    const key = `${path[0].out}>${path[0].into}|${path[0].chip}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ value, weeks: path.map((w) => ({ ...w, eleven: finder.eleven(w.squad, w.gw) })) });
  }
  return result;
}

// The value of the owner's own transfers this week, on the same scale as the plans above. No chip this week.
export function whatIf({ squad, bank, free, chips = [], players, gw, horizon = 5, sell = {}, moves, crowd = 0 }) {
  let ids = [...squad], cash = bank;
  for (const { out, into } of moves) {
    if (!ids.includes(out)) throw new Error('One of those players is not in your team.');
    if (ids.includes(into)) throw new Error('That player is already in your team.');
    cash += (sell[out] ?? players.get(out).price) - players.get(into).price;
    ids = ids.map((i) => (i === out ? into : i));
  }
  cash = money(cash);
  if (cash < 0) throw new Error(`You are £${(-cash).toFixed(1)}m short for that.`);
  const problems = [...checkSquad(ids, players), ...clubExtra(ids, players)];
  if (problems.length) throw new Error(problems.join(' '));
  const last = Math.min(38, gw + horizon - 1), gws = [];
  for (let g = gw; g <= last; g++) gws.push(g);
  const paid = Math.max(0, moves.length - free), left = Math.min(5, Math.max(0, free - moves.length) + 1);
  const finder = new Finder(players, sell, gws), now = finder.weekValue(ids, gw) - HIT_COST * paid - crowd * crowding(ids, moves.map((m) => m.into), players);
  const bought = Object.fromEntries(moves.map((m) => [m.into, players.get(m.into).price]));
  const rest = last === gw ? SAVED[left] : WEEK_WEIGHT * plans({ squad: ids, bank: cash, free: left, chips, players, gw: gw + 1, horizon: last - gw, sell: { ...sell, ...bought }, crowd })[0].value;
  return { value: now + rest, paid, bank: cash, eleven: bestEleven(ids, gw, players) };
}
