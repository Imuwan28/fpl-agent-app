// Where the owner stands, from the table read after each finished gameweek.
export const FINISH = 2450;      // A finish in the top 100k has taken about 2,330 to 2,530 points in recent seasons.

// Points behind (+) or ahead (-) of rank 100,000, and what that means each week.
export function chase(points, line, gw) {
  const left = 39 - gw;
  if (!points || !line || left < 1) return null;
  return { behind: line - points, left, faster: (line - points) / left, need: Math.max(0, (FINISH - points) / left) };
}

// Rivals' picks are read after the deadline, points after the last match. The newest points win, so gaps compare like with like.
export function joined(league, table) {
  if (!league || !table) return league;
  return { ...league, leagues: league.leagues.map((l, k) => {
    const t = table.leagues.find((x, n) => x.name === l.name && (n === k || table.leagues.filter((y) => y.name === l.name).length === 1));
    if (!t) return l;
    return { ...l, rank: t.rank ?? l.rank, rivals: l.rivals.map((r) => {
      const row = t.rows.find((x) => x.name === r.name && x.team === r.team);
      return row ? { ...r, points: row.points, rank: row.rank } : r;
    }).sort((a, b) => a.rank - b.rank) };
  }) };
}

// One line a league: who to catch, or who is chasing.
export function leagueLine(l, points) {
  const above = l.rivals.filter((r) => r.points > points).sort((a, b) => a.points - b.points)[0], below = l.rivals.filter((r) => r.points <= points).sort((a, b) => b.points - a.points)[0];
  if (above) return { name: l.name, rank: l.rank, who: above.name, gap: points - above.points };
  return below ? { name: l.name, rank: l.rank, who: below.name, gap: points - below.points } : null;
}
