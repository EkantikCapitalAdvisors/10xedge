/**
 * Ekantik interest forms -> one Google Sheet, one tab per form.
 *
 *   Cash-Flow Strategy  (ECFS site, page=cash-flow)        -> the FIRST tab, exactly as before
 *   10x Speculative Cash (page=speculative-cash)            -> tab "Speculative Cash" (created on first use)
 *   Ekantik Ascent       (page=ascent)                      -> tab "Ascent"           (created on first use)
 *
 * Update (keeps the same /exec URL):
 *  1. Open the Google Sheet -> Extensions -> Apps Script.
 *  2. Replace the whole script with this file and save.
 *  3. Deploy -> Manage deployments -> pencil (Edit) -> Version: "New version" -> Deploy.
 *     Do NOT use "New deployment": that makes a new URL and the live forms would stop saving.
 *  4. Open the /exec URL in a browser. It should list "forms": cash-flow, speculative-cash, ascent.
 */

const NOTIFY_EMAIL = 'info@ekantikcapital.com'; // '' turns off the email on each new response

const FORMS = {
  'cash-flow': {
    label: 'Cash-Flow', tab: null, // null = first tab (unchanged from the original script)
    fields: ['received_at', 'name', 'email', 'phone', 'portfolio_size', 'timing', 'message', 'acknowledged', 'ref', 'page'],
    required: ['name', 'email', 'portfolio_size'], summary: 'portfolio_size'
  },
  'speculative-cash': {
    label: 'Speculative Cash', tab: 'Speculative Cash',
    fields: ['received_at', 'name', 'email', 'phone', 'amount', 'futures_experience', 'message', 'acknowledged', 'ref', 'page'],
    required: ['name', 'email', 'amount'], summary: 'amount'
  },
  'ascent': {
    label: 'Ascent', tab: 'Ascent',
    fields: ['received_at', 'name', 'email', 'message', 'acknowledged', 'ref', 'page'],
    required: ['name', 'email'], summary: ''
  }
};

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p._gotcha) return json_({ ok: true }); // bot trap: pretend success, store nothing
  const form = FORMS[p.page] || FORMS['cash-flow']; // anything unrecognised keeps the original behaviour
  if (form.required.some(f => !p[f]) || p.acknowledged !== 'yes' || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(p.email)) {
    return json_({ ok: false, error: 'missing_fields' });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = form.tab ? (ss.getSheetByName(form.tab) || ss.insertSheet(form.tab)) : ss.getSheets()[0];
    if (sh.getLastRow() === 0) {
      sh.appendRow(form.fields);
      sh.setFrozenRows(1);
    }
    sh.appendRow([new Date()].concat(form.fields.slice(1).map(f => clean_(p[f]))));
  } finally {
    lock.releaseLock();
  }
  if (NOTIFY_EMAIL) {
    try {
      const extra = form.summary ? ' (' + clean_(p[form.summary]) + ')' : '';
      MailApp.sendEmail(NOTIFY_EMAIL, 'New interest — ' + form.label + ': ' + clean_(p.name) + extra,
        form.fields.slice(1).map(f => f + ': ' + clean_(p[f])).join('\n'));
    } catch (err) { /* the row is saved even if the email fails */ }
  }
  return json_({ ok: true });
}

// Deployment check: open the /exec URL in a browser.
function doGet() {
  return json_({ ok: true, service: 'cash-flow interest form', forms: Object.keys(FORMS) });
}

// Plain text only, length-limited, never interpreted as a spreadsheet formula.
function clean_(v) {
  return String(v == null ? '' : v).slice(0, 2000).replace(/^[=+\-@]/, "'$&");
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
