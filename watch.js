// Runs apart from the app. If the app's own code has not started, it offers the repair instead of waiting for ever.
setTimeout(() => {
  if (window.gafferStarted) return;
  document.getElementById('view').innerHTML = '<h2>Gaffer did not start</h2><p>The connection may be slow. You can wait, or repair the app. Your team and key are kept.</p><p><a class="button" href="start.html">Repair and open</a></p>';
}, 12000);
