// The app itself opens from the saved copy at once. Forecasts and teams are the newest when online, the last ones when not.
const STORE = 'gaffer-2', OLD = 'fpl-agent-1';
// Downloads every file of the newest version, and only then replaces the saved copy. Returns its number, or null.
async function collect() {
  try {
    const get = async (path) => { const reply = await fetch(path, { cache: 'no-store', signal: AbortSignal.timeout(60000) }); if (!reply.ok) throw new Error(path); return reply; };
    const { version, files } = await (await get('version.json')).json();
    const got = await Promise.all(files.map(async (path) => [path, await get(`${path}?v=${version}`)]));
    const number = got.find(([path]) => path.endsWith('/version.js'))[1];
    if (!(await number.clone().text()).includes(`'${version}'`)) return null;      // The site is still changing over.
    const whole = await Promise.all(got.map(async ([path, reply]) => [path, await reply.blob(), reply.headers.get('content-type')]));
    const store = await caches.open(STORE), at = (path) => new URL(path, self.registration.scope).href;
    for (const [path, body, type] of whole) {
      const made = () => new Response(body, { headers: { 'content-type': type } });
      await store.put(at(path), made());
      if (path === 'index.html') await store.put(at(''), made());
    }
    // Each version has its own folder. The one before stays for a page that is still open; older ones go.
    const folder = (url) => url.match(/\/js-[0-9a-f]+\//)?.[0], keys = (await store.keys()).map((r) => r.url), all = [...new Set(keys.map(folder).filter(Boolean))];
    const now = `/js-${version}/`, keep = [now, all.filter((f) => f !== now).at(-1)];
    for (const url of keys) if (folder(url) && !keep.includes(folder(url))) await store.delete(url);
    return version;
  } catch { return null; }
}
self.addEventListener('install', (event) => { self.skipWaiting(); event.waitUntil(collect()); });
self.addEventListener('message', (event) => { if (event.data === 'renew') event.waitUntil(collect().then((version) => event.ports[0].postMessage(version))); });
self.addEventListener('activate', (event) => event.waitUntil(caches.delete(OLD).then(() => self.clients.claim())));
// Something shared from another app: put it aside on this device and open the app, which reads it and deletes it.
async function takeIn(request) {
  try {
    const form = await request.formData(), shelf = 'fpl-agent-shared';
    await caches.delete(shelf);
    const box = await caches.open(shelf), files = form.getAll('pictures').filter((f) => f.size).slice(0, 6);
    await Promise.all(files.map((f, k) => box.put(new URL(`shared/${k}`, self.registration.scope).href, new Response(f))));
    const text = form.get('text') || form.get('title');
    if (text) await box.put(new URL('shared/text', self.registration.scope).href, new Response(text));
  } catch { /* The app says that nothing arrived. */ }
  return new Response(null, { status: 303, headers: { location: `${self.registration.scope}#shared` } });
}
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'POST' && request.url === new URL('share', self.registration.scope).href) { event.respondWith(takeIn(request)); return; }
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin || request.url.includes('/version.json')) return;
  event.respondWith((async () => {
    const store = await caches.open(STORE), big = !request.url.includes('/data/');      // Only collect() saves the app's own files, all together, so old and new never mix.
    if (big) { const held = await store.match(request, { ignoreSearch: true }); if (held) return held; }
    try {
      const fresh = fetch(request, big ? {} : { cache: 'no-cache' }).then(async (reply) => { if (reply.ok && /\/(data|vendor)\//.test(request.url)) await store.put(request, reply.clone()); return reply; });
      const held = await store.match(request, { ignoreSearch: true });
      if (!held) return await fresh;
      // On a stalled connection the saved copy is shown after three seconds. The new one is still stored when it comes.
      event.waitUntil(fresh.catch(() => {}));
      return await Promise.race([fresh, new Promise((done) => setTimeout(() => done(held), 3000))]);
    } catch (error) {
      const held = await store.match(request, { ignoreSearch: true });
      if (held) return held;
      throw error;
    }
  })());
});
