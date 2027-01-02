// The way in from Telegram: it keeps the key and opens the app, with its saved copy left alone. Without a key it is the way back
// when the app will not start: it drops the saved copy, but only once the site answers. The team and scores are never touched.
(function () {
  const view = document.getElementById('view'), key = (location.hash.match(/^#key=([\w-]{43}=?)$/) || [])[1];
  async function fresh() {
    view.innerHTML = '<p>Getting Gaffer ready.</p>';
    try { if (key) localStorage.setItem('fpl-agent-key', key); } catch { /* The app will ask for it. */ }
    if (key) { location.replace('./'); return; }
    try { if (!(await fetch('version.json', { cache: 'no-store' })).ok) throw new Error(); } catch {
      view.innerHTML = '<h2>No connection</h2><p>Your saved copy was kept. Try again when you are online.</p><div class="row"><button id="stay">Try again</button></div>';
      document.getElementById('stay').onclick = fresh;
      return;
    }
    try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch { /* None here. */ }
    try { for (const name of await caches.keys()) if (name !== 'fpl-agent-shared') await caches.delete(name); } catch { /* None here. */ }
    location.replace(`./?fresh=${Date.now()}`);
  }
  if (key && /; wv\)/.test(navigator.userAgent)) {
    view.innerHTML = `<h2>Open Gaffer in Chrome</h2><p>Your key is ready. Open Chrome once, and this phone will remember it.</p>
      <p><a class="button" href="intent://${location.host}${location.pathname}#key=${key}#Intent;scheme=https;package=com.android.chrome;end">Open in Chrome</a></p><div class="row"><button id="stay">Just look at it here</button></div>`;
    document.getElementById('stay').onclick = fresh;
  } else fresh();
})();
