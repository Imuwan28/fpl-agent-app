import { againstRival, atRisk, chipWeeks } from './ahead.js';
import { countUp, pill, pullToClose, slide, travel } from './move.js';
import { lines as barLines, season } from './bars.js';
import { boughtAt, hasty, lessons } from './lessons.js';
import { PATTERNS } from './patterns.js';
import { adviserOn, chipNamed, ownEleven, ownNow, ownPlan, ownTips, readOwn, wholeChips } from './own.js';
import { nextVote, brains, catLineup, catPoints, upToDate, guestRecord, heard, lineupLines, onCaptain, onTransfer, opinionLines, scoutLines, verdict, views as opinions } from './council.js';
import { APART, WEEKS, earned, oversee, overseerLines, rivalry } from './overseer.js';
import { othersLine, review, reviewLines } from './review.js';
import { crowded, CHIPS, afterMoves, chipsInHand, clashes, clashText, compareRival, dataAge, holdChips, lastMeetings, newestNews, nextGames, record, withNews, reasons, soldFor, summary, tipsRecord, warnings } from './advice.js';
import { ICONS, SHADES, shirt } from './kits.js';
import { matchTeam, plain } from './match.js';
import { bestEleven, checkSquad, clubExtra } from './planner.js';
import { QUESTION, readAnswer } from './paste.js';
import { readPictures } from './reader.js';
import { joinLogs, asTeam, lockAdvice, results } from './score.js';
import { FINISH, chase, joined, leagueLine } from './standing.js';
import { takeShared } from './shared.js';
import { goodKey, keepKey, takeKey, unlock } from './unlock.js';
import { swapOptions, swapped, withArmband } from './lineup.js';
import { BUILT, fetchNew, missing, newer } from './version.js';
import { fromBackup, load, save, toBackup } from './store.js';

const $ = (id) => document.getElementById(id);
document.body.insertAdjacentHTML('afterbegin', SHADES);
const POS = { 1: 'Goalkeepers', 2: 'Defenders', 3: 'Midfielders', 4: 'Forwards' };
const safe = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const when = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));
const one = (n) => Number(n).toFixed(1);

let state = load(), forecast = null, players = new Map(), fpl = null, top10 = null, league = null, table = null, tab = 'team', draft = null, reading = null, advice = null, worker = null, job = 0, trial = blankTrial();

function blankTrial() { return { moves: [], out: null, busy: false, result: null, error: null }; }
const age = () => dataAge(forecast.news || forecast.made, Date.now(), forecast.made);
const deadline = () => forecast.deadlines[forecast.gw];
const passed = () => Date.now() >= new Date(deadline());
const keep = (next) => { state = { ...state, ...next }; save(state); };
// A popover, so that it also shows above an open sheet.
const toast = (text) => { const el = $('toast'); el.textContent = text; if (el.showPopover) { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } clearTimeout(toast.t); toast.t = setTimeout(() => { $('toast').textContent = ''; }, 4500); };
const label = (i, extra = '') => {
  const p = players.get(i);
  if (!p) return '<span class="who">A player who has left the league</span>';
  return `<span class="who">${shirt(forecast.teams[p.team], p.pos)}<span>${safe(p.name)}<small>${safe(forecast.teams[p.team])}, ${safe(nextGames(forecast, p.team, forecast.gw).join(' and ') || 'no match')}${extra}</small></span></span>`;
};
// Time left, in the two largest units that matter.
function timeLeft() {
  const minutes = Math.floor((new Date(deadline()) - Date.now()) / 60000), many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (minutes < 0) return `Gameweek ${forecast.gw} deadline has passed`;
  const days = Math.floor(minutes / 1440), hours = Math.floor(minutes / 60) % 24;
  return `GW${forecast.gw} closes in ${days ? `${many(days, 'day')} ${many(hours, 'hour')}` : hours ? `${hours} h ${minutes % 60} min` : many(minutes, 'minute')}`;
}
const clock = () => { $('clock').innerHTML = `<strong>${timeLeft()}</strong><br>${when(deadline())} Nairobi time`; };

// The team as FPL shows it, goalkeeper at the top. Tapping a player opens the facts about them.
const LINE = { 1: 'GKP', 2: 'DEF', 3: 'MID', 4: 'FWD' };
let moving = null;                               // The player being swapped on the Team screen.
function pitch(eleven, fresh = [], act = 'about') {
  const open = moving !== null && act === 'mine' ? swapOptions(eleven, moving, players) : null;
  const spot = (i, order) => {
    const p = players.get(i), mark = i === eleven.captain ? 'C' : i === eleven.vice ? 'V' : '', risk = p && warnings(p, forecast.gw).length;
    return `<button class="spot${fresh.includes(i) || i === moving && open ? ' fresh' : ''}${open?.includes(i) ? ' can' : ''}" ${open && i !== moving && !open.includes(i) ? 'disabled' : ''} data-act="${open ? 'swapto' : act}" data-id="${i}">${order === undefined ? '' : `<em>${order ? `${order}. ` : ''}${LINE[p?.pos] || ''}</em>`}
      ${mark ? `<b class="mark" title="${mark === 'C' ? 'Captain' : 'Vice-captain'}">${mark}</b>` : ''}${risk ? '<b class="risk" title="Has a warning">!</b>' : ''}${fresh.includes(i) ? '<b class="new">New</b>' : ''}
      ${shirt(forecast.teams[p?.team], p?.pos)}<span>${safe(p?.name || 'Left').replace(/([.-])/g, '$1<wbr>')}</span>
      <small>${safe(p ? nextGames(forecast, p.team, forecast.gw).join(', ') || 'no match' : '')}</small><small class="num">${one(pointsOf(i))} pts</small></button>`;
  };
  const rows = [1, 2, 3, 4].map((pos) => eleven.starters.filter((i) => players.get(i)?.pos === pos)).filter((r) => r.length);
  return `<div class="field"><div class="pitch">${rows.map((r) => `<div class="line">${r.map((i) => spot(i)).join('')}</div>`).join('')}</div>
    <div class="line dugout">${eleven.bench.map((i, k) => spot(i, k)).join('')}</div></div>`;
}
const big = (n) => Number(n).toLocaleString('en-GB');
const tile = (name, value) => (value === null || value === undefined || value === '' ? '' : `<div><dt>${name}</dt><dd data-count>${value}</dd></div>`);
// Points, rank, transfers and the way to the top 100k, on one card.
function standing() {
  const t = state.team, points = table?.points ?? t?.points, c = chase(points, table?.line, forecast.gw), now = current();
  if (!points) return '';
  return `<section class="stand"><h2>${safe(table?.name || 'Your season')}</h2>${table ? `<p class="soft">After Gameweek ${table.gw}, when you scored ${table.gwPoints}.</p>` : ''}
    <dl class="tiles">${tile('Points', big(points))}${tile('Overall rank', table?.rank || t?.rank ? big(table?.rank || t.rank) : '')}${now ? tile('Free transfers', t.free) + tile('In the bank', `£${one(t.bank)}m`) : ''}</dl>
    ${c ? `<p>${c.behind > 0 ? `<strong>${c.behind} points behind the top 100k</strong>, which is at ${big(table.line)} now. To catch it, beat those managers by about ${one(c.faster)} points a week.` : `<strong>You are in the top 100k</strong>, ${-c.behind} points clear of the line at ${big(table.line)}.`}</p>
      <progress max="${table.line}" value="${Math.min(points, table.line)}" aria-label="Your points against the top 100k"></progress>` : ''}</section>`;
}
// The last gameweek, folded into one line.
function lastWeek() {
  const r = review(table, state.log, forecast.past);
  return r ? fold(`Gameweek ${r.gw} review`, `<ul class="facts">${reviewLines(r).map((l) => `<li>${safe(l)}</li>`).join('')}</ul>`) : '';
}
function chipPlan() {
  const ids = state.team.ids, left = Object.keys(CHIPS).filter((c) => !state.team.used.second.includes(c)), { picks, special } = chipWeeks(ids, left, forecast, players), risks = atRisk(ids, forecast, players);
  if (!picks.length) return '';
  const clubs = (l) => l.map((t) => safe(forecast.teams[t])).join(', '), mine = (teams) => ids.filter((i) => teams.includes(players.get(i).team)).map((i) => safe(players.get(i).name)).join(', ');
  return fold('Second-half chips and double gameweeks', `<ul class="list">${picks.map((p) => `<li>${ICONS[p.chip]}<span class="who"><span>${CHIPS[p.chip]}<small>${safe(p.why)}</small></span></span><strong>${p.gw ? `GW${p.gw}` : 'Hold'}</strong></li>`).join('')}</ul>
    <h3>Confirmed</h3>${special.length ? `<ul class="facts">${special.map((x) => `<li>Gameweek ${x.gw}: ${[x.twice.length ? `${clubs(x.twice)} play twice${mine(x.twice) ? ` (you have ${mine(x.twice)})` : ''}` : '', x.none.length ? `${clubs(x.none)} do not play${mine(x.none) ? ` (you have ${mine(x.none)})` : ''}` : ''].filter(Boolean).join('; ')}.</li>`).join('')}</ul>` : '<p>None yet. Every club has one match in every gameweek.</p>'}
    ${risks.length ? `<h3>Expected, not confirmed</h3><ul class="facts">${risks.map((r) => `<li>${safe(r.text)}${r.mine.length ? ` Yours at risk: ${r.mine.map((i) => safe(players.get(i).name)).join(', ')}.` : ''}</li>`).join('')}</ul>` : ''}
    <p class="soft">Cup results decide which matches move. You get a Telegram message when a double or blank gameweek is confirmed or changes.</p>`);
}
// Short answers on Home. The Rivals tab has the rest.
function others() {
  const points = state.team?.points, lines = points && league ? league.leagues.map((l) => leagueLine(l, points)).filter(Boolean) : [];
  const picks = top10 ? Object.entries(top10.players).map(([i, [own, , captain]]) => ({ i: Number(i), own, captain })).filter((x) => players.has(x.i)) : [];
  const cap = [...picks].sort((a, b) => b.captain - a.captain)[0], missing = picks.filter((x) => !state.team?.ids.includes(x.i)).sort((a, b) => b.own - a.own).slice(0, 3);
  const name = (i) => safe(players.get(i).name);
  return `${lines.length ? `<h3>Your mini-leagues</h3><ul class="list">${lines.map((l) => `<li><span class="who"><span>${safe(l.name)}<small>${l.gap < 0 ? `Next to catch: ${safe(l.who)}` : `Closest behind: ${safe(l.who)}`}</small></span></span><strong class="num">${l.rank ? `No. ${l.rank}` : ''}</strong><span class="num ${l.gap < 0 ? 'down' : 'up'}">${l.gap > 0 ? '+' : ''}${l.gap}</span></li>`).join('')}</ul>` : ''}
    ${cap ? `<h3>The top 10k in Gameweek ${top10.gw}</h3><ul class="facts"><li>${Math.round(cap.captain)}% captained ${name(cap.i)}.</li><li>${Math.round(top10.rolled)}% made no transfer.</li>${missing.length ? `<li>Most owned players you do not have: ${missing.map((x) => `${name(x.i)} (${Math.round(x.own)}%)`).join(', ')}.</li>` : ''}</ul>` : ''}
    ${lines.length || cap ? '<div class="row"><button data-tab="rivals">See their teams</button></div>' : ''}`;
}
function lineUp(t) {
  const best = bestEleven(t.ids, forecast.gw, players);
  return { ...(t.bench ? { bench: t.bench, starters: t.ids.filter((i) => !t.bench.includes(i)) } : best), captain: t.captain, vice: t.vice };
}
const current = () => state.team?.gw === forecast.gw && state.team.ids.every((i) => players.has(i));
const fold = (title, inside, open = false) => `<details ${open ? 'open' : ''}><summary>${title}</summary>${inside}</details>`;
const pointsOf = (i) => players.get(i)?.points[forecast.gw] || 0;

// ---------- Team ----------
const blank = () => ({ ids: [], check: [], bench: null, captain: null, vice: null, sell: {}, bank: '', free: '', points: '', rank: '', used: { first: [], second: [] }, saved: false });
// The team FPL had at the last deadline. Later transfers are not in it, so the owner still checks and confirms.
const fplNote = () => `This is your team at the Gameweek ${fpl.gw} deadline, read from FPL. If you have made a transfer or changed your captain since then, change it here too.`;
function fromFpl() {
  const { gw, readAt, ...team } = structuredClone(fpl), gone = team.ids.filter((i) => !players.has(i));
  draft = { ...blank(), ...team, points: String(team.points ?? ''), rank: String(team.rank ?? ''), notes: [fplNote(), ...(gone.length ? ['A player in it is no longer listed.'] : [])] };
}
// FPL keeps half of any rise, so a selling price goes out of date when the price moves. Unknown ones are left out.
function sellNow(t) {
  const sold = {};
  for (const i of t.ids) {
    const p = players.get(i), paid = t.bought?.[i];
    if (!p) continue;
    if (paid) sold[i] = soldFor(paid, p.price);
    else if (t.sell[i] != null && t.priced?.[i] === p.price) sold[i] = t.sell[i];
  }
  return sold;
}
// A team read from FPL needs no typing or ticking. One the owner has already confirmed this gameweek is never replaced.
function adopt(again = false) {
  // A team taken from FPL follows a newer reading of it. One changed on this device stays until the next gameweek.
  if (fpl?.gw !== forecast.gw - 1 || (!again && state.team?.gw === forecast.gw && !(state.team.fromFpl && state.team.fplAt !== fpl.readAt)) || !fpl.ids.every((i) => players.has(i))) return false;
  const { gw, readAt, leagues, ...team } = structuredClone(fpl);
  const priced = Object.fromEntries(team.ids.map((i) => [i, players.get(i).price]));
  if (team.bought) team.sell = sellNow(team);
  keep({ team: { ...team, gw: forecast.gw, priced, confirmedAt: new Date().toISOString(), fromFpl: gw, fplAt: readAt } });
  draft = null; advice = null;
  return true;
}
function openDraft() {
  if (fpl?.gw === forecast.gw - 1 && state.team?.gw !== forecast.gw) { fromFpl(); return; }
  draft = state.team ? { ...blank(), ...structuredClone(state.team), check: [], saved: false } : blank();
  if (state.team && state.team.gw < forecast.gw) {
    const weeks = forecast.gw - state.team.gw;
    const t = state.team, free = t.nextFree != null ? t.nextFree + weeks - 1 : Number(t.free) + weeks;
    Object.assign(draft, { free: Math.min(5, free), sell: sellNow(t), points: '', rank: '', notes: [t.freeHitAt === t.gw && !t.kept ? `You played Free Hit in Gameweek ${t.gw}, so your team has gone back to the one before it. Add that team.`
      : `This is the team you saved for Gameweek ${t.gw}. Change anything that is different now, and check your free transfers and bank.`] });
  }
}

function playerRow(i) {
  const doubt = draft.check.includes(i), role = draft.captain === i ? '<span class="badge">C</span>' : draft.vice === i ? '<span class="badge">V</span>' : '';
  const sub = draft.bench?.indexOf(i) ?? -1;
  return `<li class="${doubt ? 'check' : ''}"><button class="who" data-act="player" data-id="${i}">${label(i, sub >= 0 ? `, ${sub ? `substitute ${sub}` : 'bench'}` : '')}</button>${role}
    ${doubt ? `<button data-act="accept" data-id="${i}">Correct</button>` : `<span class="num soft">£${one(players.get(i)?.price || 0)}m</span>`}</li>`;
}

function problems() {
  const list = [], gone = draft.ids.filter((i) => !players.has(i));
  if (gone.length) list.push(`${gone.length} saved player${gone.length > 1 ? 's have' : ' has'} left the league. Remove and replace them.`);
  else if (draft.ids.length < 15) list.push(`${15 - draft.ids.length} more player${draft.ids.length === 14 ? '' : 's'} needed.`);
  else list.push(...checkSquad(draft.ids, players));
  if (draft.check.length) list.push(`${draft.check.length} name${draft.check.length > 1 ? 's' : ''} to check.`);
  if (draft.ids.length === 15 && (!draft.captain || !draft.vice)) list.push('Choose your captain and vice-captain: tap a player.');
  if (draft.bank === '' || !(Number(draft.bank) >= 0) || Number(draft.bank) > 100) list.push('Enter the money in your bank.');
  if (!/^[0-5]$/.test(String(draft.free))) list.push('Enter your free transfers, 0 to 5.');
  if (!draft.saved) list.push('Tick that this matches FPL.');
  return list;
}

const backupView = () => fold('Backup, or move to another device', `<p class="soft">Your team and scores are kept only on this device. Save a file here, then open it on the other device.</p>
  <div class="row"><button data-act="backup">Save backup</button><button data-act="restore">Open backup</button></div>`);

function savedView() {
  const t = state.team, half = forecast.gw <= 19 ? 'first' : 'second';
  return `<h2>${safe(table?.name || 'My team')}</h2>
    <ul class="powers">${Object.entries(CHIPS).map(([c, n]) => `<li class="${t.used[half].includes(c) ? 'spent' : ''}">${ICONS[c]}<strong>${n}</strong><small>${t.used[half].includes(c) ? 'Used' : 'Ready'}</small></li>`).join('')}</ul>
    ${moving !== null && players.has(moving) ? `<p class="note" role="status">Tap a lit player to swap with ${safe(players.get(moving).name)}. <button class="text" data-act="swapstop">Cancel</button></p>` : '<p class="soft">Tap a player to swap them or give them the armband.</p>'}
    ${pitch(lineUp(t), [], 'mine')}
    <dl class="numbers"><div><dt>Bank</dt><dd>£${one(t.bank)}m</dd></div><div><dt>Free transfers</dt><dd>${t.free}</dd></div>${table ? `<div><dt>Team value</dt><dd>£${one(table.value)}m</dd></div>` : ''}</dl>
    <p class="soft">${t.edited ? `This has the changes made for Gameweek ${forecast.gw}. Changes here do not change FPL, so make them there too.` : t.fromFpl ? `Read from FPL, as it stood at the Gameweek ${t.fromFpl} deadline. If you have made the advised transfer since, tap I have made this transfer on Home. For any other change, tap Change team.` : `Saved by you for Gameweek ${forecast.gw}. If you change it in FPL, change it here too.`}</p>
    <div class="row"><button class="main" data-tab="advice">See the advice</button><button data-act="recheck">Change team</button>${fpl?.gw === forecast.gw - 1 && !t.fromFpl ? '<button data-act="fplagain">Use my FPL team</button>' : ''}</div>${backupView()}`;
}

function teamView() {
  if (!draft && !reading && current()) return savedView();
  if (!draft) openDraft();
  const now = problems(), half = forecast.gw <= 19 ? 'first' : 'second', any = draft.ids.length;
  const groups = [1, 2, 3, 4].map((pos) => {
    const mine = draft.ids.filter((i) => players.get(i)?.pos === pos);
    return mine.length ? `<h3>${POS[pos]}</h3><ul class="list">${mine.map(playerRow).join('')}</ul>` : '';
  }).join('') + draft.ids.filter((i) => !players.has(i)).map((i) => `<ul class="list">${playerRow(i)}</ul>`).join('');
  const way = (act, title, text, main) => `<button class="way${main ? ' first' : ''}" data-act="${act}"><strong>${title}</strong><span>${text}</span></button>`;
  const ways = `${fpl ? way('fpl', 'Load from FPL', 'Your team at the last deadline', !any) : ''}
    ${way('paste', 'Paste my team', 'Ask the Companion in FPL, then paste its answer', !any && !fpl)}
    ${way('pictures', 'Add screenshots', /Android/.test(navigator.userAgent) ? 'Or in your gallery: select both, tap Share, then Gaffer' : 'Two pictures of Pick Team, read on this device')}
    ${way('pick', 'Pick players', 'Choose them from a list')}`;
  return `<h2>${any ? 'Check your team' : 'Add your team'}</h2>
    ${reading ? `<p>${safe(reading.text)}</p><progress max="1" value="${reading.done}"></progress>` : any
    ? `<p>Tap a player to set the captain, change a selling price or remove them.</p>${any < 15 ? '<div class="row"><button class="main" data-act="pick">Pick a player</button></div>' : ''}${fold('Fill it in another way', `<div class="ways">${ways}</div><button class="text" data-act="clear">Start again with an empty team</button>`)}`
    : `<p>Choose one way. You check everything before it is used.</p><div class="ways">${ways}</div>`}
    ${draft.ids.every((i) => players.has(i)) ? clubExtra(draft.ids, players).map((t) => `<p class="note">${safe(t.replace(/club (\d+)/, (m, c) => forecast.teams[c] || m))} That is fine only if one of them has just changed club. Otherwise a name is wrong.</p>`).join('') : ''}
    ${(draft.notes || []).map((n) => `<p class="note">${safe(n)}</p>`).join('')}
    ${groups}
    ${any ? `<h3>Check these numbers</h3><div class="fields">
      <label>Bank, £m<input data-field="bank" inputmode="decimal" value="${safe(draft.bank)}"></label>
      <label>Free transfers<input data-field="free" inputmode="numeric" value="${safe(draft.free)}"></label>
      <label>Overall points (optional)<input data-field="points" inputmode="numeric" value="${safe(draft.points)}"></label>
      <label>Overall rank (optional)<input data-field="rank" inputmode="numeric" value="${safe(draft.rank)}"></label></div>
    <fieldset><legend>Chips you have already used</legend><p class="soft">Gameweeks ${half === 'first' ? '1 to 19' : '20 to 38'}.</p>
      <div class="chips">${Object.entries(CHIPS).map(([c, n]) => `<label class="tick"><input type="checkbox" data-chip="${c}" ${draft.used[half].includes(c) ? 'checked' : ''}>${n}</label>`).join('')}</div></fieldset>
    <fieldset><legend>Before you confirm</legend><label class="tick"><input type="checkbox" data-saved ${draft.saved ? 'checked' : ''}>This matches FPL now, used chips too</label></fieldset>
    <div id="todo">${todo(now)}</div>` : ''}
    ${backupView()}`;
}
const todo = (list) => `${list.length ? `<ul class="facts soft">${list.map((t) => `<li>${safe(t)}</li>`).join('')}</ul>` : ''}
  <div class="row"><button class="main" data-act="confirm" ${list.length ? 'disabled' : ''}>Confirm team</button></div>`;

async function addPictures(files) {
  if (!files.length) return;
  reading = { text: 'Starting the picture reader.', done: 0 };
  show();
  try {
    const words = await readPictures([...files], (n, part) => {
      reading = { text: `Reading picture ${n + 1} of ${files.length}.`, done: (n + part) / files.length };
      if (tab === 'team') { const bar = document.querySelector('progress'); if (bar) { bar.value = reading.done; bar.previousElementSibling.textContent = reading.text; } }
    });
    useTeam(matchTeam(words, forecast), 'No FPL players found in those pictures. Try the Pick Team page, or pick players yourself.');
  } catch (error) { toast(error.message || 'The pictures could not be read. Pick your players from the list.'); } finally { reading = null; show(); }
}

// Puts a team read from pictures or pasted text into the draft, for the owner to check.
function useTeam(made, nothing, extra = []) {
    const half = forecast.gw <= 19 ? 'first' : 'second', was = draft;
    if (!made.players.length) { toast(nothing); return false; }
    const whole = made.players.length >= 11;
    const ids = (whole ? made.players.map((p) => p.id) : [...new Set([...was.ids, ...made.players.map((p) => p.id)])]).slice(0, 15);
    const f = made.facts, clash = new Set(made.conflicts.map((c) => c.name)), fill = (name) => (f[name] != null && !clash.has(name) ? String(f[name]) : was[name]);
    const role = (r) => made.players.find((p) => p.role === r)?.id, still = (i) => (ids.includes(i) ? i : null);
    const notes = [...extra];
    if (made.players.length > 15) notes.push(`Found ${made.players.length} players, so only the first 15 were kept. Check them carefully.`);
    if (made.players.length < 15 && whole) notes.push(`Found ${made.players.length} of 15 players. Pick the rest from the list.`);
    if (!whole && was.ids.length + made.players.filter((p) => !was.ids.includes(p.id)).length > 15) notes.push(`Found only ${made.players.length} players, so the team here was kept. Add all your pictures together.`);
    if (made.unread.length) notes.push(`Could not match: ${made.unread.join(', ')}.`);
    for (const c of made.conflicts) notes.push(`The pictures disagree on your ${c.name === 'free' ? 'free transfers' : c.name}: ${c.values.map((v) => Number(v) ? Number(v).toLocaleString('en-GB') : v).join(' or ')}. Enter the right one.`);
    const played = Object.entries(f.chips).filter(([, v]) => typeof v === 'number' && (half === 'first') === (v <= 19)).map(([c]) => c);
    const ready = Object.entries(f.chips).filter(([, v]) => v === 'ready').map(([c]) => c);
    draft = { ...was, ids, check: made.players.filter((p) => !p.sure && ids.includes(p.id)).map((p) => p.id), bench: made.bench || (whole ? null : was.bench),
      captain: role('captain') || still(was.captain), vice: role('vice') || still(was.vice), bank: fill('bank'), free: fill('free'), points: fill('points'), rank: fill('rank'),
      used: { ...was.used, [half]: [...new Set([...was.used[half], ...played])].filter((c) => !ready.includes(c)) }, saved: false, notes };
    toast(`Read ${made.players.length} players. Check them, then confirm.`);
    return true;
}

function pasteSheet() {
  const sheet = $('sheet');
  sheet.oninput = null;
  sheet.innerHTML = `<h3>Paste my team</h3><ol class="plain"><li>Copy the question, then ask it in the Companion inside FPL.</li><li>Copy its whole answer and come back here.</li><li>Tap Paste the answer.</li></ol>
    <div class="row"><button data-act="copyask">Copy the question</button><button class="main" data-act="clip">Paste the answer</button></div>
    ${fold('See the question, or paste by hand', `<p class="note">${safe(QUESTION)}</p><label>Its whole answer<textarea id="answer" rows="6"></textarea></label><div class="row"><button data-act="useanswer">Read team</button></div>`)}
    <div class="row"><button data-act="close">Close</button></div>`;
  sheet.showModal();
}

const byHand = () => { $('sheet').querySelector('details').open = true; };
const useText = (text) => useTeam(readAnswer(text, forecast), 'No players found in that text. Copy the whole answer, with one player on each line.',
  ['Selling prices are not in the Companion\'s answer. Before you sell a player whose price has risen, tap them and enter the selling price FPL shows.']);

// Pictures or text sent here with Android's Share button.
async function openShared() {
  history.replaceState(null, '', location.pathname);
  let got = { files: [], text: '' };
  try { got = await takeShared(); } catch { /* Nothing was put aside. */ }
  openDraft(); go('team');
  if (got.files.length) await addPictures(got.files);
  else if (got.text) { if (useText(got.text)) show(); else { draft = null; show(); } }
  else { draft = null; show(); toast('Nothing arrived. Share it again, or add your screenshots here.'); }
}

function confirmTeam() {
  if (problems().length) return;
  const { check, notes, saved, done, undo, nextFree, kept, fromFpl: _, ...team } = draft;
  const number = (t) => (String(t).replace(/\D/g, '') ? Number(String(t).replace(/\D/g, '')) : '');
  keep({ team: { ...team, bank: Number(team.bank), free: Number(team.free), points: number(team.points), rank: number(team.rank), gw: forecast.gw, priced: Object.fromEntries(team.ids.map((i) => [i, players.get(i).price])), confirmedAt: new Date().toISOString() } });
  draft = null; advice = null;
  go('advice');
}

// ---------- Player list ----------
function picker(title, chosen, act) {
  const sheet = $('sheet');
  sheet.innerHTML = `<h3>${safe(title)}</h3><label>Name or club<input id="find" autocomplete="off"></label><div class="row"><select id="line" aria-label="Position"><option value="0">All positions</option>${Object.entries(POS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
    <ul class="list" id="found"></ul><div class="row"><button data-act="close">Close</button></div>`;
  const list = () => {
    const text = plain($('find').value), line = Number($('line').value);
    const found = forecast.players.filter((p) => !chosen().includes(p.id) && p.status !== 'u' && (!line || p.pos === line)
      && (!text || plain(p.full).includes(text) || plain(p.name).includes(text) || plain(forecast.teams[p.team]).includes(text))).sort((a, b) => b.own - a.own).slice(0, 40);
    $('found').innerHTML = found.map((p) => `<li><button class="who" data-act="${act}" data-id="${p.id}">${label(p.id)}</button><span class="num soft">£${one(p.price)}m</span></li>`).join('') || '<li>No player matches. Check the spelling.</li>';
  };
  sheet.oninput = list;
  picker.again = list;
  list();
  if (!sheet.open) sheet.showModal();
}

function playerSheet(i) {
  const p = players.get(i), sheet = $('sheet');
  sheet.oninput = null;
  sheet.innerHTML = `<h3>${safe(p?.name || 'Player no longer listed')}</h3>${p ? `<ul class="facts">${reasons(p, forecast.gw, forecast).map((t) => `<li>${safe(t)}</li>`).join('')}</ul>
    <div class="row"><button data-act="captain" data-id="${i}">Make captain</button><button data-act="vice" data-id="${i}">Make vice-captain</button></div>
    <label>Selling price in FPL, £m<input id="sell" inputmode="decimal" value="${one(draft.sell[i] ?? p.price)}"></label>` : ''}
    <div class="row">${p ? `<button class="main" data-act="sell" data-id="${i}">Save price</button>` : ''}<button data-act="remove" data-id="${i}">Remove from team</button><button data-act="close">Close</button></div>`;
  sheet.showModal();
}

// Saves a line-up changed by hand. It then stays as it is until the next gameweek.
function keepLineUp(eleven) {
  const { fromFpl, fplAt, ...team } = state.team;
  keep({ team: { ...team, bench: eleven.bench, captain: eleven.captain, vice: eleven.vice, edited: true } });
  moving = null; $('sheet').close(); show();
}
function aboutSheet(i, mine = false) {
  const p = players.get(i), sheet = $('sheet');
  if (!p) return;
  sheet.oninput = null;
  sheet.innerHTML = `<h3>${safe(p.name)}</h3><p class="soft">${safe(forecast.teams[p.team])}, ${POS[p.pos].slice(0, -1).toLowerCase()}, £${one(p.price)}m, owned by ${one(p.own)}%</p>
    <ul class="facts">${reasons(p, forecast.gw, forecast).map((t) => `<li>${safe(t)}</li>`).join('')}</ul>
    ${lastMeetings(forecast, p.team).length ? `<p>Against this opponent: ${safe(record(forecast, p.team))}.<br><small>Newest first: ${safe(lastMeetings(forecast, p.team).join(', '))}</small></p>` : ''}
    ${opinions(i, players, forecast) ? `<p>The council, this gameweek: ${opinions(i, players, forecast).map((n, k) => `${brains(forecast)[k][0]} <strong>${one(n)}</strong>`).join(', ')}${catPoints(i, players, forecast) === null ? '' : `, FPL Cat <strong>${one(catPoints(i, players, forecast))}</strong>`}.</p>` : ''}
    <table><thead><tr><th>Gameweek</th><th>Match</th><th>Points expected</th></tr></thead><tbody>${forecast.gws.map((g) => `<tr><td>${g}</td><td>${safe(nextGames(forecast, p.team, g).join(', ') || 'none')}</td><td class="num">${one(p.points[g] || 0)}</td></tr>`).join('')}</tbody></table>
    <div class="row"><button data-act="close">Close</button></div>`;
  if (mine) {
    const e = lineUp(state.team), plays = e.starters.includes(i);
    sheet.querySelector('.soft').insertAdjacentHTML('afterend', `<div class="row"><button class="main" data-act="swap" data-id="${i}">Swap</button>${plays && i !== e.captain ? `<button data-act="armcap" data-id="${i}">Make captain</button>` : ''}${plays && i !== e.vice ? `<button data-act="armvice" data-id="${i}">Make vice-captain</button>` : ''}</div>`);
  }
  sheet.showModal();
}

// ---------- Advice ----------
function ask() {
  const t = state.team, key = `${forecast.made}|${t.confirmedAt}|${JSON.stringify(marks())}`;
  if (advice?.key === key) return;
  advice = { key, busy: true };
  trial = blankTrial(); away = null;
  worker ||= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.job === away?.job) { Object.assign(away, { busy: false, made: data.away || null, error: data.error || null }); if (tab === 'advice') show(); return; }
    if (data.job === trial.job) { Object.assign(trial, { busy: false, result: data.trial || null, error: data.error || null }); if (tab === 'advice') show(); return; }
    if (data.job !== job) return;
    advice = data.error ? { key, error: data.error } : { key, plans: data.plans, sum: summary(data.plans, players, forecast) };
    if (data.plans && age().firm && t.done !== forecast.gw) {
      const week = data.plans[0].weeks[0];
      const stay = lineUp(t);
      const log = lockAdvice(state.log, forecast.gw, deadline(), Date.now(), asTeam(week.eleven, players, week.chip, week.paid), asTeam(stay, players));
      if (Object.keys(marks()).length && log[forecast.gw]) log[forecast.gw] = { ...log[forecast.gw], news: true };
      keep({ log });
    }
    if (tab === 'advice') show();
  };
  worker.onerror = () => { advice = { key, error: 'The planner stopped. Close other apps and try again.' }; if (tab === 'advice') show(); };
  worker.postMessage({ job: ++job, squad: t.ids, bank: t.bank, free: t.free, chips: holdChips(chipsInHand(t.used, t.freeHitAt), forecast), players: [...players.values()], gw: forecast.gw, sell: t.sell });
}

// ---------- The owner's own team news ----------
const news = () => newestNews(forecast.gw, state.news, fpl?.hints);          // Marked here, or sent in Telegram: the newest counts.
const marks = () => news()?.marks || {};
let telling = null;                              // Marks not used yet, until the advice is updated.
function lineUpNews(t) {
  if (!forecast.players[0]?.if) return '';
  const now = telling || marks(), others = advice.plans.slice(0, 5).flatMap((p) => (['wildcard', 'freehit'].includes(p.weeks[0].chip) ? [] : p.weeks[0].into)), ids = [...new Set([...others, ...t.ids])], raw = new Map(forecast.players.map((p) => [p.id, p]));
  const row = (i) => `<li><span class="who"><span>${safe(raw.get(i).name)}<small>${raw.get(i).start < 0.05 ? 'Not expected to start' : `${Math.round(raw.get(i).start * 100)}% likely to start`}</small></span></span>
    <span class="pair">${[['Starts', 1, true], ['Benched', 0, false]].map(([word, n, on]) => `<button data-act="mark" data-id="${i * 2 + n}" aria-pressed="${now[i] === on}" aria-label="${safe(raw.get(i).name)} ${word.toLowerCase()}">${word}</button>`).join('')}</span></li>`;
  return fold('Who will start?', `<p>Seen the line-up news? Mark only the players you are sure about, then update the advice. It counts for Gameweek ${forecast.gw} only.</p>
    <p class="soft">Free predicted line-ups: <a href="https://fpl.page" target="_blank" rel="noopener noreferrer">fpl.page</a>. They are guesses too, so the closer to the deadline the better.</p>
    <ul class="list">${ids.map(row).join('')}</ul><div class="row"><button class="main" data-act="usenews" ${telling ? '' : 'disabled'}>Update the advice</button></div>`, Boolean(telling));
}
function useNews(next) { telling = null; keep({ news: { gw: forecast.gw, marks: next, at: Date.now() } }); players = withNews(forecast, news()); show(); scrollTo(0, 0); }

// ---------- Going away ----------
let away = null, seasons = null;              // seasons: the owner's earlier FPL seasons.
function awayWays() {
  const t = state.team, gw = forecast.gw, now = chipsInHand(t.used, t.freeHitAt).filter(([, first, last]) => first <= gw && gw <= last).map(([c]) => c), wildcard = now.includes('wildcard');
  return { now, ways: [{ wildcard }, ...(!wildcard && gw < 20 && !t.used.second.includes('wildcard') ? [{ wildcard: true, from: 20 }] : [])] };
}
function findAway() {
  const t = state.team;
  away = { job: `away${++job}`, busy: true, ...awayWays() };
  worker.postMessage({ job: away.job, away: away.ways, squad: t.ids, bank: t.bank, free: t.free, sell: t.sell, players: [...players.values()], forecast: { gw: forecast.gw, gws: forecast.gws, later: forecast.later } });
  show();
}
function awayTeam(plan) {
  const e = plan.week.eleven, name = (i) => `${safe(players.get(i).name)}${i === e.captain ? ' (captain)' : i === e.vice ? ' (vice-captain)' : ''}`;
  const rows = [['Goalkeeper', 1], ['Defenders', 2], ['Midfielders', 3], ['Forwards', 4]].map(([line, pos]) => `<li><strong>${line}:</strong> ${e.starters.filter((i) => players.get(i).pos === pos).map(name).join(', ')}</li>`);
  return `<ul class="facts">${rows.join('')}<li><strong>Bench, in order:</strong> ${e.bench.slice(1).map(name).join(', ')} (goalkeeper: ${name(e.bench[0])})</li></ul>`;
}
function awayView() {
  const head = '<p>If you may have no phone for weeks or months, this picks a team that can be left alone until the season ends.</p>';
  if (!away) return `${head}<div class="row"><button data-act="away">Find a team to leave</button></div>`;
  if (away.busy) return `${head}<p>Looking for it.</p><progress></progress>`;
  if (away.error) return `${head}<p class="note">${safe(away.error)}</p><div class="row"><button data-act="away">Try again</button></div>`;
  const [first, later] = away.made, w = first.week, chip = w.chip ? null : ['bboost', '3xc'].find((c) => away.now.includes(c)), name = (i) => safe(players.get(i).name);
  const does = w.chip ? 'Play your Wildcard and pick this team.' : w.into.length ? w.out.map((o, k) => `Sell ${name(o)} and buy ${name(w.into[k])}.`).join(' ') : 'Make no transfer.';
  return `${head}<h3>If you must leave before Gameweek ${forecast.gw}</h3><p>${does}${chip ? ` Also play ${CHIPS[chip]}, because you cannot use it later.` : ''} Then save this team:</p>${awayTeam(first)}
    ${later ? `<h3>If you can wait until Gameweek 20</h3><p>Your next Wildcard opens then, which is the best time to do this. It would look about like this today:</p>${awayTeam(later)}` : ''}
    <p class="soft">FPL keeps your team in the game. It brings on the bench in order when a starter does not play, and uses the vice-captain if the captain does not. Do not leave on a Free Hit, because your old team comes back afterwards.</p>
    <p class="soft">Getting online even once every few weeks helps. Open the app, make the transfers it gives, and save.</p>`;
}

function tryMoves() {
  const t = state.team;
  Object.assign(trial, { job: `trial${++job}`, busy: true, result: null, error: null });
  worker.postMessage({ job: trial.job, moves: trial.moves, squad: t.ids, bank: t.bank, free: t.free, chips: holdChips(chipsInHand(t.used, t.freeHitAt), forecast), players: [...players.values()], gw: forecast.gw, sell: t.sell });
  show();
}

function trialView() {
  const t = state.team, left = t.ids.filter((i) => !trial.moves.some((m) => m.out === i)), r = trial.result;
  const best = advice.plans[0].value, wait = advice.plans.find((p) => !p.weeks[0].into.length && !p.weeks[0].chip)?.value;
  const against = (gap, what) => (Math.abs(gap) < 0.5 ? `about the same as ${what}` : `${one(Math.abs(gap))} points ${gap > 0 ? 'better' : 'worse'} than ${what}`);
  return `<p class="soft">See how an idea compares with the advice. Nothing is saved.</p>
    ${trial.moves.length ? `<ul class="list">${trial.moves.map((m) => `<li><span class="who">${safe(players.get(m.out).name)} out, ${safe(players.get(m.into).name)} in</span></li>`).join('')}</ul>` : ''}
    ${trial.busy ? '<p>Comparing.</p><progress></progress>' : ''}${trial.error ? `<p class="note">${safe(trial.error)}</p>` : ''}
    ${r ? `<p><strong>Over ${advice.plans[0].weeks.length} weeks, this is ${against(r.value - best, 'the advice')}</strong>${wait === undefined ? '' : `, and ${against(r.value - wait, 'making no transfer')}`}.${r.paid ? ` That includes ${r.paid * 4} points paid for extra transfers.` : ''} It leaves £${one(r.bank)}m.</p>
      ${trial.moves.flatMap((m) => warnings(players.get(m.into), forecast.gw).map((w) => `<p class="note">${safe(players.get(m.into).name)}: ${safe(w)}</p>`)).join('')}` : ''}
    ${trial.moves.length < 3 && !trial.busy ? `<label>Player to sell<select id="sellwho">${left.map((i) => `<option value="${i}" ${trial.out === i ? 'selected' : ''}>${safe(players.get(i).name)}</option>`).join('')}</select></label>` : ''}
    <div class="row">${trial.moves.length < 3 && !trial.busy ? '<button data-act="trypick">Choose who comes in</button>' : ''}${trial.moves.length ? '<button class="text" data-act="tryclear">Clear</button>' : ''}</div>`;
}

const names = (list) => list.map((i) => safe(players.get(i).name)).join(', ');
function said(week) {
  if (week.chip === 'freehit' || week.chip === 'wildcard') return `Play ${CHIPS[week.chip]}`;
  const swap = week.into.length ? `${names(week.out)} out, ${names(week.into)} in` : 'No transfer this week';
  return week.chip ? `${CHIPS[week.chip]}: ${swap}` : swap;
}

// What to do in FPL, in the order FPL asks for it.
function steps(t, s) {
  const w = s.week, e = w.eleven, name = (i) => `<strong>${safe(players.get(i).name)}</strong>`, list = (l) => l.map(name).join(', '), made = [];
  if (s.whole) made.push(`Play <strong>${CHIPS[w.chip]}</strong> and pick the team below.`);
  else if (s.moves.length) made.push(...s.moves.map((m) => `Sell ${name(m.out)} and buy ${name(m.into)}.`));
  else made.push(t.free ? 'Make no transfer. It is saved for later.' : 'Make no more transfers. Your free one is used, so another costs 4 points.');
  made.push(e.captain === t.captain && !w.into.includes(e.captain) ? `Keep ${name(e.captain)} as captain.` : `Make ${name(e.captain)} captain.`);
  made.push(e.vice === t.vice ? `Keep ${name(e.vice)} as vice-captain.` : `Make ${name(e.vice)} vice-captain.`);
  if (t.bench && !s.whole) {
    const start = e.starters.filter((i) => t.bench.includes(i)), sit = e.bench.filter((i) => t.ids.includes(i) && !t.bench.includes(i));
    if (start.length) made.push(`Move ${list(start)} into the starting eleven.`);
    if (sit.length) made.push(`Move ${list(sit)} to the bench.`);
  }
  made.push(`Bench order: ${list(e.bench.slice(1))}.`);
  if (w.chip && !s.whole) made.push(`Play <strong>${CHIPS[w.chip]}</strong>.`);
  else if (!w.chip) made.push('Play no chip.');
  const unsure = s.whole ? [] : s.moves.filter((m) => t.sell[m.out] == null).map((m) => m.out);
  if (unsure.length) made.unshift(`Check that FPL gives you at least £${one(players.get(unsure[0]).price)}m for ${list(unsure.slice(0, 1))}. It pays less if the price rose after you bought.`);
  return `<ol class="steps">${made.map((m) => `<li>${m}</li>`).join('')}</ol>`;
}

function clashView(e) {
  const found = clashes(e, players, forecast);
  return found.length ? `<h3>Players facing each other</h3><ul class="facts">${found.map((c) => `<li>${safe(clashText(c, players, forecast))}</li>`).join('')}</ul>` : '';
}
const named = (i) => players.get(i)?.name || 'a player who has left';
// A word of caution when the advice repeats a habit that has cost points.
function habit(s) {
  const early = s.whole || !fpl?.moves ? [] : s.moves.filter((m) => { const g = boughtAt(fpl, m.out); return g && forecast.gw - g <= 2; }), times = early.length ? hasty(fpl).length : 0;
  return early.length ? `<p class="note">You bought ${early.map((m) => safe(named(m.out))).join(' and ')} only in Gameweek ${boughtAt(fpl, early[0].out)}.${times > 1 ? ` You have sold a new player this early ${times} times this season.` : ''} Be sure before you sell.</p>` : '';
}
const story = ([source, title, link, , matters]) => (/^https:\/\//.test(link) ? `<a href="${safe(link)}" target="_blank" rel="noopener noreferrer">${safe(title)}</a> <span class="soft">${safe(source)}${matters ? ', may matter' : ''}</span>` : '');
function pressView(ids) {
  const seen = new Set(), found = [...new Set(ids)].flatMap((i) => (forecast.press?.[i] || []).map((n) => [i, n])).filter(([, n]) => !seen.has(n[1]) && seen.add(n[1])).sort((a, b) => b[1][4] - a[1][4]).slice(0, 5);
  return found.length ? fold(`In the news (${found.length})`, `<ul class="facts">${found.map(([i, n]) => `<li><strong>${safe(players.get(i).name)}</strong>: ${story(n)}</li>`).join('')}</ul><p class="soft">Headlines from the last three days. They do not change the forecasts, so read them and judge.</p>`) : '';
}
function lessonsView() {
  const list = lessons(fpl, forecast.past, forecast.averages, named);
  return list.length ? `<h3>Lessons from your season</h3><ul class="list">${list.map((l) => `<li><b class="${l.good === null ? 'soft' : l.good ? 'up' : 'down'}" aria-label="${l.good === null ? 'fact' : l.good ? 'strength' : 'weakness'}">${l.good === null ? '•' : l.good ? '✓' : '✗'}</b><span class="who"><span>${safe(l.text)}</span></span></li>`).join('')}</ul>` : '';
}
function brainsView() {
  const rows = Object.entries(forecast.brains || {}).sort((a, b) => b[0] - a[0]);
  return rows.length ? `<h3>The council's record</h3><table><thead><tr><th>GW</th>${brains(forecast).map(([n]) => `<th>${n}</th>`).join('')}${rows.some(([, m]) => m.length > 4) ? '<th>FPL Cat</th>' : ''}</tr></thead><tbody>${rows.map(([g, m]) => { const off = [...m.slice(0, 3), ...m.slice(4, 5)]; return `<tr class="num"><td>${g}</td>${off.map((x) => `<td>${x === Math.min(...off) ? `<strong>${x.toFixed(2)}</strong>` : x.toFixed(2)}</td>`).join('')}${off.length < 4 && rows.some(([, r]) => r.length > 4) ? '<td>–</td>' : ''}</tr>`; }).join('')}</tbody></table><p class="soft">How many points each brain typically missed by. Lower is better. They study again after every gameweek.${forecast.voters && rows.some(([g]) => g < 18) ? ' Before Gameweek 18 the third brain was the Learner.' : ''}</p>` : '';
}
function tipsView() {
  const { right, all } = tipsRecord(state.log, forecast.past), l = forecast.lineups;
  return (l?.all ? `<h3>Predicted line-ups (fpl.page)</h3><p>${l.right} of ${l.all} players it expected to come in did start.</p>` : '') + (all ? `<h3>Your line-up tips</h3><p>${right} of ${all} were right.</p>` : '');
}
function scoutView(s, e) {
  const lines = scoutLines([...e.starters, ...e.bench], s.whole ? [] : s.moves.map((m) => m.into), players, forecast), from = forecast.scout, link = (url, text) => (/^https:\/\/www\.premierleague\.com\//.test(url || '') ? `<a href="${safe(url)}" target="_blank" rel="noopener noreferrer">${text}</a>` : '');
  return lines.length ? fold('What the Premier League says', `<ul class="facts">${lines.map((l) => `<li>${safe(l)}</li>`).join('')}</ul><p class="soft">A guest's opinion with no vote. ${[link(from.link, 'Scout Selection'), link(from.lineups, 'Predicted line-ups')].filter(Boolean).join(', ')}</p>`) : '';
}
function guestView(guest, called) {
  const rows = guestRecord(state.log, forecast.past, guest), say = (n) => (n === null ? '–' : n);
  return rows.length ? `<h3>The ${called}'s record</h3><table><thead><tr><th>GW</th><th>Its captain</th><th>Gaffer's</th><th>Its transfer</th></tr></thead><tbody>${rows.map((r) => `<tr class="num"><td>${r.gw}</td><td>${say(r.captain)}</td><td>${say(r.ours)}</td><td>${r.moves > 0 ? '+' : ''}${say(r.moves)}</td></tr>`).join('')}</tbody></table><p class="soft">Points its picks scored that gameweek. ${guest === 'adviser' ? 'It is new. After eight gameweeks this shows whether it should keep its vote.' : 'It has no vote until this shows how good it is.'}</p>` : '';
}
// The three brains at a round table, each with one vote on this week's transfer and captain.
const MINDS = ['<path d="M4 20V10M10 20V4M16 20v-7M21 20H2"/>', '<circle cx="7" cy="15" r="4"/><circle cx="17" cy="15" r="4"/><path d="M11 14h2M4 12 6 5h3l1 6M20 12l-2-7h-3l-1 6"/>', '<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0q-1 1-1 3H9q0-2-1-3z"/>', '<path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5"/>', '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', '<path d="M5 20V5l4 4h6l4-4v15zM9 13h.01M15 13h.01M10 17q2 1 4 0"/>'];
// What the Overseer would do. It looks over the planner's plans and the whole council, and votes only once its record allows it.
const ownTeam = () => (forecast ? ownNow([fpl?.own, state.own], forecast, players) : null);
function overseeing(own = null) {
  const t = state.team;
  if (own) return { ...oversee(ownPlan(own, forecast.gw), players, forecast.gw), own: true, vote: earned(state.log, forecast.past).vote };
  return { ...oversee(advice.plans, players, forecast.gw, { free: t.free, moves: fpl?.moves }, chipsInHand(t.used, t.freeHitAt)), vote: earned(state.log, forecast.past).vote };
}
function overseerView() {
  const rows = rivalry(state.log, forecast.past), r = earned(state.log, forecast.past), left = Math.max(0, WEEKS - r.weeks);
  return rows.length ? `<h3>The Overseer's record</h3><table><thead><tr><th>GW</th><th>Overseer</th><th>Gaffer</th></tr></thead><tbody>${rows.map((x) => `<tr class="num"><td>${x.gw}</td><td>${x.its}</td><td>${x.ours}</td></tr>`).join('')}</tbody></table><p class="soft">Captain's points plus what the transfers gained that gameweek. In all: Overseer ${r.its}, Gaffer ${r.ours}. ${r.vote ? 'It is ahead, so it has a vote. It loses the vote if it falls behind.' : left ? `It can earn a vote after ${left} more gameweek${left > 1 ? 's' : ''}, if its picks score more than Gaffer's.` : r.apart < APART ? 'It has agreed with Gaffer too often to prove anything, so it has no vote yet.' : 'It is not ahead of Gaffer, so it has no vote.'}</p>` : '';
}
function councilView(s, e, own = null) {
  const adviser = fpl?.adviser?.gw === forecast.gw ? (own ? adviserOn(fpl.adviser, own) : upToDate(fpl.adviser, fpl.ids)) : null, over = overseeing(own), name = (i) => safe(players.get(i)?.name || 'a player who has left'), swaps = (s.whole ? [] : s.moves).map((m) => ({ m, v: onTransfer(m.out, m.into, players, forecast, adviser, s.moves.length > 1, over) })).filter((x) => x.v), cap = onCaptain(e.starters, e.captain, players, forecast, adviser, over);
  if (!swaps.length && !cap) return '';
  const tick = (yes) => `<b class="${yes ? 'up' : 'down'}" aria-label="${yes ? 'for' : 'against'}">${yes ? '✓' : '✗'}</b>`;
  const seat = (k) => `<div class="seat seat${k}"><span class="mind"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MINDS[k]}</svg></span><strong>${brains(forecast)[k][0]}</strong>
    ${swaps.map(({ m, v }) => `<small>${tick(v.votes[k].yes)} ${name(m.into)} ${one(v.votes[k].into)}, ${name(m.out)} ${one(v.votes[k].out)}</small>`).join('')}${cap ? `<small>${tick(cap.votes[k].yes)} Captain ${name(cap.votes[k].pick)}</small>` : ''}</div>`;
  const result = (what, v) => `<p>${what}<strong>${v.yes} of ${v.votes.length}</strong></p>`;
  const does = adviser && [adviser.moves && (adviser.moves.length ? adviser.moves.map(([out, into]) => `${name(into)} for ${name(out)}`).join(', ') : 'No transfer'), adviser.captain && `Captain ${name(adviser.captain)}`].filter(Boolean);
  const waits = nextVote(deadline(), Date.now(), adviser ? 'yes' : fpl?.adviser?.gw === forecast.gw ? 'old' : 'no', when);
  const fourth = `<div class="seat seat3"><span class="mind"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MINDS[3]}</svg></span><strong>Adviser${adviser ? ', new' : ''}</strong>${[...(does || []), waits].filter(Boolean).map((t) => `<small>${t}</small>`).join('')}</div>`;
  const cat = cap?.votes.find((v) => v.brain === 'FPL Cat'), swap = cat ? catLineup(e, players, forecast) : [];
  const fifth = `<div class="seat seat5"><span class="mind"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MINDS[5]}</svg></span><strong>FPL Cat, new</strong>${cat ? `<small>${tick(cat.yes)} Captain ${name(cat.pick)}</small><small>${swap.length ? swap.map(([a, b]) => `Start ${name(a)}, not ${name(b)}`).join('<br>') : 'Happy with your line-up'}</small>` : '<small>Votes when its numbers for this gameweek arrive</small>'}</div>`;
  return `<h3>The council</h3><section class="council four">${seat(0)}${fourth}<div class="table">${swaps.map(({ m, v }) => result(`${name(m.into)} in`, v)).join('')}${cap ? result(`${name(e.captain)} captain`, cap) : ''}</div>${seat(1)}${seat(2)}${fifth}<div class="seat seat4"><span class="mind"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MINDS[4]}</svg></span><strong>Overseer${over.vote ? '' : ', no vote yet'}</strong>${overseerLines(over, players, forecast.gw, CHIPS).map((t) => `<small>${safe(t.replace(/^The Overseer \([^)]*\) would/, 'Would'))}</small>`).join('')}</div></section>
    ${adviser?.reason || adviser?.first ? `<p class="note">The Adviser: ${safe(`${adviser.reason || ''}${heard(adviser, players)}`)}</p>` : ''}${fpl?.companion ? opinionLines(fpl.companion, fpl, players, forecast).map((t) => `<p class="note">${safe(t)}</p>`).join('') : ''}<p class="soft">Equal votes, this gameweek only. Each brain works alone and is free to disagree. The Analyst studies chances and opponents, ${forecast.voters ? 'the Scout looks at minutes and who will play, and the Crowd at what other managers buy and sell.' : 'the Scout asks who will start, and the Learner finds patterns in recent facts.'} <a href="https://fplcat.com/" target="_blank" rel="noopener noreferrer">FPL Cat</a> is an outside model. It votes on the captain and the line-up only, and the plan does not use its numbers (projections: FPL Cat model). The Adviser is an outside AI, on Cloudflare. It decides alone from the facts, then hears the others and votes. It can be wrong. When the first three agree, the pick has been right more often. The Overseer checks everyone's work by fixed rules: who will start, what a transfer really gains, and when to play safe with the captain.</p>`;
}
// The owner's own Free Hit or Wildcard team: everyone votes on these players instead of the ones Gaffer would pick.
function ownView(own, head, foot) {
  const e = ownEleven(own), called = CHIPS[own.chip], all = [...e.starters, ...e.bench], gw = forecast.gw, total = e.starters.reduce((sum, i) => sum + pointsOf(i), 0) + pointsOf(e.captain), tips = ownTips(own, players, forecast);
  const s = { whole: true, moves: [], week: { eleven: e, chip: own.chip, into: [] } }, risky = all.map((i) => ({ i, said: warnings(players.get(i), gw) })).filter((x) => x.said.length);
  return `${head}<section class="board"><p class="stay">Your ${called} team</p><dl class="calls"><div><dt>Captain</dt><dd>${safe(players.get(e.captain).name)}</dd></div><div><dt>Vice</dt><dd>${safe(players.get(e.vice).name)}</dd></div><div><dt>Expected</dt><dd data-count>${Math.round(total)} pts</dd></div></dl></section>
    <p>This is the team you told Gaffer, for Gameweek ${gw} only. Everyone below judges these 15 players. Check that ${called} is active in FPL.</p>
    <div class="row"><button data-act="owntype">Change it</button><button data-act="ownoff">Remove it</button></div>
    ${councilView(s, e, own)}
    <h3>What Gaffer would change</h3>${tips.length ? `<ul class="facts">${tips.map((t) => `<li>${safe(t)}</li>`).join('')}</ul>` : '<p>Nothing. Your line-up and captain are fine.</p>'}
    ${lineupLines(all, players, forecast).map((l) => `<p class="note">${safe(l)}</p>`).join('')}${scoutView(s, e)}${pressView(all)}
    <h3>Your team</h3><p class="soft">About ${Math.round(total)} points expected from the eleven, with the captain counted twice. Tap a player for the facts.</p>${pitch(e, [])}
    ${clashView(e)}
    ${risky.length ? fold(`Players to watch (${risky.length})`, `<ul class="list">${risky.map(({ i, said }) => `<li><span class="who">${safe(players.get(i).name)}<small>${said.map(safe).join('. ')}</small></span></li>`).join('')}</ul>`) : ''}
    ${foot}`;
}
// Offers to take in the owner's own team while there is a chip for it.
function ownOffer(whole) {
  const chips = wholeChips(state.team, forecast.gw), which = chips.map((c) => CHIPS[c]).join(' or ');
  if (!chips.length) return '';
  const button = `<div class="row"><button data-act="owntype">Add my own ${which} team</button></div>`;
  return whole ? `<p class="note">The votes below are about the ${CHIPS[advice.sum.week.chip]} team Gaffer picked. Playing different players? Add your own team, and everyone will judge that one.</p>${button}` : fold(`Playing your own ${which} team?`, `<p>FPL hides it until the deadline. Tell Gaffer your 15 players, and everyone will judge those for this gameweek.</p>${button}`);
}
function ownSheet() {
  const sheet = $('sheet'), own = ownTeam(), chips = wholeChips(state.team, forecast.gw);
  const name = (i) => { const p = players.get(i); return forecast.players.some((q) => q.id !== i && plain(q.name) === plain(p.name)) ? `${p.name} ${forecast.teams[p.team]}` : p.name; }, names = (l) => l.map(name).join(', ');
  sheet.oninput = null;
  sheet.innerHTML = `<h3>My own team</h3><p>Type or paste your 15 players. Small spelling mistakes are fine.</p>
    ${chips.length > 1 ? `<label>Chip<select id="ownchip">${chips.map((c) => `<option value="${c}"${own?.chip === c ? ' selected' : ''}>${CHIPS[c]}</option>`).join('')}</select></label>` : ''}
    <label>The 11 who start<textarea id="ownstart" rows="4">${own ? safe(names(ownEleven(own).starters)) : ''}</textarea></label><label>Bench, in order<textarea id="ownbench" rows="2">${own ? safe(names(own.bench)) : ''}</textarea></label>
    <label>Captain<input id="owncap" autocomplete="off" value="${own ? safe(name(own.captain)) : ''}"></label><label>Vice-captain<input id="ownvice" autocomplete="off" value="${own ? safe(name(own.vice)) : ''}"></label>
    <p class="note" id="ownwrong" role="alert" hidden></p><div class="row"><button class="main" data-act="ownsave">Save team</button><button data-act="close">Close</button></div>
    <p class="soft">This stays on this device. To have your reminders and the Adviser use it too, send it to the Telegram bot instead: start the message with "free hit:" or "wildcard:" and then the names.</p>`;
  sheet.showModal();
}
function ownSave() {
  const v = (id) => $(id)?.value.trim() || '', typed = v('ownstart'), chip = $('ownchip')?.value || chipNamed(typed) || wholeChips(state.team, forecast.gw)[0];
  try {
    const own = readOwn([typed, v('ownbench') && `bench: ${v('ownbench')}`, v('owncap') && `captain ${v('owncap')}`, v('ownvice') && `vice ${v('ownvice')}`].filter(Boolean).join('\n'), chip, forecast, players);
    keep({ own }); $('sheet').close(); show(); scrollTo(0, 0); toast('Saved. Everyone now judges this team.');
  } catch (error) { const p = $('ownwrong'); p.textContent = error.message; p.hidden = false; }
}
function adviceView() {
  const t = state.team, fresh = age(), title = `<h2>Gameweek ${forecast.gw}: what to do</h2>`, foot = `${standing()}${lastWeek()}`, head = `${title}<p class="soft">${safe(fresh.text)} <button class="text" data-act="update">Check again</button></p>${forecast.playing ? `<p class="note">Gameweek ${forecast.playing} is still being played. This advice can change until its last match is over.</p>` : ''}`;
  if (!t) return `${title}<p>Add and confirm your team first. Advice is only given for a team you have checked.</p><div class="row"><button class="main" data-tab="team">Add your team</button></div>${foot}`;
  if (passed()) return `${head}<p class="note">This deadline has passed. Advice for the next gameweek usually arrives later the same day.</p>${foot}`;
  if (!fresh.firm) return `${head}<p class="note">Update the forecasts, then open the app again.</p>${foot}`;
  const gone = t.ids.some((i) => !players.has(i));
  if (gone || t.gw !== forecast.gw) return `${head}<p class="note">${gone ? 'One of your players has left the league.' : `Your saved team is from Gameweek ${t.gw}.`} Check your team again.</p><div class="row"><button class="main" data-act="recheck">Check your team</button></div>${foot}`;
  const own = ownTeam();
  if (own) return ownView(own, head, foot);
  ask();
  if (advice.busy) return `${head}<p>Comparing transfer and chip plans. This can take up to a minute on a phone.</p><progress></progress>${foot}`;
  if (advice.error) return `${head}<p class="note">${safe(advice.error)}</p><div class="row"><button data-act="again">Try again</button></div>${foot}`;
  const s = advice.sum, w = s.week, e = w.eleven, gw = forecast.gw;
  const board = s.whole ? `<p class="stay">Play ${CHIPS[w.chip]}</p>` : s.moves.length ? s.moves.map((m) => {
    const price = (i, sell) => `£${one(sell ? t.sell[i] ?? players.get(i).price : players.get(i).price)}m`;
    const side = (i, way, cost) => `<div class="${way}">${shirt(forecast.teams[players.get(i).team], players.get(i).pos)}<small>${way === 'off' ? 'Out' : 'In'}</small><strong>${safe(players.get(i).name)}</strong><small>${cost}</small></div>`;
    return `<div class="swap">${side(m.out, 'off', price(m.out, true))}<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>${side(m.into, 'on', price(m.into))}</div>`;
  }).join('') : `<p class="stay">${t.free ? 'No transfer. Save it.' : 'Transfer made. No more this week.'}</p>`;
  const risky = [...new Set([...e.starters, ...e.bench])].map((i) => ({ i, said: warnings(players.get(i), gw) })).filter((x) => x.said.length);
  const total = e.starters.reduce((sum, i) => sum + pointsOf(i), 0) + pointsOf(e.captain);
  const why = s.moves.map((m) => `<h3>${safe(players.get(m.into).name)} in</h3><ul class="facts">${reasons(players.get(m.into), gw, forecast).map((r) => `<li>${safe(r)}</li>`).join('')}</ul>
      <h3>${safe(players.get(m.out).name)} out</h3><ul class="facts">${reasons(players.get(m.out), gw, forecast).map((r) => `<li>${safe(r)}</li>`).join('')}</ul>`).join('');
  const told = Object.entries(marks()).map(([i, on]) => `${safe(players.get(Number(i))?.name || '')} ${on ? 'starts' : 'benched'}`);
  return `${head}${told.length ? `<p class="note">Using your team news: ${told.join(', ')}. <button class="text" data-act="unmark">Clear it</button></p>` : ''}<section class="board">${board}<dl class="calls"><div><dt>Captain</dt><dd>${safe(players.get(e.captain).name)}</dd></div><div><dt>Chip</dt><dd>${w.chip ? CHIPS[w.chip] : 'None'}</dd></div><div><dt>Expected</dt><dd data-count>${Math.round(total)} pts</dd></div></dl></section>
    <p>${s.overWaiting ? `About <strong>${one(s.overWaiting)} points better</strong> than making no transfer this week, over ${advice.plans[0].weeks.length} weeks. ` : ''}${s.odds}${s.close ? ' Another option is nearly equal, so choose the one you prefer.' : ''}</p>
    ${s.whole ? '' : crowded(s.moves, [...e.starters, ...e.bench], players, forecast).map((t) => `<p class="note">${safe(t)}</p>`).join('')}${habit(s)}${s.whole ? ownOffer(true) : ''}${councilView(s, e)}${lineupLines([...new Set([...(s.whole ? [] : s.moves.map((m) => m.into)), ...e.starters, ...e.bench])], players, forecast).map((l) => `<p class="note">${safe(l)}</p>`).join('')}${scoutView(s, e)}${pressView([...e.starters, ...e.bench, ...s.moves.map((m) => m.into)])}
    <h3>Do this in FPL</h3>${steps(t, s)}
    ${s.moves.length && !s.whole && !w.chip ? '<div class="row"><button data-act="madeit">I have made this transfer</button></div><p class="soft">FPL hides your changes until the deadline, so tap this if you want Gaffer to know now. If you skip it, the app still reads them from FPL afterwards.</p>' : '<p class="soft">Nothing to tap here. The app reads what you did from FPL after the deadline.</p>'}
    <h3>Your team after this</h3><p class="soft">About ${Math.round(total)} points expected from the eleven, with the captain counted twice. Tap a player for the facts.${s.tightCaptain ? ' The captain and vice-captain are nearly equal.' : ''}</p>${pitch(e, w.into)}
    ${clashView(e)}
    ${lineUpNews(t)}
    ${gw >= 16 && gw <= 19 && t.used.first.length < 4 ? `<p class="note">Your unused first-half chips are lost after the Gameweek 19 deadline.${s.later.length ? ` Rough plan: ${s.later.map((l) => `${CHIPS[l.chip]} in Gameweek ${l.gw}`).join(', ')}.` : ''}</p>` : s.later.length ? `<p>Rough chip plan: ${s.later.map((l) => `${CHIPS[l.chip]} in Gameweek ${l.gw}`).join(', ')}.</p>` : ''}
    ${standing()}${others()}${lastWeek()}
    ${why ? fold('Why this transfer', why) : ''}
    ${risky.length ? fold(`Players to watch (${risky.length})`, `<ul class="list">${risky.map(({ i, said }) => `<li><span class="who">${safe(players.get(i).name)}<small>${said.map(safe).join('. ')}</small></span></li>`).join('')}</ul>`) : ''}
    ${chipPlan()}
    ${s.whole ? '' : ownOffer(false)}
    ${fold('If you have to go away', awayView(), Boolean(away))}
    ${fold('Try your own transfer', trialView(), trial.moves.length > 0 || trial.busy)}
    ${fold('Other options', `<ul class="list">${s.others.map((o) => `<li><span class="who">${said(o.week)}</span><span class="num soft">${one(o.behind)} behind</span></li>`).join('')}</ul>`)}
    ${fold('Good players few people own', `<ul class="list">${s.differentials.map((p) => `<li>${label(p.id)}<span class="num soft">£${one(p.price)}m, ${one(p.own)}%</span></li>`).join('')}</ul>`)}
    <p class="soft">Player news is refreshed about twice a day, and matches can move. Check both in FPL before the deadline.</p>`;
}

// ---------- Top 10k ----------
function topView() {
  if (!top10) return '';
  const listed = Object.entries(top10.players).map(([i, [own, , captain]]) => ({ i: Number(i), own, captain })).filter((x) => players.has(x.i)).sort((a, b) => b.own - a.own);
  const has = (i) => state.team?.ids.includes(i), percent = (n) => `${Math.round(n)}%`, rows = (list, key = 'own') => `<ul class="list">${list.map((x) => `<li>${label(x.i)}<span class="num">${percent(x[key])}</span></li>`).join('')}</ul>`;
  const missing = listed.filter((x) => !has(x.i)).slice(0, 8), chips = Object.entries(top10.chips).filter(([c]) => CHIPS[c]).map(([c, n]) => `${percent(n)} played ${CHIPS[c]}`);
  const rare = (state.team?.ids || []).filter((i) => players.has(i)).map((i) => ({ i, own: top10.players[i]?.[0] || 0 })).filter((x) => x.own < 15).sort((a, b) => a.own - b.own);
  return `<h2>What the top 10k did</h2><p class="soft">From ${top10.teams} teams picked at random, as they stood at the Gameweek ${top10.gw} deadline. Each figure can be out by about ${Math.ceil(150 / Math.sqrt(top10.teams))} points either way.</p>
    <p>${percent(top10.rolled)} made no transfer and ${percent(top10.hits)} paid for an extra one. ${chips.length ? `${chips.join(', ')}.` : 'None played a chip.'}</p>
    ${state.team ? fold('Popular with them, not in your team', rows(missing), true) + fold('In your team, rare with them', rare.length ? rows(rare) : '<p class="soft">None.</p>') : fold('Most owned', rows(listed.slice(0, 15)), true)}
    ${fold('Their captains', rows(listed.filter((x) => x.captain > 0).sort((a, b) => b.captain - a.captain).slice(0, 4), 'captain'))}
    <p class="soft">Popular does not mean best. The advice still goes by expected points.</p>`;
}

// ---------- Rivals ----------
let rivalAt = null, auto = null;
const group = (title, list, open = true) => fold(`${title} (${list.length})`, `${list.length ? `<ul class="list">${list.map((i) => `<li>${label(i)}<span class="num">${one(pointsOf(i))}</span></li>`).join('')}</ul>` : '<p class="soft">None.</p>'}`, open);
const gapText = (c, unknown) => (c?.gap != null ? `<p>${c.gap === 0 ? 'You are level.' : `You are ${Math.abs(c.gap)} points ${c.gap > 0 ? 'ahead' : 'behind'}.`} ${c.swing === null ? unknown : `This week ${Math.abs(c.swing) < 1 ? 'you are about equal' : `${c.swing > 0 ? 'you' : 'they'} are likely to gain about ${Math.round(Math.abs(c.swing))} points`}.`}</p>` : '');
function catchThem(r) {
  if (!state.team || !current() || r.ids.length < 11) return '';
  const a = againstRival(state.team, r, forecast.gw, players), name = (i) => safe(players.get(i).name);
  return `<h3>${a.chase ? 'How to catch them' : 'How to stay ahead'}</h3><ul class="facts">${a.moves.map((m) => `<li><strong>${name(m.out)} out, ${name(m.into)} in</strong>: about ${one(m.gain)} more points over ${forecast.gws.length} weeks. ${a.chase ? 'They do not own this player.' : 'They own this player, so you would be covered.'}</li>`).join('') || `<li>No single transfer helps ${a.chase ? 'against them' : 'to cover them'} right now.</li>`}
    ${a.theirCaptain ? `<li>${a.chase ? `They will probably captain ${name(a.theirCaptain)}. Captaining ${name(a.captain)} instead ${a.cost > 0.05 ? `costs about ${one(a.cost)} points on average, but` : 'costs nothing on average and'} lets you gain if ${name(a.theirCaptain)} has a quiet week.` : `They will probably captain ${name(a.theirCaptain)}. ${a.captain === a.theirCaptain ? 'Do the same, and they cannot gain on you there.' : `That player is not in your team, so your best captain is ${name(a.captain)}.`}`}</li>` : ''}</ul>
    <p class="soft">${a.chase ? 'This is for beating one person. For your overall rank, follow the advice on Home.' : 'Each line is one transfer on its own.'} Their team is from the last deadline and may have changed.</p>`;
}
const gapMark = (gap) => (gap === null ? '' : `<span class="gap num ${gap < 0 ? 'down' : 'up'}">${gap > 0 ? '+' : ''}${gap}</span>`);
const groups = (c) => group('Only you have', c.onlyMine) + group('Only they have', c.onlyTheirs) + group('You both have', c.shared, false);

function leagueView() {
  if (!league) return '';
  if (auto) {
    const r = league.leagues[auto[0]].rivals[auto[1]], c = state.team ? compareRival(state.team, r, forecast.gw, players) : null, cap = players.get(r.captain)?.name;
    return `<button class="text" data-act="rivals">All rivals</button><h2>${safe(r.name)}</h2><p class="soft">${safe(r.team)}, number ${r.rank} in ${safe(league.leagues[auto[0]].name)}. Team at the Gameweek ${league.gw} deadline.</p>
      ${gapText(c, 'One of the teams has a player no longer listed, so this week cannot be estimated.')}
      <p>${cap ? `Captained ${safe(cap)}.` : ''} ${r.chip ? `Played ${CHIPS[r.chip] || safe(r.chip)}${r.chip === 'freehit' ? ', so this team lasted one week only' : ''}.` : 'No chip played.'}</p>
      ${catchThem(r)}${c ? groups(c) : '<p>Confirm your own team to compare.</p>'}`;
  }
  return league.leagues.map((l, a) => (l.rivals.length ? `<h3>${safe(l.name)}${l.rank ? `, you are number ${l.rank}` : ''}</h3><ul class="list">${l.rivals.map((r, b) => {
    const gap = state.team?.points ? state.team.points - r.points : null;
    return `<li><button class="who" data-act="auto" data-id="${a * 100 + b}">${safe(r.name)}<small>Number ${r.rank}, ${r.points} points</small></button>${gapMark(gap)}</li>`;
  }).join('')}</ul>` : '')).join('') + '<p class="soft">Points you are ahead (+) or behind (-). The leader and those closest to you, read once after each deadline.</p>';
}
function rivalsView() {
  const mine = state.team, gw = forecast.gw;
  if (auto && league) return leagueView();
  if (rivalAt !== null && state.rivals[rivalAt]) {
    const r = state.rivals[rivalAt], c = mine && r.ids.length ? compareRival(mine, r, gw, players) : null;
    return `<button class="text" data-act="rivals">All rivals</button><h2>${safe(r.name)}</h2>
      <div class="fields"><label>Overall points<input data-rival="points" inputmode="numeric" value="${safe(r.points ?? '')}"></label></div>
      ${gapText(c, 'Add all 15 of their players to see who is likely to gain this week.')}
      <p class="soft">${r.ids.length} of 15 players added. A rival's team is visible in FPL only after the deadline.</p>
      <div class="row"><button class="main" data-act="rivalpick">Add players</button><button data-act="rivaldrop">Delete rival</button></div>
      ${catchThem(r)}${c ? groups(c) : r.ids.length ? '<p>Confirm your own team to compare.</p>' : ''}
      ${r.ids.length ? `<h3>Their players</h3><ul class="list">${r.ids.map((i) => `<li>${label(i)}<button data-act="rivalremove" data-id="${i}">Remove</button></li>`).join('')}</ul>` : ''}`;
  }
  return `<h2>Rivals</h2>${leagueView()}${league ? '<h3>Added by you</h3>' : ''}${state.rivals.length ? `<ul class="list">${state.rivals.map((r, k) => {
    const gap = mine?.points && r.points ? mine.points - r.points : null;
    return `<li><button class="who" data-act="rival" data-id="${k}">${safe(r.name)}<small>${r.ids.length} of 15 players</small></button>${gapMark(gap)}</li>`;
  }).join('')}</ul>` : '<p>Add someone from your mini-league to see which players separate you.</p>'}
    ${state.rivals.length < 10 ? '<label>Rival\'s name<input id="rivalname" maxlength="40" autocomplete="off"></label><div class="row"><button class="main" data-act="rivaladd">Add rival</button></div>' : '<p class="soft">Ten rivals is the most you can add.</p>'}
    ${topView()}`;
}
const editRival = (change) => keep({ rivals: state.rivals.map((r, k) => (k === rivalAt ? { ...r, ...change } : r)) });

// ---------- Score ----------
function aim(points) {
  const left = 39 - forecast.gw;
  if (!points || left < 1) return `<p>A finish there has taken about 2,330 to 2,530 points in recent seasons. Add your overall points on the Team tab to see what you need each week.</p>`;
  const need = (FINISH - points) / left;
  return `<p>${need > 0 ? `You need about <strong>${Math.round(need)} points a week</strong> for ${left} gameweeks to reach ${FINISH.toLocaleString('en-GB')}.` : `You have passed ${FINISH.toLocaleString('en-GB')} points.`} You have averaged ${Math.round(points / Math.max(1, forecast.gw - 1))}.</p>
    <progress max="${FINISH}" value="${Math.min(points, FINISH)}" aria-label="Points so far"></progress><p class="soft">${Number(points).toLocaleString('en-GB')} points so far. Recent seasons took between 2,330 and 2,530.</p>`;
}
let weekAt = null;
// Totals over the gameweeks where every number is known, so the bars are fair to compare.
function versus(r) {
  const full = r.rows.filter((x) => x.done && [x.advised, x.nothing, x.actual, x.average, x.top].every((n) => n !== null && n !== undefined));
  if (!full.length) return '';
  const sum = (key) => Math.round(full.reduce((n, x) => n + x[key], 0));
  return barLines([['Advice', 'advised'], ['You', 'actual'], ['No change', 'nothing'], ['Average', 'average'], ['Top 10k', 'top']].map(([name, key]) => ({ name, value: sum(key) })));
}
function scoreView() {
  const r = results(state.log, forecast.past), cell = (n) => (n === null ? '–' : n), mine = state.team?.points, line = table?.line ?? state.line, gap = mine && line ? mine - line : null;
  return `<h2>Is the advice working?</h2>
    ${r.weeks ? `<p>Over ${r.weeks} gameweek${r.weeks > 1 ? 's' : ''}, the advice scored <strong>${r.advised}</strong> and doing nothing scored <strong>${r.nothing}</strong>. ${othersLine(r)}${r.compared ? ` In the ${r.compared} you recorded, you scored ${r.actual} and the advice ${r.advisedThen}.` : ''}</p><p class="soft">A few weeks prove very little. Luck decides most single gameweeks.</p>` : '<p>Advice is saved before each deadline and cannot be changed afterwards. Results appear here once the points are final.</p>'}
    ${versus(r)}
    ${r.rows.length ? `<table class="record"><thead><tr><th>GW</th><th>Advice</th><th>No change</th><th>You</th><th>Average</th><th>Top 10k</th></tr></thead><tbody>${r.rows.map((x) => `<tr class="num"><td>${x.gw}</td>${x.done ? `<td>${cell(x.advised)}</td><td>${cell(x.nothing)}</td><td>${cell(x.actual)}</td><td>${cell(x.average)}</td><td>${cell(x.top)}</td>` : '<td colspan="5">Saved, waiting for the points</td>'}</tr>`).join('')}</tbody></table>` : ''}
    ${table?.weeks?.length > 1 ? `<h3>Your season</h3>${season(table.weeks, weekAt)}` : ''}
    ${lessonsView()}${brainsView()}${overseerView()}${guestView('adviser', 'Adviser')}${guestView('companion', 'Companion')}${guestView('scout', 'Scout Selection')}${tipsView()}
    ${fold('What eight seasons show', `<ul class="facts">${PATTERNS.map((p) => `<li>${safe(p)}</li>`).join('')}</ul><p class="soft">From FPL data since 2019/20, checked season by season because the rules change.</p>`)}
    ${seasons?.past?.length ? fold('Your earlier seasons', `<table><thead><tr><th>Season</th><th>Points</th><th>Rank</th><th>Top</th></tr></thead><tbody>${[...seasons.past].reverse().map(([n, p, k, top]) => `<tr class="num"><td>${safe(n)}</td><td>${big(p)}</td><td>${big(k)}</td><td>${top}%</td></tr>`).join('')}</tbody></table><p class="soft">FPL keeps only the final points and rank of earlier seasons, not each gameweek.</p>`) : ''}
    <h3>The top 100k</h3>${aim(mine)}
    ${table ? fold('Every gameweek so far', `<table><thead><tr><th>Gameweek</th><th>Points</th><th>Overall rank</th></tr></thead><tbody>${[...table.weeks].reverse().map(([g, p, r]) => `<tr class="num"><td>${g}</td><td>${p}</td><td>${big(r)}</td></tr>`).join('')}</tbody></table>`) : fold('Compare with rank 100,000 today', `<label>Points at rank 100,000<input id="line" inputmode="numeric" value="${safe(state.line ?? '')}"></label>
    ${gap === null ? '<p class="soft">Enter it, and your own overall points on the Team tab, to see how far away you are.</p>' : `<p>You are <strong>${Math.abs(gap)} points ${gap < 0 ? 'short of' : 'above'}</strong> the top 100k${gap < 0 && forecast.gw <= 38 ? `, or ${one(-gap / (39 - forecast.gw))} a week over the ${39 - forecast.gw} gameweeks left` : ''}.</p>`}`, gap !== null)}`;
}

// ---------- Moving around ----------
const views = { team: teamView, advice: adviceView, rivals: rivalsView, score: scoreView };
function show() {
  const was = document.activeElement, held = $('view').contains(was) && was.dataset?.act ? `[data-act="${was.dataset.act}"]${was.dataset.id ? `[data-id="${was.dataset.id}"]` : ''}` : null;
  $('view').innerHTML = views[tab]();
  if (held) $('view').querySelector(held)?.focus({ preventScroll: true });       // The screen is drawn again, so keep the reader's place.
  for (const b of document.querySelectorAll('nav button')) if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  pill(document.querySelector('nav'));
}
const ORDER = ['advice', 'team', 'rivals', 'score'];
function go(next) { const way = Math.sign(ORDER.indexOf(next) - ORDER.indexOf(tab)); tab = next; moving = null; $('toast').textContent = ''; show(); scrollTo(0, 0); slide($('view'), way); countUp($('view')); $('view').focus({ preventScroll: true }); }
function choose(accept, multiple, then) {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept, multiple });
  input.onchange = () => then(input.files);
  input.click();
}
const refresh = () => { const el = $('todo'); if (el) el.innerHTML = todo(problems()); };

const acts = {
  pictures: () => choose('image/*', true, addPictures),
  fpl: () => { fromFpl(); show(); toast('Team loaded. Check it, then confirm.'); },
  madeit: () => { keep({ team: afterMoves(state.team, advice.sum.week, players) }); draft = null; advice = null; trial = blankTrial(); show(); toast('Noted. Gaffer now uses your new team.'); },
  fplagain: () => { if (adopt(true)) { show(); toast('Your team was loaded from FPL.'); } else toast('That team has a player who has left the league. Change it by hand.'); },
  paste: pasteSheet,
  copyask: async () => { try { await navigator.clipboard.writeText(QUESTION); toast('Question copied.'); } catch { byHand(); toast('Select the question and copy it yourself.'); } },
  owntype: () => ownSheet(),
  ownsave: () => ownSave(),
  ownoff: () => { keep({ own: { gw: forecast.gw, off: true, at: Date.now() } }); show(); toast('Removed. Gaffer is back to your normal team.'); },
  clip: async () => {
    let text;
    try { text = await navigator.clipboard.readText(); } catch { byHand(); $('answer').focus(); toast('This browser did not allow it. Hold your finger in the box and choose Paste.'); return; }
    if (text.trim() === QUESTION) { toast('That is the question. Copy the Companion\'s answer first.'); return; }
    if (useText(text)) { $('sheet').close(); show(); }
  },
  useanswer: () => { if (useText($('answer').value)) { $('sheet').close(); show(); } },
  pick: () => picker('Pick a player', () => draft.ids, 'add'),
  add: (i) => { if (draft.ids.length >= 15) { toast('You already have 15 players. Remove one first.'); return; } draft.ids.push(i); picker.again(); show(); toast(`${players.get(i).name} added.`); },
  player: (i) => playerSheet(i),
  accept: (i) => { draft.check = draft.check.filter((x) => x !== i); show(); },
  captain: (i) => { if (draft.vice === i) draft.vice = draft.captain; draft.captain = i; $('sheet').close(); show(); },
  vice: (i) => { if (draft.captain === i) draft.captain = draft.vice; draft.vice = i; $('sheet').close(); show(); },
  sell: (i) => { const v = Number($('sell').value); if (!(v >= 3 && v <= 25)) { toast('Enter a price such as 7.6.'); return; } draft.sell[i] = v; draft.check = draft.check.filter((x) => x !== i); $('sheet').close(); show(); },
  remove: (i) => { draft.ids = draft.ids.filter((x) => x !== i); draft.check = draft.check.filter((x) => x !== i); if (draft.bench?.includes(i)) draft.bench = null; for (const r of ['captain', 'vice']) if (draft[r] === i) draft[r] = null; $('sheet').close(); show(); },
  clear: () => { draft = blank(); show(); },
  confirm: confirmTeam,
  recheck: () => { if ($('sheet').open) $('sheet').close(); openDraft(); go('team'); },
  trypick: () => {
    trial.out = Number($('sellwho').value);
    picker(`Who replaces ${players.get(trial.out).name}?`, () => [...state.team.ids, ...trial.moves.map((m) => m.into)], 'tryin');
    $('line').value = players.get(trial.out).pos; $('line').disabled = true; picker.again();
  },
  tryin: (i) => { trial.moves.push({ out: trial.out, into: i }); trial.out = null; $('sheet').close(); tryMoves(); },
  tryclear: () => { trial = blankTrial(); show(); },
  again: () => { advice = null; show(); },
  away: () => findAway(),
  mark: (n) => { const i = Math.floor(n / 2), on = n % 2 === 1, next = { ...(telling || marks()) }; if (next[i] === on) delete next[i]; else next[i] = on; telling = next; show(); },
  usenews: () => useNews(telling || {}),
  unmark: () => useNews({}),
  update: async () => { const before = forecast.made; await reload(true); toast(forecast.made === before ? 'No newer forecasts yet.' : 'Forecasts updated.'); },
  about: (i) => aboutSheet(i),
  mine: (i) => aboutSheet(i, true),
  swap: (i) => { moving = i; $('sheet').close(); show(); document.querySelector('.field')?.scrollIntoView({ block: 'center' }); toast(`Tap a lit player to swap with ${players.get(i).name}.`); },
  swapstop: () => { moving = null; show(); },
  swapto: (i) => { if (i === moving) { moving = null; show(); return; } const a = players.get(moving).name; travel($('view'), () => keepLineUp(swapped(lineUp(state.team), moving, i))); toast(`${a} and ${players.get(i).name} swapped. Save it in FPL too.`); },
  armcap: (i) => { keepLineUp(withArmband(lineUp(state.team), 'captain', i)); toast(`${players.get(i).name} is captain here. Save it in FPL too.`); },
  armvice: (i) => { keepLineUp(withArmband(lineUp(state.team), 'vice', i)); toast(`${players.get(i).name} is vice-captain here. Save it in FPL too.`); },
  rivals: () => { rivalAt = null; auto = null; show(); },
  auto: (k) => { auto = [Math.floor(k / 100), k % 100]; show(); scrollTo(0, 0); },
  rival: (k) => { rivalAt = k; show(); },
  rivaladd: () => { const name = $('rivalname').value.trim(); if (!name) { toast('Enter a name first.'); return; } keep({ rivals: [...state.rivals, { name, ids: [], points: null }] }); rivalAt = state.rivals.length - 1; show(); },
  rivalpick: () => picker('Add their players', () => state.rivals[rivalAt].ids, 'rivalplayer'),
  rivalplayer: (i) => { const r = state.rivals[rivalAt]; if (r.ids.length >= 15) { toast('They already have 15 players.'); return; } editRival({ ids: [...r.ids, i] }); picker.again(); show(); toast(`${players.get(i).name} added.`); },
  rivalremove: (i) => { editRival({ ids: state.rivals[rivalAt].ids.filter((x) => x !== i) }); show(); },
  rivaldrop: () => { if (!confirm('Delete this rival?')) return; keep({ rivals: state.rivals.filter((_, k) => k !== rivalAt) }); rivalAt = null; show(); },
  backup: () => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([toBackup(state)], { type: 'application/json' })), download: `fpl-agent-backup-${new Date().toISOString().slice(0, 10)}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); keep({ backupAt: new Date().toISOString() }); toast('Backup saved to your downloads.'); },
  restore: () => choose('.json,application/json', false, async ([file]) => { if (!file) return; try { const made = fromBackup(await file.text()); if (state.team && !confirm('Replace what is on this device with the backup?')) return; keep(made); draft = null; advice = null; show(); toast('Backup opened.'); } catch (error) { toast(error.message); } }),
  close: () => $('sheet').close(),
  week: (g) => { weekAt = g; show(); },
};
document.addEventListener('click', (event) => {
  const b = event.target.closest('button');
  if (!b || !forecast) return;
  if (b.dataset.tab) go(b.dataset.tab);
  else if (b.dataset.act) acts[b.dataset.act]?.(Number(b.dataset.id));
});
document.addEventListener('input', ({ target }) => {
  if (target.dataset.field) { draft[target.dataset.field] = target.value.trim().replace(',', target.dataset.field === 'bank' ? '.' : ''); refresh(); }
  if (target.dataset.rival) editRival({ points: target.value.replace(/\D/g, '') ? Number(target.value.replace(/\D/g, '')) : null });
  if (target.id === 'line') keep({ line: Number(target.value.replace(/\D/g, '')) || null });
});
document.addEventListener('change', ({ target }) => {
  const half = forecast?.gw <= 19 ? 'first' : 'second';
  if (target.dataset.chip) { draft.used[half] = target.checked ? [...draft.used[half], target.dataset.chip] : draft.used[half].filter((c) => c !== target.dataset.chip); }
  if ('saved' in target.dataset) { draft.saved = target.checked; refresh(); }
  if (target.dataset.rival || target.id === 'line') show();
});

// The laptop has the plain file. Online there is only the locked one, which needs the key once per device.
async function getForecast() {
  const key = takeKey();
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    const reply = await fetch('data/forecast.json', { cache: 'no-cache' });
    if (reply.ok) return reply.json();
  }
  const locked = await fetch('data/forecast.lock', { cache: 'no-cache' });
  if (!locked.ok) throw new Error();
  if (!key) throw new Error('key');
  try { return await unlock(await locked.arrayBuffer(), key); } catch { throw new Error('key'); }
}
// What was read from FPL for the owner: plain files on the laptop, locked ones online.
async function getPart(name) {
  try {
    if (['localhost', '127.0.0.1'].includes(location.hostname)) { const mine = await fetch(`data/${name}.json`, { cache: 'no-cache' }); if (mine.ok) return await mine.json(); }
    const locked = await fetch(`data/${name}.lock`, { cache: 'no-cache' });
    return locked.ok ? await unlock(await locked.arrayBuffer(), takeKey()) : null;
  } catch { return null; }
}
async function getMine() {
  const [team, sums, them, best, log, old] = await Promise.all(['team', 'table', 'rivals', 'top', 'log', 'history'].map(getPart));
  seasons = old || seasons;
  if (log) keep({ log: joinLogs(state.log, log) });      // The online record is kept even in weeks when the app was not opened.
  fpl = team || fpl; table = sums || table; top10 = best || top10; league = joined(them || league, table);
}
// The points and rank on this device follow the newest table.
function settle() { adopt(); if (state.team && table) keep({ team: { ...state.team, points: table.points, rank: table.rank } }); }
const INSIDE = /; wv\)/.test(navigator.userAgent);
function askKey() {
  // A link tapped in a chat app can open inside that app, which cannot see what Chrome has saved.
  const inside = INSIDE, here = `${location.host}${location.pathname}`;
  $('view').innerHTML = `${inside ? `<h2>Open this in the Gaffer app</h2><p>This page opened inside another app, so your team is not here. It is still safe in Gaffer.</p>
    <p>Close this page and tap <strong>Gaffer</strong> on your home screen, or:</p>
    <p><a class="button" href="intent://${here}#Intent;scheme=https;package=com.android.chrome;end">Open in Chrome</a></p>` : ''}<h2>Enter your key</h2><p>This device needs your forecast key once. Tap <strong>Open Gaffer with my key</strong> under any Gaffer message in Telegram, or paste the key here.</p>
    <label>Forecast key<input id="key" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="row"><button class="main" id="usekey">Save key</button></div>`;
  $('usekey').onclick = () => { if (!goodKey($('key').value)) { toast('That is not a complete key. Copy all of it.'); return; } keepKey($('key').value); location.reload(); };
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// Opened again after a while: fetch what is new, but never while a team is being edited.
let looked = Date.now(), looking = false;
async function reload(now = false) {
  if (!forecast || looking || (!now && Date.now() - looked < 15 * 60000)) return;
  looking = true;
  try {
    const next = await getForecast();
    looked = Date.now();
    if (next.made === forecast.made && JSON.stringify(next.lineups) === JSON.stringify(forecast.lineups)) return;
    if ((draft && tab === 'team') || reading || $('sheet').open) { looked = 0; return; }
    forecast = next; advice = null; trial = blankTrial();
    await getMine(); players = withNews(forecast, news()); settle(); clock(); show();
  } catch { /* Offline: the forecasts on screen stay, with their age. */ } finally { looking = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { reload(); update(); } });

// A newer app online replaces this one, but never while a team is being added or a sheet is open.
async function update() {
  const opened = Date.now(), version = await newer();
  if (!version && await missing()) { await fetchNew(BUILT); return; }      // The same version, saved whole this time.
  // It is downloaded quietly. If that took a moment, it is simply there the next time the app opens.
  if (version && await fetchNew(version) && Date.now() - opened < 6000 && !draft?.ids.length && !reading && !$('sheet').open) location.reload();
}

window.gafferStarted = true;
pullToClose($('sheet'));
addEventListener('resize', () => pill(document.querySelector('nav')));
$('view').innerHTML = '<div class="hello"><img src="board-192.png" width="112" height="112" alt=""><p>Loading forecasts.</p></div>';
const slow = setTimeout(() => {
  $('view').innerHTML = '<h2>The connection is slow</h2><p>Gaffer is still trying. You can wait, or try again.</p><div class="row"><button class="main" id="again">Try again</button></div>';
  $('again').onclick = () => location.reload();
}, 15000);
try {
  forecast = await getForecast();
  players = withNews(forecast, state.news);
  await getMine();
  players = withNews(forecast, news());
  clearTimeout(slow);
  clock(); setInterval(clock, 30000);
  const shared = location.hash === '#shared';
  if (!shared) { update(); settle(); }
  if (shared) await openShared(); else go(state.team ? 'advice' : 'team');
} catch (error) { clearTimeout(slow); if (error.message === 'key') askKey(); else $('view').innerHTML = '<p class="note">The forecasts could not be loaded. Check your connection and open the app again.</p>'; }
