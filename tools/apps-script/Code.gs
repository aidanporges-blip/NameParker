/** @OnlyCurrentDoc */
// The line above limits this script to the one spreadsheet it is attached to:
// Google's permission prompt should ask for "this spreadsheet" only, never all your Sheets.

/* Guess hoo? session log receiver (Google Apps Script, attached to the "Guess hoo? session log" Sheet).

   The app's storage.js sends batches of anonymous log events here as JSON:
     { "device": "…", "session": "…", "events": [ { "timestamp": "…", "event": "answer", … }, … ] }
   Each event becomes one row on the first tab, in the COLUMNS order below. Anything else is ignored.

   How to deploy (the Sheet's owner does this once):
     1. In the Sheet: Extensions → Apps Script, replace the code with this file, and save.
     2. Deploy → New deployment → type "Web app". Execute as: Me. Who has access: Anyone.
     3. Approve the permission prompt. It should mention only this spreadsheet.
     4. Copy the web app URL into LOG_SEND_URL in storage.js.
   To stop collecting: Deploy → Manage deployments → Archive. */

const COLUMNS = ["received_at", "device", "session", "timestamp", "round", "event", "section", "mode", "duration",
  "names", "ms", "student_id", "result", "new_status", "reason", "score", "seconds_played", "message", "where"];
const MAX_EVENTS = 50;   // per request
const MAX_TEXT = 200;    // characters per cell

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply({ ok: false, error: "Send JSON." });
  }
  const events = Array.isArray(body.events) ? body.events.slice(0, MAX_EVENTS) : [];
  const device = clean(body.device);
  const session = clean(body.session);
  const receivedAt = new Date().toISOString();
  const rows = events
    .filter((ev) => ev && typeof ev === "object")
    .map((ev) => COLUMNS.map((c) =>
      c === "received_at" ? receivedAt : c === "device" ? device : c === "session" ? session : clean(ev[c])));

  if (rows.length > 0) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    const lock = LockService.getScriptLock(); // two phones sending at once must not write over each other
    lock.waitLock(10000);
    try {
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, COLUMNS.length).setValues(rows);
    } finally {
      lock.releaseLock();
    }
  }
  return reply({ ok: true, added: rows.length });
}

// Text only, cut to MAX_TEXT, and never a formula (a cell starting with = + - @ would be run by Sheets).
function clean(value) {
  if (value === undefined || value === null) return "";
  let text = String(value).slice(0, MAX_TEXT);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return text;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
