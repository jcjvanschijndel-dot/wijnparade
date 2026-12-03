// Volgbalk onderin: vraagt bezoekers De Wijnparade te volgen op Instagram.
// Blokkeert niets, verschijnt na een paar seconden of wat scrollen, en komt niet
// meer terug na wegklikken of als iemand al heeft bevestigd te volgen (wp-gate,
// dezelfde sleutel als de volgvraag van de studiehulp en de wijnquiz).
// Wordt bij de build in elke pagina gezet door inject-follow-bar.js.
(function () {
  var KEY_GATE = 'wp-gate', KEY_BAR = 'wp-follow-bar';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  if (get(KEY_GATE) === '1' || get(KEY_BAR) === 'closed') return;

  var en = /^\/en(\/|$)/.test(location.pathname);
  var T = en
    ? { text: 'Follow <strong>@de_wijnparade</strong> for wine tips and new wine hotspots', btn: 'Follow', close: 'Close' }
    : { text: 'Volg <strong>@de_wijnparade</strong> voor wijntips en nieuwe wijn hotspots', btn: 'Volgen', close: 'Sluiten' };
  var URL = 'https://www.instagram.com/de_wijnparade/';

  var css = '#wp-fbar{position:fixed;left:0;right:0;bottom:0;z-index:9999;display:flex;justify-content:center;'
    + 'padding:0 max(12px,env(safe-area-inset-right,0px)) calc(12px + env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px));'
    + 'pointer-events:none;transform:translateY(120%);transition:transform .35s ease}'
    + '#wp-fbar.on{transform:none}'
    + '#wp-fbar .in{pointer-events:auto;display:flex;align-items:center;gap:12px;max-width:560px;width:100%;box-sizing:border-box;'
    + 'background:#1e3a8a;color:#fff;border-radius:14px;padding:10px 10px 10px 16px;box-shadow:0 8px 28px rgba(0,0,0,.25);'
    + 'font:500 14px/1.35 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}'
    + '#wp-fbar .tx{flex:1;min-width:0}'
    + '#wp-fbar a{flex:none;background:linear-gradient(45deg,#f9a03f,#e1306c 55%,#833ab4);color:#fff;text-decoration:none;'
    + 'font-weight:700;padding:9px 14px;border-radius:10px;white-space:nowrap}'
    + '#wp-fbar button{flex:none;background:none;border:0;color:#fff;opacity:.75;font-size:22px;line-height:1;padding:4px 6px;cursor:pointer}'
    + '#wp-fbar button:hover{opacity:1}'
    + '@media print{#wp-fbar{display:none}}';

  function show() {
    if (document.getElementById('wp-fbar')) return;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var bar = document.createElement('div'); bar.id = 'wp-fbar'; bar.setAttribute('role', 'complementary');
    bar.innerHTML = '<div class="in"><span class="tx">🍷 ' + T.text + '</span>'
      + '<a href="' + URL + '" target="_blank" rel="noopener">' + T.btn + '</a>'
      + '<button type="button" aria-label="' + T.close + '">×</button></div>';
    document.body.appendChild(bar);
    requestAnimationFrame(function () { requestAnimationFrame(function () { bar.className = 'on'; }); });
    function hide(val) { set(KEY_BAR, val); bar.className = ''; setTimeout(function () { bar.remove(); }, 400); }
    bar.querySelector('button').addEventListener('click', function () { hide('closed'); });
    bar.querySelector('a').addEventListener('click', function () { set(KEY_GATE, '1'); hide('closed'); });
  }

  var done = false;
  function trigger() {
    if (done) return; done = true;
    window.removeEventListener('scroll', onScroll);
    show();
  }
  function onScroll() {
    var h = document.documentElement.scrollHeight - innerHeight;
    if (h > 0 && scrollY / h > 0.3) trigger();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  setTimeout(trigger, 8000);
})();
