/* Ekantik Ascent — embedded demo-account dashboard.
   Reads data/options_trades.json (the demo journal, same schema as the accelerator
   options journal), and renders filters, totals, the cumulative curve and the
   alert-by-alert table. New alerts reach the page by committing an updated journal,
   made with admin-options.html from a Discord export. */
(function () {
  'use strict';
  const board = document.querySelector('[data-demo-board]');
  if (!board) return;
  const $ = id => document.getElementById(id);
  const J = window.OptionsJournal;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const usd = (n, sign) => (n == null ? '—' : (sign && n > 0 ? '+' : n < 0 ? '−' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-US'));
  const px = n => (n == null || n === '' || isNaN(n) ? '—' : Number(n).toFixed(2));
  const dt = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${+m[3]} ${MON[+m[2] - 1]} ${m[1]}` : '—'; };
  const ym = s => String(s || '').slice(0, 7);
  const ymLabel = k => { const [y, m] = k.split('-'); return `${MON[+m - 1]} ${y}`; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let all = [];

  function kpis(s) {
    const items = [
      ['Closed alerts', s.trades, `${s.wins} won · ${s.losses} lost`],
      ['Win rate', s.winRate == null ? '—' : (s.winRate * 100).toFixed(1) + '%', ''],
      ['Net result', usd(s.net, true), `${usd(s.grossProfit)} won · ${usd(s.grossLoss)} lost`],
      ['Profit factor', s.profitFactor == null ? '—' : s.profitFactor.toFixed(2), 'gross won ÷ gross lost'],
      ['Average R', s.avgR == null ? '—' : (s.avgR >= 0 ? '+' : '−') + Math.abs(s.avgR).toFixed(2) + 'R', `avg win ${usd(s.avgWin)} · avg loss ${usd(s.avgLoss)}`],
      ['Deepest dip', s.maxDrawdown ? '−' + usd(s.maxDrawdown) : '$0', 'largest fall from a high'],
    ];
    $('dd-kpis').innerHTML = items.map(([k, v, sub]) => `<div class="x7d__kpi"><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ''}</dd></div>`).join('');
  }

  function curve(s) {
    const pts = s.curve, W = Math.max(300, Math.round($('dd-curve').clientWidth || 960)), H = W < 600 ? 220 : 260, P = { l: 56, r: 12, t: 14, b: 26 };
    if (!pts.length) { $('dd-curve').innerHTML = ''; return; }
    const ys = pts.map(p => p.cum).concat(0, ...pts.map(p => p.pl));
    const lo = Math.min(...ys), hi = Math.max(...ys);
    const span = hi - lo || 1;
    const x = i => P.l + (pts.length === 1 ? (W - P.l - P.r) / 2 : i * (W - P.l - P.r) / (pts.length - 1));
    const y = v => P.t + (hi - v) / span * (H - P.t - P.b);
    const bw = Math.max(2, Math.min(14, (W - P.l - P.r) / pts.length * 0.5));
    const step = Math.pow(10, Math.floor(Math.log10(span))) * (span / Math.pow(10, Math.floor(Math.log10(span))) > 5 ? 2 : 1);
    let grid = '';
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step)
      grid += `<line class="${v === 0 ? 'zero' : 'grid'}" x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}"/><text class="lbl" x="${P.l - 8}" y="${y(v) + 4}" text-anchor="end">${usd(v)}</text>`;
    const bars = pts.map((p, i) => `<rect class="${p.pl > 0 ? 'bar-w' : 'bar-l'}" x="${x(i) - bw / 2}" width="${bw}" y="${Math.min(y(0), y(p.pl))}" height="${Math.max(1, Math.abs(y(p.pl) - y(0)))}"><title>${esc(p.id)} · ${usd(p.pl, true)}</title></rect>`).join('');
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.cum).toFixed(1)}`).join('');
    const area = `${line}L${x(pts.length - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`;
    const last = pts[pts.length - 1];
    const lbl = `<text class="lbl" x="${P.l}" y="${H - 6}">${esc(dt(pts[0].date))}</text><text class="lbl" x="${W - P.r}" y="${H - 6}" text-anchor="end">${esc(dt(last.date))}</text>`;
    $('dd-curve').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative demo result across ${pts.length} alerts, ending at ${usd(last.cum, true)}">${grid}${bars}<path class="area" d="${area}"/><path class="line" d="${line}"/><circle class="end" cx="${x(pts.length - 1)}" cy="${y(last.cum)}" r="5"/>${lbl}</svg>`;
    $('dd-curve-cap').textContent = `Cumulative result, alert by alert — bars show each alert's own result (gold = win). Ends at ${usd(last.cum, true)}.`;
  }

  function table(rows) {
    if (!rows.length) { $('dd-rows').innerHTML = '<tr class="x7d__empty"><td colspan="9">No alerts match this filter.</td></tr>'; return; }
    $('dd-rows').innerHTML = rows.slice().reverse().map(r => {
      const open = r.outcome === 'Open' || r.dollar_pl == null;
      const R = !open && r.risk_dollars > 0 ? r.dollar_pl / r.risk_dollars : null;
      const opt = [r.option_type, r.strike ? r.strike : '', r.expiry ? '· ' + r.expiry : ''].filter(Boolean).join(' ');
      return `<tr class="${open ? '' : r.dollar_pl > 0 ? 'is-win' : 'is-loss'}">
        <td class="id">${esc(r.trade_num)}</td><td>${esc(dt(r.trade_date))}</td><td>${esc(r.ticker)}</td><td>${esc(opt) || '—'}</td>
        <td class="n">${px(r.entry_price)}</td><td class="n">${px(r.exit_price)}</td><td class="n">${r.risk_dollars ? usd(r.risk_dollars) : '—'}</td>
        <td class="n pl${!open && r.dollar_pl <= 0 ? ' neg' : ''}">${open ? 'Open' : usd(r.dollar_pl, true)}</td>
        <td class="n">${R == null ? '—' : (R >= 0 ? '+' : '−') + Math.abs(R).toFixed(2)}</td></tr>`;
    }).join('');
  }

  function filtered() {
    const t = $('dd-ticker').value, res = $('dd-result').value, mo = $('dd-month').value;
    return all.filter(r => (!t || (t === 'other' ? !['SPX', 'SPY'].includes(r.ticker) : r.ticker === t))
      && (!mo || ym(r.trade_date) === mo)
      && (!res || (r.dollar_pl != null && r.outcome !== 'Open' && (res === 'win' ? r.dollar_pl > 0 : r.dollar_pl <= 0))));
  }

  function render() {
    const rows = filtered();
    const s = J.summary(rows);
    kpis(s); curve(s); table(rows);
  }

  function csv() {
    const cols = ['trade_num', 'trade_date', 'entry_time', 'ticker', 'option_type', 'strike', 'expiry', 'direction', 'entry_price', 'stop_price', 'exit_price', 'risk_dollars', 'dollar_pl', 'outcome'];
    const q = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const text = [cols.join(',')].concat(filtered().map(r => cols.map(c => q(r[c])).join(','))).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = 'ekantik-demo-account-alerts.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function init(data) {
    all = (Array.isArray(data) ? data : data.trades || []).slice()
      .sort((a, b) => (parseInt(String(a.trade_num).replace(/\D/g, ''), 10) || 0) - (parseInt(String(b.trade_num).replace(/\D/g, ''), 10) || 0))
      .map(r => ({ ...r, trade_date: J.isoDate(r), dollar_pl: r.dollar_pl == null || r.dollar_pl === '' ? null : Number(r.dollar_pl), risk_dollars: Number(r.risk_dollars) || 0 }));
    const tick = all.reduce((m, r) => (m[r.ticker] = (m[r.ticker] || 0) + 1, m), {});
    const opts = ['SPX', 'SPY'].filter(t => tick[t]).map(t => `<option value="${t}">${t}</option>`);
    if (all.some(r => !['SPX', 'SPY'].includes(r.ticker))) opts.push('<option value="other">Single stocks</option>');
    $('dd-ticker').insertAdjacentHTML('beforeend', opts.join(''));
    const months = [...new Set(all.map(r => ym(r.trade_date)).filter(Boolean))].sort().reverse();
    $('dd-month').insertAdjacentHTML('beforeend', months.map(k => `<option value="${k}">${ymLabel(k)}</option>`).join(''));
    ['dd-ticker', 'dd-result', 'dd-month'].forEach(id => $(id).addEventListener('change', render));
    $('dd-csv').addEventListener('click', csv);
    const s = J.summary(all);
    const open = all.length - s.trades;
    $('dd-updated').textContent = `${s.trades} closed alerts, ${dt(s.first)} – ${dt(s.last)}${open ? ` · ${open} still open` : ''}. Logged from the Discord channel; updated when a new export is added.`;
    render();
    let w = $('dd-curve').clientWidth, t;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if ($('dd-curve').clientWidth !== w) { w = $('dd-curve').clientWidth; curve(J.summary(filtered())); } }, 150); });
  }

  fetch(board.dataset.src, { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(init)
    .catch(() => { $('dd-updated').textContent = 'The demo journal could not be loaded right now.'; });
})();
