/* 10x Speculative Cash — live results: dollars won/lost per trading day.
   Reads spec-cash-performance.json (written by admin-performance.html).
   If window.SPEC_CASH_DATA is set, it is used instead (standalone previews). */
{
  const CAPS = { day: 500, week: 1000, month: 2000 };
  const $ = (id) => document.getElementById(id);
  const fmt = (x) => (x < 0 ? '−$' : '+$') + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const label = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const mondayOf = (iso) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };

  function clean(data) {
    const days = (data && Array.isArray(data.days) ? data.days : [])
      .filter(d => /^\d{4}-\d\d-\d\d$/.test(d.date) && isFinite(Number(d.pnl)))
      .map(d => ({ date: d.date, pnl: Number(d.pnl), trades: Math.max(0, parseInt(d.trades, 10) || 0) }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const updated = /^\d{4}-\d\d-\d\d$/.test(data && data.updated) ? data.updated : '';
    return { days, updated };
  }

  function render({ days, updated }) {
    if (!days.length) { $('perf-bars').innerHTML = '<p class="muted">No results have been published yet.</p>'; return; }
    if (updated) $('perf-updated').textContent = 'Last updated ' + label(updated) + '.';

    const total = days.reduce((s, d) => s + d.pnl, 0);
    const up = days.filter(d => d.pnl > 0).length, down = days.filter(d => d.pnl < 0).length;
    const best = Math.max(...days.map(d => d.pnl)), worst = Math.min(...days.map(d => d.pnl));
    const stats = [
      ['Net, all days', fmt(total), total >= 0 ? 'good' : 'bad'],
      ['Trading days', String(days.length), ''],
      ['Up days / down days', up + ' / ' + down, ''],
      ['Best day', fmt(best), 'good'],
      ['Worst day', fmt(worst), worst < -CAPS.day ? 'bad' : '']
    ];
    $('perf-stats').innerHTML = stats.map(([k, v, c]) =>
      '<div class="metric"><div class="k">' + k + '</div><div class="v ' + c + '">' + v + '</div></div>').join('');

    const max = Math.max(CAPS.day, ...days.map(d => Math.abs(d.pnl)));
    const capPos = 50 - (CAPS.day / max) * 50;
    $('perf-bars').innerHTML = days.map(d => {
      const w = Math.abs(d.pnl) / max * 50;
      const side = d.pnl >= 0 ? 'left:50%' : 'right:50%';
      const over = d.pnl < -CAPS.day;
      return '<div class="perf-row' + (over ? ' perf-row--over' : '') + '">' +
        '<div class="perf-date">' + label(d.date) + '<span>' + d.trades + ' trade' + (d.trades === 1 ? '' : 's') + '</span></div>' +
        '<div class="perf-track"><span class="perf-cap" style="left:' + capPos + '%"></span>' +
        '<span class="perf-bar ' + (d.pnl >= 0 ? 'win' : 'loss') + '" style="' + side + ';width:' + w + '%"></span></div>' +
        '<div class="perf-amt ' + (d.pnl >= 0 ? 'good' : 'bad') + '">' + fmt(d.pnl) + '</div>' +
        (over ? '<div class="perf-flag">Over the $500 daily cap by ' + fmt(-(d.pnl + CAPS.day)).replace('+', '') + '</div>' : '') +
        '</div>';
    }).join('');

    const group = (keyFn) => {
      const m = {};
      for (const d of days) { const k = keyFn(d.date); m[k] = (m[k] || 0) + d.pnl; }
      return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0]));
    };
    const weeks = group(mondayOf), months = group(iso => iso.slice(0, 7));
    const overDays = days.filter(d => d.pnl < -CAPS.day).length;
    const overWeeks = weeks.filter(([, v]) => v < -CAPS.week).length;
    const overMonths = months.filter(([, v]) => v < -CAPS.month).length;
    const check = (name, cap, n, total) =>
      '<div class="perf-check ' + (n ? 'bad' : 'ok') + '"><b>' + name + ' cap ($' + cap.toLocaleString('en-US') + ')</b>' +
      (n ? ' — exceeded on ' + n + ' of ' + total : ' — held on all ' + total) + '</div>';
    $('perf-caps').innerHTML =
      check('Daily', CAPS.day, overDays, days.length + ' days') +
      check('Weekly', CAPS.week, overWeeks, weeks.length + ' week' + (weeks.length === 1 ? '' : 's')) +
      check('Monthly', CAPS.month, overMonths, months.length + ' month' + (months.length === 1 ? '' : 's'));
  }

  if (window.SPEC_CASH_DATA) render(clean(window.SPEC_CASH_DATA));
  else fetch('spec-cash-performance.json', { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(d => render(clean(d)))
    .catch(() => { $('perf-bars').innerHTML = '<p class="muted">Results could not be loaded right now.</p>'; });
}
