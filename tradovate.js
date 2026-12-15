/* =============================================================================
   Tradovate "Orders" CSV → round-trip trades → dollars won/lost per trading day.
   Shared by the performance admin page. Runs in the browser (window.Tradovate)
   and in Node (module.exports) so results can be checked outside a browser.
   Only Filled orders count; trades are rebuilt by netting fills per contract,
   oldest first (FIFO). ES = $50/point, MES = $5/point. Fees are not in the
   export, so figures are before commissions and exchange fees.
   ============================================================================= */
(function (root) {
  'use strict';
  const MULT = { ES: 50, MES: 5 };

  function parseCSV(text) {
    const rows = []; let field = '', row = [], inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; } else field += c; }
      else if (c === '"') inQ = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (c !== '\r') field += c;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  const timeMs = (s) => {
    const m = s.match(/(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d):(\d\d)/);
    return m ? Date.UTC(+m[3], +m[1] - 1, +m[2], +m[4], +m[5], +m[6]) : 0;
  };
  const dayKey = (s) => { const m = s.match(/(\d\d)\/(\d\d)\/(\d{4})/); return m ? m[3] + '-' + m[1] + '-' + m[2] : ''; };

  function parseFills(text) {
    const rows = parseCSV(text);
    if (!rows.length) throw new Error('The file is empty.');
    const hdr = rows[0].map(h => h.trim());
    const col = (n) => hdr.indexOf(n);
    const c = { fill: col('Fill Time'), bs: col('B/S'), prod: col('Product'), sym: col('Contract'),
      status: col('Status'), qty: col('Filled Qty'), px: col('decimalFillAvg') };
    if (c.fill < 0 || c.bs < 0 || c.sym < 0 || c.status < 0 || c.qty < 0 || c.px < 0)
      throw new Error('This does not look like a Tradovate Orders export (expected columns are missing).');
    const fills = [];
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.length < hdr.length - 2) continue;
      if ((row[c.status] || '').trim() !== 'Filled') continue;
      const qty = parseFloat(row[c.qty]), px = parseFloat(row[c.px]);
      if (!qty || !isFinite(px)) continue;
      const side = (row[c.bs] || '').trim();
      fills.push({ time: (row[c.fill] || '').trim(), sym: (row[c.sym] || '').trim(),
        prod: (row[c.prod] || '').trim(), qty, px, signed: (side === 'Buy' ? 1 : -1) * qty });
    }
    fills.sort((a, b) => timeMs(a.time) - timeMs(b.time));
    return fills;
  }

  function buildTrades(fills) {
    const lots = {}, trades = [];
    for (const f of fills) {
      const book = lots[f.sym] = lots[f.sym] || [];
      const mult = MULT[f.prod];
      if (!mult) throw new Error('Unsupported product "' + f.prod + '" (only ES and MES are handled).');
      let q = f.signed;
      while (q !== 0 && book.length && Math.sign(book[0].q) !== Math.sign(q)) {
        const lot = book[0], n = Math.min(Math.abs(q), Math.abs(lot.q)), dir = Math.sign(lot.q);
        const pnl = (dir > 0 ? f.px - lot.px : lot.px - f.px) * n * mult;
        trades.push({ day: dayKey(f.time), prod: f.prod, qty: n, pnl });
        lot.q -= dir * n; q += dir * n;
        if (lot.q === 0) book.shift();
      }
      if (q !== 0) book.push({ q, px: f.px, time: f.time });
    }
    const open = [];
    for (const s in lots) for (const l of lots[s]) open.push({ sym: s, qty: l.q, px: l.px, time: l.time });
    return { trades, open };
  }

  /* One row per trading day: { date, pnl, trades }. Rounded to cents. */
  function dailyPnl(text) {
    const { trades, open } = buildTrades(parseFills(text));
    const byDay = {};
    for (const t of trades) {
      const d = byDay[t.day] = byDay[t.day] || { date: t.day, pnl: 0, trades: 0 };
      d.pnl += t.pnl; d.trades++;
    }
    const days = Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date))
      .map(d => ({ date: d.date, pnl: Math.round(d.pnl * 100) / 100, trades: d.trades }));
    return { days, open };
  }

  /* Merge new days into existing ones; a re-uploaded date replaces the old row. */
  function mergeDays(existing, incoming) {
    const map = {};
    for (const d of existing || []) map[d.date] = d;
    for (const d of incoming || []) map[d.date] = d;
    return Object.values(map).sort((a, b) => a.date.localeCompare(b.date));
  }

  const api = { parseCSV, parseFills, buildTrades, dailyPnl, mergeDays };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Tradovate = api;
})(typeof window !== 'undefined' ? window : this);
