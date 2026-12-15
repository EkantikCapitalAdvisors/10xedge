/* Options demo-account journal: parse Discord alert exports and journal CSVs into the
 * journal schema, merge them by trade number, and summarise.
 * Works in the browser (window.OptionsJournal) and in Node (module.exports).
 *
 * Discord alert format (channel "the-convexity-experiment"):
 *   ID : 45 / Ticker: SPX / Type: buy calls / Strike(OTM): 6925 / Expiry: 0DTE /
 *   Entry : 2.24 / Stop: all in | 2.5 / Exit Target … / Notes: …
 *   then "Exit", then a result line: "ID 45: +70", "ID 42: -70$", "ID 43: 600+",
 *   or "Id: -260" (no number → the most recent alert still open).
 * Risk logged = (entry − stop) × 100, or entry × 100 when the stop is "all in".
 */
(function (root) {
  'use strict';

  const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const pad = n => String(n).padStart(2, '0');
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(n) ? n : null; };
  const r2 = n => Math.round(n * 100) / 100;

  /* "Tue Oct 27 2026 08:41:50 GMT-0500 (…)" → { date:'2026-10-27', time:'2026-10-27 8:41 AM' }
     The wall-clock time in the export is kept as written (the channel's local time). */
  function stamp(s) {
    const m = String(s || '').match(/([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d{4})\s+(\d{2}):(\d{2})/);
    if (!m) return null;
    const mo = MON[m[1].toLowerCase()], d = +m[2], y = +m[3];
    let h = +m[4]; const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    const date = `${y}-${pad(mo + 1)}-${pad(d)}`;
    return { date, time: `${date} ${h}:${m[5]} ${ap}` };
  }

  function decode(s) {
    return String(s)
      .replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  }

  /* Pull { author, ts, text } messages out of the export, in channel order. */
  function messagesFromHtml(html) {
    const out = [];
    const re = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
    let m;
    while ((m = re.exec(html))) {
      const li = m[1];
      const ts = (li.match(/class="time"[^>]*>([^<]*)</) || [])[1];
      const author = (li.match(/class="chatName"[^>]*>([^<]*)</) || [])[1] || '';
      const ps = [...li.matchAll(/<p(?![^>]*timeInfo)[^>]*>([\s\S]*?)<\/p>/gi)].map(x => decode(x[1]).trim()).filter(Boolean);
      if (ts) out.push({ author: author.trim(), ts: ts.trim(), text: ps.join('\n') });
    }
    return out;
  }

  const field = (text, label) => {
    const m = text.match(new RegExp('^\\s*' + label + '[^:\\n]*:\\s*(.*)$', 'im'));
    return m ? m[1].trim() : '';
  };

  /* Parse a Discord export (HTML text). Plain pasted chat works too if each message
     is separated by a blank line — but the export is the supported format. */
  function parseDiscord(html) {
    const msgs = messagesFromHtml(html);
    const alerts = new Map();   // trade_num → row
    const order = [];
    const warnings = [];
    let lastOpen = null;

    for (const msg of msgs) {
      const t = msg.text;
      const at = stamp(msg.ts);
      const idEntry = t.match(/^\s*ID\s*:\s*(\d+)\s*$/im);
      if (idEntry && /Ticker\s*:/i.test(t)) {
        const id = 'O' + idEntry[1];
        const type = field(t, 'Type').toLowerCase();
        const entry = num(field(t, 'Entry'));
        const stopRaw = field(t, 'Stop');
        const allIn = /all\s*in/i.test(stopRaw);
        const stop = allIn ? 0 : num(stopRaw);
        const risk = entry == null ? null : r2((entry - (stop || 0)) * 100);
        const expiry = field(t, 'Expiry').replace(/\s+/g, ' ');
        const row = {
          trade_num: id,
          entry_time: at ? at.time : '',
          trade_date: at ? at.date : '',
          ticker: field(t, 'Ticker').toUpperCase(),
          strike: num(field(t, 'Strike')),
          expiry: /^0\s*dte$/i.test(expiry) ? '0DTE' : expiry,
          option_type: /put/.test(type) ? 'PUT' : /call/.test(type) ? 'CALL' : '',
          direction: /sell/.test(type) ? 'Sell' : 'Buy',
          entry_price: entry,
          stop_price: allIn ? 'all in' : stop,
          exit_price: null,
          dollar_pl: null,
          risk_dollars: risk,
          is_win: null,
          outcome: 'Open',
          notes: field(t, 'Notes'),
          source: 'discord',
        };
        if (entry == null) warnings.push(`${id}: no entry price found`);
        if (!allIn && stop == null) warnings.push(`${id}: no stop found — risk not logged`);
        if (!alerts.has(id)) order.push(id);
        alerts.set(id, row);
        lastOpen = id;
        continue;
      }
      /* Result line: "ID 41: +115", "ID 42: -70$", "ID 43: 600+", "Id: -260" */
      const res = t.match(/^\s*ID\s*(\d+)?\s*:\s*([+-]?)\s*\$?\s*([\d,]+(?:\.\d+)?)\s*\$?\s*([+-]?)\s*$/im);
      if (res && !/Ticker\s*:/i.test(t)) {
        const id = res[1] ? 'O' + res[1] : lastOpen;
        const sign = (res[2] || res[4]) === '-' ? -1 : 1;
        const pl = sign * num(res[3]);
        const row = id && alerts.get(id);
        if (!row) { warnings.push(`result "${t.trim()}" (${msg.ts.slice(0, 15)}) has no matching alert in this export`); continue; }
        if (!res[1]) warnings.push(`"${t.trim()}" has no ID number — assigned to ${id}, the most recent open alert`);
        row.dollar_pl = pl;
        row.is_win = pl > 0;
        row.outcome = pl > 0 ? 'Win' : 'Loss';
        if (lastOpen === id) lastOpen = null;
      }
    }
    const rows = order.map(id => alerts.get(id));
    rows.filter(r => r.outcome === 'Open').forEach(r => warnings.push(`${r.trade_num}: no result posted yet — kept as Open`));
    return { rows, warnings, messages: msgs.length };
  }

  /* CSV in the journal schema (as exported from the options dashboard). */
  function splitCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim() !== ''));
  }

  function parseCSV(text) {
    const t = splitCSV(String(text).replace(/^﻿/, ''));
    if (!t.length) return { rows: [], warnings: ['empty file'] };
    const head = t[0].map(h => h.trim().toLowerCase());
    if (!head.includes('trade_num') || !head.includes('dollar_pl')) return { rows: [], warnings: ['not a journal CSV (needs trade_num and dollar_pl columns)'] };
    const rows = t.slice(1).map(c => {
      const o = {}; head.forEach((h, i) => { o[h] = (c[i] == null ? '' : c[i]).trim(); });
      const pl = num(o.dollar_pl);
      const date = (o.trade_date || o.entry_time || '').match(/^(\d{4}-\d{2}-\d{2})/);
      const outcome = o.outcome || (pl == null ? 'Open' : pl > 0 ? 'Win' : 'Loss');
      return {
        trade_num: o.trade_num, entry_time: o.entry_time || '', trade_date: date ? date[1] : (o.trade_date || ''),
        ticker: (o.ticker || '').toUpperCase(), strike: num(o.strike), expiry: o.expiry || '',
        option_type: (o.option_type || '').toUpperCase(), direction: o.direction || 'Buy',
        entry_price: num(o.entry_price), stop_price: num(o.stop_price), exit_price: num(o.exit_price),
        dollar_pl: pl, risk_dollars: num(o.risk_dollars), is_win: pl == null ? null : pl > 0,
        outcome, notes: o.notes || '', source: o.source || 'csv',
      };
    });
    return { rows, warnings: [] };
  }

  /* Journal dates come as "2026-04-03", "4/3/2026" or only inside entry_time. */
  function isoDate(r) {
    for (const v of [r.trade_date, r.entry_time]) {
      const t = String(v || '').trim();
      let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (m) return `${m[1]}-${m[2]}-${m[3]}`;
      m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (m) return `${m[3]}-${pad(m[1])}-${pad(m[2])}`;
    }
    return '';
  }

  const idNum = id => parseInt(String(id).replace(/\D/g, ''), 10) || 0;

  /* Merge incoming rows into the journal by trade_num. A closed incoming row replaces an
     open or different one; an Open incoming row never overwrites a closed one.
     Fields the incoming row lacks are kept from the existing row. */
  function merge(existing, incoming) {
    const map = new Map((existing || []).map(r => [r.trade_num, r]));
    const report = { added: [], updated: [], unchanged: [] };
    for (const r of incoming) {
      const prev = map.get(r.trade_num);
      if (!prev) { map.set(r.trade_num, r); report.added.push(r.trade_num); continue; }
      if (r.outcome === 'Open' && prev.outcome !== 'Open') { report.unchanged.push(r.trade_num); continue; }
      const next = { ...prev };
      for (const [k, v] of Object.entries(r)) if (v !== null && v !== '' && v !== undefined) next[k] = v;
      const same = JSON.stringify(prev) === JSON.stringify(next);
      map.set(r.trade_num, next);
      (same ? report.unchanged : report.updated).push(r.trade_num);
    }
    const rows = [...map.values()].sort((a, b) => idNum(a.trade_num) - idNum(b.trade_num));
    return { rows, report };
  }

  function summary(rows) {
    const closed = rows.filter(r => r.outcome !== 'Open' && r.dollar_pl != null);
    const pl = closed.map(r => r.dollar_pl);
    const wins = pl.filter(p => p > 0), losses = pl.filter(p => p <= 0);
    const gp = wins.reduce((a, b) => a + b, 0), gl = -losses.reduce((a, b) => a + b, 0);
    let cum = 0, peak = 0, dd = 0;
    const curve = closed.map(r => { cum += r.dollar_pl; peak = Math.max(peak, cum); dd = Math.max(dd, peak - cum); return { id: r.trade_num, date: isoDate(r), pl: r.dollar_pl, cum }; });
    const Rs = closed.filter(r => r.risk_dollars > 0).map(r => r.dollar_pl / r.risk_dollars);
    return {
      trades: closed.length, open: rows.length - closed.length, wins: wins.length, losses: losses.length,
      winRate: closed.length ? wins.length / closed.length : null,
      net: cum, grossProfit: gp, grossLoss: gl,
      profitFactor: gl > 0 ? gp / gl : null,
      avgWin: wins.length ? gp / wins.length : null, avgLoss: losses.length ? gl / losses.length : null,
      avgR: Rs.length ? Rs.reduce((a, b) => a + b, 0) / Rs.length : null,
      maxDrawdown: dd, best: pl.length ? Math.max(...pl) : null, worst: pl.length ? Math.min(...pl) : null,
      first: closed.length ? isoDate(closed[0]) : null, last: closed.length ? isoDate(closed[closed.length - 1]) : null,
      curve,
    };
  }

  const api = { parseDiscord, parseCSV, merge, summary, isoDate, messagesFromHtml };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OptionsJournal = api;
})(typeof window !== 'undefined' ? window : this);
