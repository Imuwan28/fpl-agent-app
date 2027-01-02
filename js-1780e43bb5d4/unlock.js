// Opens the locked forecasts. The key stays on this device; it arrives once, after the # in the owner's own link.
const NAME = 'fpl-agent-key';
const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export function goodKey(text) {
  try { return bytes(text.trim()).length === 32; } catch { return false; }
}
export function takeKey(place = location, store = localStorage) {
  const given = place.hash.match(/^#key=([\w-]+)$/)?.[1];
  if (given && goodKey(given)) store.setItem(NAME, given);
  if (given || place.search?.startsWith('?fresh=')) history.replaceState(null, '', place.pathname + (given ? '' : place.hash));
  return store.getItem(NAME);
}
export const keepKey = (text, store = localStorage) => store.setItem(NAME, text.trim());

export async function unlock(locked, text) {
  const key = await crypto.subtle.importKey('raw', bytes(text), 'AES-GCM', false, ['decrypt']), all = new Uint8Array(locked);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12))));
}
