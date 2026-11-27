(function () {
  'use strict';
  var settings = window.jarvisConfig;
  var sheetId = String(settings.sheetId || '').trim();
  var sheet = /^[a-zA-Z0-9_-]{10,}$/.test(sheetId)
    ? 'https://docs.google.com/spreadsheets/d/' + sheetId + '/gviz/tq' : '';
  var feedUrl = String(settings.feedUrl || '').trim();
  var demo = !sheetId && !feedUrl;
  var tabs = [
    { name: 'Apps', range: 'A1:M', key: 'apps' },
    { name: 'Incidents', range: 'A1:E', key: 'incidents' },
    { name: 'Product Metrics', range: 'A1:AJ', key: 'products' },
    { name: 'Daily Trends', range: 'A1:M', key: 'daily' },
    { name: 'Portfolio', range: 'A1:K', key: 'portfolio' },
    { name: 'Portfolio Breakdowns', range: 'A1:G', key: 'breakdowns' },
    { name: 'Store Proceeds', range: 'A1:H', key: 'store' }
  ];
  var cacheKey = 'jarvis-feed-v1:' + (feedUrl || sheetId);
  var fxCurrency = /^[A-Z]{3}$/.test(settings.reportCurrency) ? settings.reportCurrency : '';
  var fxKey = 'jarvis-fx-v1:' + fxCurrency;
  var fx = { rates: {}, checkedAt: 0 }, lastFxAttempt = 0;
  var freshMs = (Number(settings.healthFreshMinutes) || 1500) * 60000;
  var modes = ['Call', 'Focus', 'Studio'], mode = 'Call', selection = 0, page = -1, pageSize = 6;
  var started = Date.now(), pageSince = Date.now(), remoteMode, fetching = {}, serial = 0;
  var connected = false, incidentsOnline = demo;
  var state = demo ? window.jarvisDemo : emptyState();
  var buttons = document.querySelectorAll('nav button');
  var callBackdrop = document.getElementById('call-scenes');
  var callScenes = settings.callSchedule;
  var scheduledCallScene = -1, callScene = -1, lastCallTick = 0;
  function emptyState() {
    var empty = { asOf: '' };
    tabs.forEach(function (tab) { empty[tab.key] = []; });
    return empty;
  }
  function el(id) { return document.getElementById(id); }
  // Times follow the configured zone, not the device's: a TV is often set to another one.
  var clockFormat;
  try {
    clockFormat = new Intl.DateTimeFormat('en-GB', { timeZone: settings.timeZone, hour: '2-digit', minute: '2-digit', hour12: false });
  } catch (error) {
    clockFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  function timeLabel(iso) {
    var d = new Date(iso);
    return isNaN(d.getTime()) ? 'unknown' : clockFormat.format(d);
  }
  function pad(n) { return ('0' + n).slice(-2); }
  function value(row, i) { return row[i] === undefined || row[i] === null || row[i] === '' ? '—' : String(row[i]); }
  function fresh(s) { return !!s && Math.abs(Date.now() - Date.parse(s)) < freshMs; }
  function cell(parent, text) { var td = document.createElement('td'); td.textContent = text; parent.appendChild(td); return td; }
  function graph(td, values) {
    var points = values.map(function(v) { return v == null || v === '' ? NaN : Number(v); });
    var finite = points.filter(isFinite);
    if (!finite.length) { td.textContent = '—'; return; }
    var canvas = document.createElement('canvas'); canvas.width = 224; canvas.height = 48; td.appendChild(canvas);
    var ctx = canvas.getContext('2d'), min = Math.min.apply(null, finite), max = Math.max.apply(null, finite);
    var previous = false;
    var palette = getComputedStyle(document.documentElement);
    ctx.lineWidth = 3;
    ctx.strokeStyle = palette.getPropertyValue('--studio-accent').trim();
    ctx.fillStyle = palette.getPropertyValue('--studio-glow-text').trim();
    ctx.beginPath();
    points.forEach(function(v, i) {
      if (!isFinite(v)) { previous = false; return; }
      var x = 5 + i * 35, y = max === min ? 24 : 41 - (v-min) / (max-min) * 34;
      if (previous) ctx.lineTo(x,y); else ctx.moveTo(x,y);
      ctx.fillRect(x-2,y-2,4,4); previous = true;
    });
    ctx.stroke();
  }
  function render() {
    var open = state.incidents.filter(function(r) { return r[0] && !r[4]; });
    var banner = el('incident');
    banner.hidden = mode !== 'Focus' || !open.length || !incidentsOnline;
    banner.textContent = banner.hidden ? '' : open[0][1] + ' · ' + open[0][2];
    el('call-strip').hidden = mode !== 'Call';
    el('demo-indicator').hidden = !demo;
    el('overview').hidden = mode !== 'Studio' || page !== -1;
    el('studio').hidden = mode !== 'Studio' || page === -1;
    if (mode !== 'Focus') window.studioOverview.render(state, incidentsOnline, fx.rates);
    if (mode !== 'Studio' || page === -1) return;
    var apps = window.studioOverview.studioApps(state);
    var count = Math.max(1,Math.ceil(apps.length / pageSize));
    page %= count;
    var body = el('rows'); body.textContent = '';
    var visible = apps.slice(page * pageSize,(page+1)*pageSize);
    visible.forEach(function(r) {
      var tr = document.createElement('tr'); body.appendChild(tr);
      cell(tr,value(r,0)); cell(tr,value(r,8)); graph(cell(tr,''),r.slice(2,9)); cell(tr,value(r,9));
      var issues = open.filter(function(i) { return i[1] === r[0]; });
      var health = cell(tr,issues.length ? issues[0][2] : incidentsOnline && fresh(r[12]) ? 'Clear' : 'Unverified');
      if (issues.length) health.className = 'alert';
    });
    var dates = visible.map(function(r) { return r[1]; }).filter(function(d,i,a) { return d && a.indexOf(d)===i; });
    el('dates').textContent = dates.length ? 'Daily users · ' + (dates.length===1 ? 'week ending ' : 'week endings ') + dates.join(' / ') : 'Awaiting activity data';
    el('pages').textContent = (page + 1) + ' / ' + count;
    el('sync').textContent = demo ? 'Demo data' : !state.asOf ? 'Awaiting feed' :
      (connected ? 'Feed read ' : 'Saved data · ') + timeLabel(state.asOf);
  }
  function updateCallScene(now, localTime, advance) {
    var hour = Number(localTime.slice(0, 2));
    var slot = callScenes.length - 1;
    while (slot >= 0 && hour < callScenes[slot].hour) slot--;
    if (slot < 0) slot = callScenes.length - 1;

    // After a long suspension, even the same slot can be a new occurrence.
    if (slot !== scheduledCallScene || Math.abs(now - lastCallTick) >= 12 * 3600000) {
      scheduledCallScene = slot;
      callScene = slot;
    }
    lastCallTick = now;
    if (advance) callScene = (callScene + 1) % callScenes.length;
    var name = callScenes[callScene].name;
    if (callBackdrop.getAttribute('data-scene') !== name) callBackdrop.setAttribute('data-scene', name);
  }
  function tick(advanceCall) {
    var now = Date.now();
    if (mode !== 'Focus') {
      var localTime = window.studioOverview.tick(new Date(now));
      if (mode === 'Call') updateCallScene(now, localTime, advanceCall);
    }
    if (mode === 'Focus') {
      var seconds = Math.floor((now - started) / 1000), cycle = seconds % 1800;
      var focus = cycle < 1500, left = focus ? 1500 - cycle : 1800 - cycle;
      el('timer').textContent = pad(Math.floor(left/60)) + ':' + pad(left%60);
      el('phase').textContent = focus ? 'Focus session' : 'Break';
      el('elapsed').style.width = (100*(1-left/(focus?1500:300))) + '%';
      document.body.classList.toggle('space', Math.floor(seconds/300)%2===0);
    } else if (mode === 'Studio' && page >= 0) {
      el('clock').textContent = timeLabel(now);
      if (now - pageSince >= 15000) { page++; pageSince=now; render(); }
    }
  }
  function closeMenu() { el('menu').hidden = true; }
  function activate(next, fromButton) {
    closeMenu();
    var advanceCall = fromButton && next === 'Call' && mode === 'Call';
    if (next === 'Call' && next !== mode) scheduledCallScene = -1;
    if (next !== mode && next === 'Focus') started = Date.now();
    mode = next; document.body.setAttribute('data-mode',mode);
    document.body.classList.remove('space');
    el('focus').hidden=mode!=='Focus';
    if (mode==='Studio') {page=-1;pageSince=Date.now();}
    render(); tick(advanceCall);
  }
  function select(i) {
    selection=(i+3)%3;
    for (var n=0;n<buttons.length;n++) buttons[n].className=n===selection?'selected':'';
    buttons[selection].focus();
  }
  function menu() { el('menu').hidden=false; select(modes.indexOf(mode)); }
  Array.prototype.forEach.call(buttons,function(b,i) { b.onclick=function(){activate(modes[i], true);}; });
  document.body.addEventListener('click', function (event) {
    if (el('menu').contains(event.target)) return;
    if (el('menu').hidden) menu();
    else closeMenu();
  });
  document.addEventListener('keydown',function(e) {
    var k=e.keyCode;
    if ([13,27,37,38,39,40,10009].indexOf(k)<0) return;
    e.preventDefault();
    if (e.repeat && (k===13 || k===38)) return;
    if (!el('menu').hidden) {
      if (k===13) activate(modes[selection], true);
      else if (k===37 || k===39) select(selection+(k===37?-1:1));
      else closeMenu();
    } else if (k===38) activate('Call', true);
    else if (k===37) activate('Focus');
    else if (k===39) activate('Studio');
    else if (k===13) menu();
    else if (k===40 && mode==='Studio') {
      page++;
      if (page >= Math.max(1,Math.ceil(window.studioOverview.studioApps(state).length / pageSize))) {
        page = -1;
      }
      pageSince=Date.now();
      render();
    }
    else if (k===27 || k===10009) {
      if (mode!=='Call') activate('Call');
      else if (window.tizen) tizen.application.getCurrentApplication().exit();
    }
  });
  function adapt(key, rows) {
    if (typeof settings.mapRows !== 'function') return rows;
    try {
      var mapped = settings.mapRows(key, rows);
      return Array.isArray(mapped) ? mapped : rows;
    } catch (e) { return rows; }
  }
  function copyRows(payload, incoming) {
    var updated = emptyState();
    tabs.forEach(function (tab) {
      if (Array.isArray(payload[tab.key])) {
        var rows = payload[tab.key].filter(function (row) { return Array.isArray(row) && row[0]; });
        updated[tab.key] = incoming ? adapt(tab.key, rows) : rows;
      }
    });
    if (typeof payload.asOf === 'string' && !isNaN(Date.parse(payload.asOf))) updated.asOf = payload.asOf;
    return updated;
  }
  function remember() {
    try { localStorage.setItem(cacheKey, JSON.stringify(state)); } catch (e) {}
  }
  if (!demo) {
    try {
      var previous = JSON.parse(localStorage.getItem(cacheKey) || 'null');
      if (previous && Array.isArray(previous.apps)) state = copyRows(previous);
    } catch (e) {}
    try {
      var savedFx = JSON.parse(localStorage.getItem(fxKey) || 'null');
      if (savedFx && savedFx.rates && isFinite(savedFx.checkedAt)) fx = savedFx;
    } catch (e) {}
  }
  function sheetValue(cell, column) {
    if (!cell || cell.v == null) return '';
    if (column && (column.type === 'date' || column.type === 'datetime')) {
      var date = /^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+)(?:,(\d+))?)?\)$/.exec(String(cell.v));
      if (date) {
        var isoDay = date[1] + '-' + pad(Number(date[2]) + 1) + '-' + pad(date[3]);
        if (column.type === 'date') return isoDay;
        if (date[4]) return isoDay + 'T' + pad(date[4]) + ':' + pad(date[5]) + ':' + pad(date[6]) + 'Z';
      }
    }
    return typeof cell.v === 'number' || typeof cell.v === 'boolean' ? cell.v : String(cell.v);
  }
  // Use Google's query response handler so a packaged file-origin app can read the sheet.
  function read(name, range, apply, fail) {
    if (fetching[name] || document.hidden) return;
    fetching[name]=true;
    var callback='studioResponse'+(++serial), script=document.createElement('script'), expired=false;
    var timeout=setTimeout(function(){finish(false);},12000);
    function finish(ok) {
      if (expired) return;
      expired=true; clearTimeout(timeout); delete fetching[name];
      if (script.parentNode) script.parentNode.removeChild(script);
      delete window[callback];
      if (!ok && fail) fail();
    }
    window[callback]=function(payload) {
      try {
        if (payload.status!=='ok' || !payload.table) {finish(false);return;}
        var rows=payload.table.rows.map(function(row) {
          return (row.c || []).map(function (cell, index) {
            return sheetValue(cell, payload.table.cols && payload.table.cols[index]);
          });
        });
        apply(rows); finish(true);
      } catch(e) {finish(false);}
    };
    script.onerror=function(){finish(false);};
    script.src=sheet+'?sheet='+encodeURIComponent(name)+'&range='+range+'&headers=1&tqx='+encodeURIComponent('out:json;responseHandler:'+callback)+'&stamp='+Date.now();
    document.head.appendChild(script);
  }
  function readSnapshot() {
    if (fetching.snapshot || document.hidden) return;
    fetching.snapshot = true;
    var request = new XMLHttpRequest();
    request.open('GET', feedUrl);
    request.responseType = 'json';
    request.timeout = 12000;
    function complete() {
      fetching.snapshot = false;
      var payload = request.response;
      connected = request.status >= 200 && request.status < 300 && payload && Array.isArray(payload.apps);
      incidentsOnline = Boolean(connected && Array.isArray(payload.incidents));
      if (connected) {
        state = copyRows(payload, true);
        if (!state.asOf) state.asOf = new Date().toISOString();
        remember();
      }
      render();
    }
    request.onloadend = complete;
    request.send();
  }
  // Daily reference rates, refreshed every six hours. Each rate is units of the quote currency per reportCurrency.
  function syncFx() {
    var now = Date.now();
    if (!settings.fxConversion || !fxCurrency || demo || document.hidden) return;
    if (now - lastFxAttempt < 300000 || now - fx.checkedAt < 21600000) return;
    lastFxAttempt = now;
    var from = new Date(now - 45 * 86400000).toISOString().slice(0, 10);
    var request = new XMLHttpRequest();
    request.open('GET', 'https://api.frankfurter.dev/v2/rates?base=' + fxCurrency + '&providers=ecb&from=' + from);
    request.responseType = 'json';
    request.timeout = 10000;
    request.onload = function () {
      if (request.status !== 200 || !Array.isArray(request.response)) return;
      var rates = {};
      request.response.forEach(function (row) {
        if (row.base !== fxCurrency || !/^\d{4}-\d\d-\d\d$/.test(row.date) ||
            !/^[A-Z]{3}$/.test(row.quote) || !isFinite(row.rate) || Number(row.rate) <= 0) return;
        if (!rates[row.date]) rates[row.date] = {};
        rates[row.date][row.quote] = Number(row.rate);
      });
      if (!Object.keys(rates).length) return;
      fx = { rates: rates, checkedAt: now };
      try { localStorage.setItem(fxKey, JSON.stringify(fx)); } catch (e) {}
      render();
    };
    request.send();
  }
  function sync() {
    syncFx();
    if (feedUrl) { readSnapshot(); return; }
    if (!sheet) return;
    tabs.forEach(function (tab) {
      read(tab.name, tab.range, function (rows) {
        state[tab.key] = adapt(tab.key, rows.filter(function (row) { return Boolean(row[0]); }));
        if (tab.key === 'apps') {
          state.asOf = new Date().toISOString();
          connected = true;
        } else if (tab.key === 'incidents') incidentsOnline = true;
        remember();
        render();
      }, function () {
        if (tab.key === 'apps') connected = false;
        if (tab.key === 'incidents') incidentsOnline = false;
        render();
      });
    });
  }
  function remote() {
    if (!settings.sheetRemote || !sheet || feedUrl) return;
    read('Remote','A1:B2',function(rows) {
      var next=rows.length && rows[0][0];
      if (modes.indexOf(next)<0) return;
      var command=next+'|'+(rows[0][1]||'');
      if (remoteMode && command!==remoteMode) activate(next);
      remoteMode=command;
    });
  }
  function setDisplayActive(active) {
    if (!window.webapis || !webapis.appcommon) return;
    var common=webapis.appcommon;
    var states=common.AppCommonScreenSaverState;
    try { common.setScreenSaver(active ? states.SCREEN_SAVER_OFF : states.SCREEN_SAVER_ON); }
    catch(e) { console.warn('Screensaver setting unavailable',e.name); }
  }
  document.addEventListener('visibilitychange',function(){
    setDisplayActive(!document.hidden);
    if (!document.hidden) {activate('Call');remoteMode=null;sync();remote();}
  });
  window.addEventListener('pagehide',function(){setDisplayActive(false);});
  if (window.tizen && !window.webapis) {
    var webApis = document.createElement('script');
    webApis.src = '$WEBAPIS/webapis/webapis.js';
    webApis.onload = function () { setDisplayActive(!document.hidden); };
    document.head.appendChild(webApis);
  }
  setDisplayActive(!document.hidden);
  activate('Call'); sync(); remote();
  setInterval(tick,1000); setInterval(sync,60000); setInterval(remote,10000);
}());
