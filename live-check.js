/* Ekantik Ascent — live check on the options dashboard's journal.
   The record section states a dated, build-time snapshot (see _build/refresh-experiment.mjs).
   This adds one line under it saying what the live dashboard shows right now, so a reader can
   see at a glance whether the dashboard has moved past the snapshot. If the journal cannot be
   read, the line stays hidden and the page is unchanged. */
(function () {
  'use strict';
  var el = document.getElementById('live-check');
  if (!el || !window.fetch) return;
  var SRC = 'https://accelerator.ekantikcapital.com/data/options_trades.json';
  var snap = parseInt(el.getAttribute('data-snap'), 10);
  var parseDate = function (s) {
    var m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    return m ? new Date(Date.UTC(+m[3], +m[1] - 1, +m[2])) : null;
  };
  var money = function (x) {
    return (x < 0 ? '−$' : '+$') + Math.abs(Math.round(x)).toLocaleString('en-US');
  };
  fetch(SRC, { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (rows) {
      if (!Array.isArray(rows)) return;
      var closed = rows.filter(function (t) { return t && t.dollar_pl !== '' && t.dollar_pl != null && isFinite(Number(t.dollar_pl)); });
      if (!closed.length) return;
      var net = closed.reduce(function (s, t) { return s + Number(t.dollar_pl); }, 0);
      var last = closed.map(function (t) { return parseDate(t.trade_date); }).filter(Boolean)
        .sort(function (a, b) { return b - a; })[0];
      var when = last ? last.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
      var n = closed.length, more = isFinite(snap) ? n - snap : 0;
      el.textContent = 'Live check: the dashboard ' + (more > 0 ? 'now shows ' : 'still shows ') + n + ' alerts, net ' + money(net) +
        (when ? ', latest ' + when : '') + '. ' +
        (more > 0 ? more + ' more than this snapshot; the figures above stay at the snapshot until it is refreshed.'
                  : 'Nothing has been added since this snapshot.');
      el.hidden = false;
    })
    .catch(function () { /* stay hidden: the dated snapshot stands on its own */ });
})();
