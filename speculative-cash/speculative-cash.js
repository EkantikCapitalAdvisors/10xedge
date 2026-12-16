/* 10x Speculative Cash — live results: dollars won/lost, by day, week or month.
   Loss limits: $1,000 per day (from the day's open); the weekly and monthly limits are
   measured from PRINCIPAL ($10,000 by default), not from each period's result or from a
   peak: the week stops if the account closes $1,000 below principal, the month $2,000.
   Reads spec-cash-performance.json (written by admin-performance.html).
   If window.SPEC_CASH_DATA is set, it is used instead (standalone previews). */
{
  const CAPS = { day: 1000, week: 1000, month: 2000 };
  let PRINCIPAL = 10000;
  const UNIT = { day: 'day', week: 'week', month: 'month' };
  const $ = (id) => document.getElementById(id);
  const fmt = (x) => (x < 0 ? '−$' : '+$') + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = (x) => '$' + x.toLocaleString('en-US');
  const asDate = (iso) => new Date(iso + 'T12:00:00Z');
  const dayLabel = (iso) => asDate(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const shortLabel = (iso) => asDate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const monthLabel = (ym) => asDate(ym + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const mondayOf = (iso) => { const d = asDate(iso); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  let all = [], state = { view: 'day', period: 'all' };

  function clean(data) {
    const days = (data && Array.isArray(data.days) ? data.days : [])
      .filter(d => /^\d{4}-\d\d-\d\d$/.test(d.date) && isFinite(Number(d.pnl)))
      .map(d => ({ date: d.date, pnl: Number(d.pnl), trades: Math.max(0, parseInt(d.trades, 10) || 0) }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const updated = /^\d{4}-\d\d-\d\d$/.test(data && data.updated) ? data.updated : '';
    const principal = Number(data && data.principal) > 0 ? Number(data.principal) : 10000;
    /* Account balance at each day's close, from the first published day. */
    let bal = principal;
    for (const d of days) { bal += d.pnl; d.close = bal; }
    return { days, updated, principal };
  }

  /* Rows for the current view: one per day, week (Mon-start) or month. */
  function rowsFor(days, view) {
    if (view === 'day') return days.map(d => ({ key: d.date, label: dayLabel(d.date), sub: plural(d.trades, 'trade'), pnl: d.pnl, days: [d] }));
    const keyOf = view === 'week' ? (d) => mondayOf(d.date) : (d) => d.date.slice(0, 7);
    const m = {};
    for (const d of days) (m[keyOf(d)] = m[keyOf(d)] || []).push(d);
    return Object.keys(m).sort().map(k => {
      const ds = m[k], pnl = ds.reduce((s, d) => s + d.pnl, 0), trades = ds.reduce((s, d) => s + d.trades, 0);
      const label = view === 'week' ? 'Week of ' + shortLabel(k) : monthLabel(k);
      const span = view === 'week' ? shortLabel(ds[0].date) + '–' + shortLabel(ds[ds.length - 1].date) + ' · ' : '';
      const low = Math.min(...ds.map(d => d.close));
      return { key: k, label, sub: span + plural(ds.length, 'trading day') + ' · ' + plural(trades, 'trade') + ' · lowest close ' + money(Math.round(low)), pnl, low, days: ds };
    });
  }

  function render() {
    const days = state.period === 'all' ? all : all.filter(d => d.date.startsWith(state.period));
    if (!days.length) { $('perf-bars').innerHTML = '<p class="muted">No results have been published yet.</p>'; $('perf-stats').innerHTML = ''; $('perf-caps').innerHTML = ''; return; }
    const cap = CAPS[state.view], unit = UNIT[state.view];
    const rows = rowsFor(days, state.view);

    const total = days.reduce((s, d) => s + d.pnl, 0);
    const up = rows.filter(r => r.pnl > 0).length, down = rows.filter(r => r.pnl < 0).length;
    const best = Math.max(...rows.map(r => r.pnl)), worst = Math.min(...rows.map(r => r.pnl));
    const U = unit[0].toUpperCase() + unit.slice(1);
    const stats = [
      ['Net, ' + (state.period === 'all' ? 'all time' : monthLabel(state.period)), fmt(total), total >= 0 ? 'good' : 'bad'],
      ['Trading days', String(days.length), 'navy'],
      ['Up ' + unit + 's / down ' + unit + 's', up + ' / ' + down, 'navy'],
      ['Best ' + unit, fmt(best), best >= 0 ? 'good' : 'bad'],
      ['Worst ' + unit, fmt(worst), worst < 0 ? 'bad' : 'good']
    ];
    $('perf-stats').innerHTML = stats.map(([k, v, c]) =>
      '<div class="metric"><div class="k">' + k + '</div><div class="v ' + c + '">' + v + '</div></div>').join('');
    const isDay = state.view === 'day', floor = PRINCIPAL - cap;
    document.querySelector('.perf-key--cap').hidden = !isDay;
    $('perf-legend').textContent = isDay
      ? 'dashed line = the $1,000 daily loss cap'
      : 'The ' + unit + 'ly limit is measured from the ' + money(PRINCIPAL) + ' principal: trading stops for the ' + unit + ' if the account closes at or below ' + money(floor) + '. Bars show each ' + unit + '\'s own result.';

    const max = Math.max(isDay ? cap : 0, ...rows.map(r => Math.abs(r.pnl))) || 1;
    const capPos = 50 - (cap / max) * 50;
    $('perf-bars').innerHTML = rows.map(r => {
      const over = isDay ? r.pnl < -cap : r.low <= floor;
      return '<div class="perf-row' + (over ? ' perf-row--over' : '') + '">' +
        '<div class="perf-date">' + r.label + '<span>' + r.sub + '</span></div>' +
        '<div class="perf-track">' + (isDay ? '<span class="perf-cap" style="left:' + capPos + '%"></span>' : '') +
        '<span class="perf-bar ' + (r.pnl >= 0 ? 'win' : 'loss') + '" style="' + (r.pnl >= 0 ? 'left' : 'right') + ':50%;width:' + (Math.abs(r.pnl) / max * 50) + '%"></span></div>' +
        '<div class="perf-amt ' + (r.pnl >= 0 ? 'good' : 'bad') + '">' + fmt(r.pnl) + '</div>' +
        (over ? '<div class="perf-flag">' + (isDay
          ? 'Over the ' + money(cap) + ' daily cap by $' + (-(r.pnl + cap)).toFixed(2)
          : 'Account closed at ' + money(Math.round(r.low)) + ' — at or below the ' + money(floor) + ' ' + unit + 'ly limit (' + money(cap) + ' below principal)') + '</div>' : '') +
        '</div>';
    }).join('').replace(/dayly/g, 'daily');

    const daysOver = rowsFor(days, 'day').filter(r => r.pnl < -CAPS.day).length;
    const low = Math.min(...days.map(d => d.close));
    const floorCheck = (name, view) => { const f = PRINCIPAL - CAPS[view], rs = rowsFor(days, view), n = rs.filter(r => r.low <= f).length;
      return '<div class="perf-check ' + (n ? 'bad' : 'ok') + '"><b>' + name + ' limit (' + money(CAPS[view]) + ' below principal = ' + money(f) + ')</b>' +
        (n ? ' — reached in ' + n + ' of ' + plural(rs.length, view) : ' — not reached in ' + plural(rs.length, view)) + '</div>'; };
    $('perf-caps').innerHTML =
      '<div class="perf-check ' + (daysOver ? 'bad' : 'ok') + '"><b>Daily cap ($1,000)</b>' + (daysOver ? ' — exceeded in ' + daysOver + ' of ' + plural(days.length, 'day') : ' — held in all ' + plural(days.length, 'day')) + '</div>' +
      floorCheck('Weekly', 'week') + floorCheck('Monthly', 'month') +
      '<div class="perf-check"><b>Principal ' + money(PRINCIPAL) + '</b> — lowest daily close ' + money(Math.round(low)) + ', latest ' + money(Math.round(days[days.length - 1].close)) + '</div>';
  }

  function start({ days, updated, principal }) {
    all = days; PRINCIPAL = principal;
    if (updated) $('perf-updated').textContent = 'Last updated ' + dayLabel(updated) + '.';
    const months = [...new Set(all.map(d => d.date.slice(0, 7)))].sort().reverse();
    $('perf-period').innerHTML = '<option value="all">All time</option>' +
      months.map(m => '<option value="' + m + '">' + monthLabel(m) + '</option>').join('');
    document.querySelectorAll('.perf-seg button').forEach(b => b.addEventListener('click', () => {
      state.view = b.dataset.view;
      document.querySelectorAll('.perf-seg button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      render();
    }));
    $('perf-period').addEventListener('change', e => { state.period = e.target.value; render(); });
    render();
  }

  if (window.SPEC_CASH_DATA) start(clean(window.SPEC_CASH_DATA));
  else fetch('spec-cash-performance.json', { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(d => start(clean(d)))
    .catch(() => { $('perf-bars').innerHTML = '<p class="muted">Results could not be loaded right now.</p>'; });
}
