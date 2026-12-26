// Which copy of the app this is. online/build_site.sh writes the real number; the laptop keeps 'laptop' and never checks.
export const BUILT = 'e2c384298122';

// The number of the newer version online, or null.
export async function newer(built = BUILT, get = fetch) {
  if (built === 'laptop') return null;
  try {
    const reply = await get('version.json', { cache: 'no-store' }), { version } = reply.ok ? await reply.json() : {};
    return version && version !== built ? version : null;
  } catch { return null; }
}
// True when this device has no whole copy of the app to open offline, because an earlier download was cut off. It waits for a first download to end.
export async function missing(built = BUILT, store = globalThis.caches, worker = globalThis.navigator?.serviceWorker) {
  if (built === 'laptop' || !store || !worker) return false;
  try { await worker.ready; return !(await store.match('index.html', { ignoreSearch: true })); } catch { return false; }
}
// Asks the service worker to download the whole new version beside the old one. The old copy is only replaced when all of it has arrived.
export async function fetchNew(version, seen = sessionStorage, worker = navigator.serviceWorker, wait = 120000) {
  if (!worker || seen.getItem('renewed') === version) return false;      // Done already: never go round in circles.
  const active = (await worker.ready).active, line = new MessageChannel();
  const done = await new Promise((tell) => {
    const timer = setTimeout(() => tell(false), wait);
    line.port1.onmessage = ({ data }) => { clearTimeout(timer); tell(data === version); };
    active.postMessage('renew', [line.port2]);
  });
  line.port1.close();
  if (done) seen.setItem('renewed', version);
  return done;
}
