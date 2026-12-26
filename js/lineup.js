// Moving players between the eleven and the bench on the Team screen, by FPL's own rules. eleven = { starters, bench, captain, vice };
// the first place on the bench is the goalkeeper's.
export function swapOptions(eleven, i, players) {
  const pos = (x) => players.get(x)?.pos, out = eleven.starters.includes(i), others = [...eleven.starters, ...eleven.bench].filter((x) => x !== i);
  if (pos(i) === 1) return others.filter((x) => pos(x) === 1);
  return others.filter((x) => {
    if (pos(x) === 1 || !pos(x)) return false;
    if (eleven.starters.includes(x) === out) return !out;      // Two on the bench change places; two starters have nothing to swap.
    const [leaves, comes] = out ? [i, x] : [x, i], count = [0, 0, 0, 0, 0];
    for (const y of eleven.starters) count[pos(y === leaves ? comes : y)] += 1;
    return count[2] >= 3 && count[3] >= 2 && count[4] >= 1;
  });
}
// The armband goes to the player who comes in, as in FPL.
export function swapped(eleven, a, b) {
  const turn = (x) => (x === a ? b : x === b ? a : x), across = eleven.starters.includes(a) !== eleven.starters.includes(b), arm = (x) => (across ? turn(x) : x);
  return { starters: eleven.starters.map(turn), bench: eleven.bench.map(turn), captain: arm(eleven.captain), vice: arm(eleven.vice) };
}
export function withArmband(eleven, role, i) {
  const other = role === 'captain' ? 'vice' : 'captain';
  return { ...eleven, [role]: i, [other]: eleven[other] === i ? eleven[role] : eleven[other] };
}
