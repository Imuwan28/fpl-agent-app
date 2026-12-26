// What happened in the last finished gameweek, from the table and the saved advice.
import { results } from './score.js';

export function review(table, log, past) {
  const b = table?.before;
  if (!b || b.gw >= table.gw || !table.line || !b.line) return null;
  const all = results(log || {}, past), row = all.rows.find((r) => r.gw === table.gw && r.done) || {};
  return {
    gw: table.gw, points: table.gwPoints, climbed: b.rank - table.rank, rank: table.rank,
    gap: table.line - table.points, closer: (b.line - b.points) - (table.line - table.points),
    advised: row.advised ?? null, nothing: row.nothing ?? null, actual: row.actual ?? null, average: row.average ?? null, top: row.top ?? null, record: othersLine(all),
    leagues: table.leagues.map((l, k) => ({ name: l.name, rank: l.rank, was: (b.leagues[k]?.name === l.name ? b.leagues[k] : b.leagues.find((x) => x.name === l.name))?.rank })).filter((l) => l.rank && l.was && l.rank !== l.was),
  };
}

// The advice so far against the average manager and the top 10k. Empty until there is something to compare.
export function othersLine(all) {
  const part = (x, who) => (x.weeks ? `${x.advised} against ${x.other} for ${who} (${x.weeks} gameweek${x.weeks === 1 ? '' : 's'})` : null);
  const parts = [part(all.average, 'the average manager'), part(all.top, 'the top 10k')].filter(Boolean);
  return parts.length ? `The advice so far: ${parts.join(', and ')}.` : '';
}

const big = (n) => Number(n).toLocaleString('en-GB'), pts = (n) => `${n} point${n === 1 ? '' : 's'}`;
export function reviewLines(r) {
  const said = [`You scored ${pts(r.points)}. ${r.climbed === 0 ? 'Your rank did not change' : `You ${r.climbed > 0 ? 'climbed' : 'fell'} ${big(Math.abs(r.climbed))} places`}, to ${big(r.rank)}.`,
    `${r.gap > 0 ? `You are ${pts(r.gap)} behind the top 100k` : `You are in the top 100k, ${pts(-r.gap)} clear`}${r.closer === 0 ? ', the same as before' : `, ${pts(Math.abs(r.closer))} ${r.closer > 0 ? 'better' : 'worse'} than a week ago`}.`];
  if (r.advised !== null) {
    said.push(`The advice scored ${r.advised}${r.nothing !== null ? `, and changing nothing ${r.nothing}` : ''}.${r.actual !== null ? ` Your team scored ${r.actual}, ${r.actual === r.advised ? 'the same as the advice' : `${Math.abs(r.actual - r.advised)} ${r.actual > r.advised ? 'more' : 'less'} than the advice`}.` : ''}`);
  }
  const others = [r.average ? `the average manager scored ${r.average}` : '', r.top ? `a sample of the top 10k ${r.top}` : ''].filter(Boolean).join(' and ');
  if (others) said.push(`${others[0].toUpperCase()}${others.slice(1)}.`);
  if (r.record) said.push(r.record);
  for (const l of r.leagues) said.push(`${l.name}: number ${l.was} to number ${l.rank}.`);
  return said;
}
