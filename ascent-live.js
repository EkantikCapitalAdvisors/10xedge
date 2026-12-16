/* Ascent · live scoreboard. Reads data/ascent-trades.json (written by admin-ascent.html
   from the Discord export) and redraws the equity line, tiles and hero rail. Trades
   before the start date are ignored. With no trades, the built page is left as it is. */
(function () {
  'use strict';
  var fig = document.getElementById('xc-live');
  if (!fig || !window.fetch) return;
  var D = fig.dataset, START = +D.start, DAYS = +D.days, YMIN = +D.ymin, YMAX = +D.ymax;
  var LIM = { day: +D.day, week: +D.week, month: +D.month };
  var t0 = new Date(D.startdate + 'T00:00:00');
  var all = function (k) { return document.querySelectorAll('[data-live="' + k + '"]'); };
  var set = function (k, v) { all(k).forEach(function (e) { e.textContent = v; }); };
  var usd = function (v) { return '$' + Math.round(v).toLocaleString('en-US'); };
  var iso = function (r) {
    var t = String(r.trade_date || r.entry_time || '');
    var m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[0];
    m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    return m ? m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) : '';
  };
  var ly = function (v) { return (1 - (Math.log(v) - Math.log(YMIN)) / (Math.log(YMAX) - Math.log(YMIN))) * 1000; };
  var lx = function (d) { return Math.max(0, Math.min(DAYS, d)) / DAYS * 1000; };
  fetch('data/ascent-trades.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
    rows = (Array.isArray(rows) ? rows : []).filter(function (r) { return r.outcome !== 'Open' && r.dollar_pl != null && iso(r) >= D.startdate; });
    if (!rows.length) return;
    rows.sort(function (a, b) { return iso(a) < iso(b) ? -1 : iso(a) > iso(b) ? 1 : 0; });
    var bal = START, fills = rows.map(function (r) {
      bal += +r.dollar_pl;
      return { date: iso(r), day: Math.round((new Date(iso(r) + 'T00:00:00') - t0) / 864e5), bal: bal };
    });
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var dayN = Math.max(fills[fills.length - 1].day, Math.round((today - t0) / 864e5));
    var mult = bal / START;
    /* Equity line, stepping on each closed trade. */
    var d = 'M0,' + ly(START).toFixed(1);
    fills.forEach(function (f) { d += ' H' + lx(f.day).toFixed(1) + ' V' + ly(Math.max(YMIN, Math.min(YMAX, f.bal))).toFixed(1); });
    d += ' H' + lx(dayN).toFixed(1);
    all('eq').forEach(function (p) { p.setAttribute('d', d); });
    var plot = fig.querySelector('.xc__plot');
    if (plot) {
      var x = lx(dayN) / 10, y = ly(Math.max(YMIN, Math.min(YMAX, bal))) / 10;
      var dot = document.createElement('span');
      dot.className = 'xc__dot xc__dot--now'; dot.setAttribute('aria-hidden', 'true');
      dot.style.setProperty('--x', x + '%'); dot.style.setProperty('--y', y + '%');
      var tag = document.createElement('span');
      tag.className = 'xc__tag xc__tag--now' + (x > 60 ? ' xc__tag--left' : '');
      tag.style.setProperty('--x', x + '%'); tag.style.setProperty('--y', y + '%');
      tag.textContent = mult.toFixed(2) + '× · day ' + dayN;
      plot.appendChild(dot); plot.appendChild(tag);
    }
    /* Loss limits, measured from the starting capital. */
    var low = Math.min.apply(null, fills.map(function (f) { return f.bal; }));
    var hit = low <= START - LIM.month ? 'monthly' : low <= START - LIM.week ? 'weekly' : low <= START - LIM.day ? 'daily' : '';
    var last = fills[fills.length - 1].date;
    set('bal', usd(bal));
    set('mult', mult.toFixed(2) + '×');
    set('day', dayN.toLocaleString('en-US'));
    set('trades', String(fills.length));
    set('status', 'Live');
    set('stamp', 'Updated from the Discord trade log through ' + last + '.');
    var ref = function (r) { return START * Math.pow(1 + r / 100, dayN / 365); };
    set('read', 'As of ' + last + ', day ' + dayN + ': equity ' + usd(bal) + ', or ' + mult.toFixed(2) + '× the start, across ' + fills.length +
      ' closed trade' + (fills.length === 1 ? '' : 's') + '. The 100% line is at ' + usd(ref(100)) + ' and the 50% line at ' + usd(ref(50)) + '. ' +
      (hit ? 'The lowest balance so far, ' + usd(low) + ', reached the ' + hit + ' loss limit.' : 'The lowest balance so far, ' + usd(low) + ', is above all three loss limits.'));
    document.querySelectorAll('[data-live]').forEach(function (e) { e.classList.remove('num--rule'); if (/^(bal|mult|day|trades)$/.test(e.dataset.live)) e.classList.add('mono'); });
  }).catch(function () {});
})();
