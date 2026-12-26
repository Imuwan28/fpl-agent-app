// Turns words read from screenshots into players and numbers. Doubtful readings are never marked sure.
export const plain = (text) => text.normalize('NFKD').replace(/ß/g, 'ss').replace(/ø/gi, 'o').replace(/đ/gi, 'd')
  .replace(/ł/gi, 'l').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

// No player has digits in their name, so digits are misread letters. "ß" often comes out as "l3".
const letters = (text) => plain(text.replace(/[lI1i]3/g, 'ss').replace(/0/g, 'o').replace(/1/g, 'l').replace(/5/g, 's').replace(/8/g, 'b'));

export function likeness(a, b) {
  if (!a || !b) return 0;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return 1 - row[b.length] / Math.max(a.length, b.length);
}

// Join words that sit side by side into one label.
export function labels(words) {
  const rows = [];
  for (const w of [...words].sort((a, b) => a.x - b.x)) {
    const row = rows.find((r) => {
      const end = r.at(-1), high = Math.max(end.h, w.h);
      return Math.abs(end.y + end.h / 2 - w.y - w.h / 2) < high * 0.5 && w.x - (end.x + end.w) < high * 0.9
        && w.x - (end.x + end.w) > -high * 0.6;
    });
    if (row) row.push(w); else rows.push([w]);
  }
  return rows.map((r) => {
    const x = r[0].x, right = Math.max(...r.map((w) => w.x + w.w)), y = Math.min(...r.map((w) => w.y));
    return { text: r.map((w) => w.text).join(' '), x, y, w: right - x, h: Math.max(...r.map((w) => w.h)), mid: (x + right) / 2 };
  });
}

function opponents(forecast) {
  const next = new Map();
  for (const [home, away] of forecast.fixtures[forecast.gw] || []) {
    for (const [team, other, side] of [[home, away, 'H'], [away, home, 'A']]) {
      next.set(team, [...(next.get(team) || []), forecast.teams[other] + side]);
    }
  }
  return next;
}

const SURE = 0.8, CLEAR = 0.15, POSSIBLE = 0.6;

export function findPlayers(words, forecast) {
  const all = labels(words), next = opponents(forecast), codes = Object.values(forecast.teams), found = [];
  const fixture = (text) => {
    const m = text.replace(/\s/g, '').toUpperCase().match(/^([A-Z0-9]{3})[([{]?([AH])[)\]}]?(?:,.*)?$/);
    if (!m) return null;
    const code = codes.find((c) => c === m[1]) || codes.find((c) => c === m[1].replace(/0/g, 'O').replace(/1/g, 'I'));
    return code ? code + m[2] : null;
  };
  for (const under of all) {
    const key = fixture(under.text);
    if (!key) continue;
    const above = all.filter((l) => l !== under && under.y > l.y && under.y - l.y < under.h * 3.2
      && Math.abs(l.mid - under.mid) < Math.max(under.w, l.w) * 0.4 && !fixture(l.text) && /\p{L}{2}/u.test(l.text))
      .sort((a, b) => b.y - a.y)[0];
    if (!above) continue;
    const read = above.text.replace(/\s*\((c|v|vc)\)\s*$/i, '');
    const mark = above.text.match(/\((c|v|vc)\)\s*$/i)?.[1].toLowerCase();
    const ranked = forecast.players.filter((p) => (next.get(p.team) || []).includes(key))
      .map((p) => ({ p, like: Math.max(likeness(letters(read), plain(p.name)), likeness(letters(read), plain(p.full)) * 0.97) }))
      .sort((a, b) => b.like - a.like);
    const [first, second] = ranked;
    if (!first || first.like < POSSIBLE) { found.push({ id: null, sure: false, read, x: under.mid, y: above.y, h: above.h }); continue; }
    found.push({ id: first.p.id, sure: first.like >= SURE && first.like - (second?.like || 0) >= CLEAR, read,
      role: mark ? (mark === 'c' ? 'captain' : 'vice') : null, x: under.mid, y: above.y, h: above.h });
  }
  return found;
}

const digits = (text) => text.replace(/[IlO|]/g, (c) => (c === 'O' ? '0' : '1'));

export function findFacts(words) {
  const all = labels(words), facts = {};
  const beside = (pattern, shape) => {
    for (const l of all.filter((x) => pattern.test(x.text))) {
      const inside = l.text.match(shape);
      if (inside) return inside[1];
      const near = all.filter((r) => r !== l && r.x > l.x && Math.abs(r.y + r.h / 2 - l.y - l.h / 2) < l.h * 0.7)
        .sort((a, b) => a.x - b.x).find((r) => shape.test(r.text));
      if (near) return near.text.match(shape)[1];
    }
    return null;
  };
  const whole = /(\d{1,3}(?:[,. ]\d{3})+|\d{2,})\s*[-–]?$/, number = (t) => (t ? Number(t.replace(/\D/g, '')) : null);
  facts.points = number(beside(/^overall points/i, whole));
  facts.rank = number(beside(/^overall( rank)?\b(?! points)/i, whole));
  const cash = beside(/^(bank|budget|in the bank|money remaining)/i, /£?\s*(-?\d{1,3}\.\d)\s*m?/i);
  facts.bank = cash ? Number(cash) : null;
  const free = beside(/^free transfers?/i, /(\d)(?:\s*\/\s*\d)?$/);
  facts.free = free ? Number(free) : null;
  const line = all.find((l) => /deadline/i.test(l.text));
  facts.deadline = line ? line.text.replace(/.*deadline:?\s*/i, '') : null;
  facts.chips = {};
  for (const [name, pattern] of [['bboost', /^bench boost/i], ['3xc', /^triple captain/i], ['wildcard', /^wildcard/i], ['freehit', /^free hit/i]]) {
    const title = all.find((l) => pattern.test(l.text));
    const under = title && all.filter((l) => l.y > title.y && l.y - title.y < title.h * 3.5
      && Math.abs(l.mid - title.mid) < title.w).sort((a, b) => a.y - b.y)[0];
    const played = under?.text.match(/played\s*gw\s*([0-9IlO|]+)/i);
    if (played) facts.chips[name] = Number(digits(played[1]));
    else if (under && /^play$/i.test(under.text.trim())) facts.chips[name] = 'ready';
  }
  return facts;
}

// The substitutes sit in one row of four that starts with a goalkeeper.
function benchRow(found, forecast) {
  const pos = new Map(forecast.players.map((p) => [p.id, p.pos]));
  for (const p of found) {
    const row = found.filter((q) => Math.abs(q.y - p.y) < p.h).sort((a, b) => a.x - b.x);
    if (row.length === 4 && row.every((q) => q.id !== null) && pos.get(row[0].id) === 1
      && row.slice(1).every((q) => pos.get(q.id) !== 1)) return row.map((q) => q.id);
  }
  return null;
}

// Several pictures of one team, in any order, some players in more than one.
export function matchTeam(pictures, forecast) {
  const players = new Map(), unread = [], conflicts = [], facts = { chips: {} };
  let bench = null;
  for (const words of pictures) {
    const found = findPlayers(words, forecast);
    bench ||= benchRow(found, forecast);
    for (const p of found) {
      if (p.id === null) { if (!unread.includes(p.read)) unread.push(p.read); continue; }
      const old = players.get(p.id);
      players.set(p.id, old ? { ...old, sure: old.sure || p.sure, role: old.role || p.role }
        : { id: p.id, sure: p.sure, read: p.read, role: p.role });
    }
    const seen = findFacts(words);
    for (const [name, value] of Object.entries(seen)) {
      if (name === 'chips') { Object.assign(facts.chips, value); continue; }
      if (value === null) continue;
      if (facts[name] != null && facts[name] !== value) conflicts.push({ name, values: [facts[name], value] });
      else facts[name] = value;
    }
  }
  return { players: [...players.values()], missing: Math.max(0, 15 - players.size), bench, unread, facts, conflicts };
}
