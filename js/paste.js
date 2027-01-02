// Turns the FPL Companion's written answer, pasted by the owner, into the same shape as a read picture.
// Prices are ignored on purpose: the Companion gives current prices, not selling prices.
import { likeness, plain } from './match.js';

export const QUESTION = 'List my 15 players, one per line, with club and position. Then give my captain, vice-captain, bench order, bank, free transfers and chips left. End with two lines written exactly like this: "Transfer: player out, player in" for the one transfer you would make, or "Transfer: none", and "Captain pick: player" for who you would captain.';

const CLUBS = {
  ARS: 'arsenal', AVL: 'aston villa|villa', BOU: 'bournemouth|afc bournemouth', BRE: 'brentford', BHA: 'brighton|brighton and hove albion|brighton & hove albion',
  BUR: 'burnley', CHE: 'chelsea', COV: 'coventry|coventry city', CRY: 'crystal palace|palace', EVE: 'everton', FUL: 'fulham', HUL: 'hull|hull city',
  IPS: 'ipswich|ipswich town', LEE: 'leeds|leeds united', LEI: 'leicester|leicester city', LIV: 'liverpool', MCI: 'man city|manchester city',
  MUN: 'man utd|man united|manchester united', NEW: 'newcastle|newcastle united', NFO: "nott'm forest|nottingham forest|nottm forest|forest",
  SOU: 'southampton', SUN: 'sunderland', TOT: 'spurs|tottenham|tottenham hotspur', WHU: 'west ham|west ham united', WOL: 'wolves|wolverhampton wanderers',
};
const PLACES = [[1, /^(gkp?|goalkeeper|keeper)$/i], [2, /^(def|defender)$/i], [3, /^(mid|midfielder)$/i], [4, /^(fwd|forward|striker)$/i]];
const CHIPS = { bboost: /bench\s*boost/i, freehit: /free\s*hit/i, wildcard: /wild\s*card/i, '3xc': /triple\s*captain/i };

const tidy = (line) => line.replace(/[*_#`]/g, '').replace(/^\s*(?:[-•–]|\d{1,2}[.)])\s+/, '').trim();
const parts = (line) => line.split(/\s*[—|\t;,()]\s*|\s+[–-]\s+/).map((t) => t.trim()).filter(Boolean);

function closeness(read, p) {
  const words = (t) => t.split(/[\s.]+/).map(plain).filter(Boolean), full = words(p.full), mine = words(read);
  return Math.max(likeness(plain(read), plain(p.name)), likeness(plain(read), plain(p.full)) * 0.97,
    mine.length && mine.every((w) => full.includes(w)) ? 0.84 : 0);
}
const rank = (read, list) => list.map((p) => ({ p, like: closeness(read, p) })).sort((a, b) => b.like - a.like);

export function readAnswer(text, forecast) {
  const clubs = new Map();
  for (const [code, short] of Object.entries(forecast.teams)) {
    for (const name of [short, ...(CLUBS[short]?.split('|') || [])]) clubs.set(plain(name), Number(code));
  }
  const found = new Map(), unread = [], conflicts = [], facts = { chips: {} }, lines = text.split(/\r?\n/).map(tidy).filter(Boolean);
  const told = (pattern) => lines.map((l) => l.match(pattern)?.[1]?.trim()).find(Boolean);
  for (const line of lines) {
    if (/^(vice|captain|bench|bank|free transfers?|chips?|(?:suggested |recommended |best )?transfer)\b/i.test(line)) continue;
    const bits = parts(line), at = bits.findIndex((b, k) => k > 0 && clubs.has(plain(b)));
    if (at < 1) continue;
    const read = bits[0], club = clubs.get(plain(bits[at])), pos = PLACES.find(([, shape]) => bits.some((b) => shape.test(b)))?.[0];
    const [first, second] = rank(read, forecast.players.filter((p) => p.team === club));
    if (!first || first.like < 0.6) { unread.push(read); continue; }
    const sure = first.like >= 0.8 && first.like - (second?.like || 0) >= 0.15 && (!pos || pos === first.p.pos);
    if (!found.has(first.p.id)) found.set(first.p.id, { id: first.p.id, sure, read, role: null });
  }
  const mine = forecast.players.filter((p) => found.has(p.id));
  const one = (read) => { const [first, second] = read ? rank(read, mine) : []; return first && first.like >= 0.8 && first.like - (second?.like || 0) >= 0.1 ? first.p.id : null; };
  for (const [role, pattern] of [['captain', /^captain\s*[:—–-]\s*(.+)/i], ['vice', /^vice[- ]?captain\s*[:—–-]\s*(.+)/i]]) {
    const id = one(parts(told(pattern) || '')[0]);
    if (id !== null) found.get(id).role = role;
  }
  const row = (told(/^bench(?: order)?\s*[:—–-]\s*(.+)/i) || '').split(/\s*[,;>→]\s*/).map((t) => one(tidy(t).replace(/\s*\(.*\)$/, '')));
  const keeper = (id) => mine.find((p) => p.id === id)?.pos === 1;
  const bench = row.length === 4 && new Set(row).size === 4 && !row.includes(null) && row.filter(keeper).length === 1
    ? [...row.filter(keeper), ...row.filter((id) => !keeper(id))] : null;
  const bank = told(/^(?:bank|in the bank|money in the bank)\b[^\d]*(\d{1,3}(?:\.\d+)?)/i), free = told(/^free transfers?\b[^\d]*(\d)\b/i);
  if (bank) facts.bank = Number(bank);
  if (free) facts.free = Number(free);
  const left = told(/^chips?(?: left| remaining| available)\s*[:—–-]\s*(.+)/i);
  if (left && (/^none\b/i.test(left) || Object.values(CHIPS).some((c) => c.test(left)))) {
    for (const [chip, shape] of Object.entries(CHIPS)) facts.chips[chip] = shape.test(left) ? 'ready' : forecast.gw;
  }
  return { players: [...found.values()], missing: Math.max(0, 15 - found.size), bench, unread, facts, conflicts };
}
