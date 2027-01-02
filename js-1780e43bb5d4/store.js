// Everything is kept on this device only.
const KEY = 'fpl-agent', EMPTY = { version: 1, team: null, rivals: [], log: {}, line: null, backupAt: null };

export function load(box = localStorage) {
  try {
    const saved = JSON.parse(box.getItem(KEY));
    return saved && saved.version === 1 ? { ...EMPTY, ...saved } : { ...EMPTY };
  } catch { return { ...EMPTY }; }
}
export function save(state, box = localStorage) { box.setItem(KEY, JSON.stringify(state)); }

export function toBackup(state) { return JSON.stringify({ app: 'fpl-agent', ...state }, null, 1); }
export function fromBackup(text) {
  let made;
  try { made = JSON.parse(text); } catch { throw new Error('This is not a Gaffer backup file.'); }
  const idList = (x) => Array.isArray(x) && x.every(Number.isInteger);
  if (made?.app !== 'fpl-agent' || made.version !== 1 || !Array.isArray(made.rivals) || typeof made.log !== 'object'
    || (made.team && !idList(made.team.ids)) || !made.rivals.every((r) => idList(r.ids) && typeof r.name === 'string')) {
    throw new Error('This is not a Gaffer backup file.');
  }
  const { app, ...state } = made;
  return { ...EMPTY, ...state };
}
