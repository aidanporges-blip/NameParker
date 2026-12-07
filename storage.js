/* Guess Hoo? (Name Parker) storage: the only place the app saves and loads progress, and the only place
   that sends anything off the device (the anonymous session log, at the bottom of this file).
   For now it uses the browser's own storage (localStorage), so progress stays on
   this device and in this browser only. When we add logins and a real database,
   we replace these three functions and nothing else in the app has to change. */

const STORAGE_KEY = "guess-hoo-progress-v1";

// The parts of the app state worth remembering between visits.
const SAVED_FIELDS = ["sections", "activeKey", "week", "mode", "duration", "namesFilter"];

// Returns the saved progress, or null if there isn't any (or it can't be read).
function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object" || !saved.sections) return null;
    return saved;
  } catch (e) {
    return null; // Storage is blocked or the saved data is damaged; start fresh.
  }
}

function saveProgress(state) {
  try {
    const toSave = {};
    SAVED_FIELDS.forEach((field) => {
      toSave[field] = state[field];
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  } catch (e) {
    // Storage is blocked (for example, a private window). The app still works; it just won't remember.
  }
}

function clearProgress() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    // Nothing to clear.
  }
}

/* ---------------- Session log (for moderators running usability sessions) ----------------
   A separate list of timestamped events, kept apart from progress so "Reset all progress"
   never touches it. Saved as { events: [...], exportedAt: "<ISO time>" or null }. */

const LOG_KEY = "guess-hoo-log-v1";
const LOG_MAX_EVENTS = 5000; // keep the newest 5,000 so storage can't fill up
const LOG_COLUMNS = ["timestamp", "round", "event", "section", "mode", "duration", "names", "ms",
  "student_id", "student_name", "result", "new_status", "reason", "score", "seconds_played",
  "message", "where"]; // message and where: for "error" events (what broke, and which file and line)

function readLog() {
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    const log = raw ? JSON.parse(raw) : null;
    if (log && Array.isArray(log.events)) return log;
  } catch (e) {
    // Storage is blocked or the log is damaged; treat it as empty.
  }
  return { events: [], exportedAt: null };
}

function writeLog(log) {
  try {
    window.localStorage.setItem(LOG_KEY, JSON.stringify(log));
  } catch (e) {
    // Storage is blocked (for example, a private window). Practice still works; nothing is logged.
  }
}

// True if this browser lets the app save the log. Checked up front so the moderator can see
// "logging is off" before a session starts, not at Export time when the session is already lost.
// Checked once per page load: the moderator panel asks on every redraw, and each check writes to storage.
let logAvailable = null;
function canLog() {
  if (logAvailable !== null) return logAvailable;
  try {
    const probe = "guess-hoo-log-probe";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    logAvailable = true;
  } catch (e) {
    logAvailable = false;
  }
  return logAvailable;
}

// Adds one event, stamped with the current time. `fields` holds the event's own details.
function logEvent(event, fields) {
  const entry = Object.assign({ timestamp: new Date().toISOString(), event }, fields);
  const log = readLog();
  log.events.push(entry);
  if (log.events.length > LOG_MAX_EVENTS) log.events = log.events.slice(-LOG_MAX_EVENTS);
  writeLog(log);
  queueForSending(entry);
}

function loadEvents() {
  return readLog().events;
}

// True if something was logged after the last export (so clearing would lose it).
function hasUnexportedEvents() {
  const log = readLog();
  if (log.events.length === 0) return false;
  const last = log.events[log.events.length - 1].timestamp;
  return !log.exportedAt || log.exportedAt < last;
}

// Returns the whole log as CSV text (one row per event), or null if nothing is logged.
// Also records the export time, so "Clear log" knows the events are safe.
function exportEvents() {
  const log = readLog();
  if (log.events.length === 0) return null;
  const cell = (v) => {
    const text = v === undefined || v === null ? "" : String(v);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const rows = log.events.map((e) => LOG_COLUMNS.map((c) => cell(e[c])).join(","));
  log.exportedAt = new Date().toISOString();
  writeLog(log);
  return [LOG_COLUMNS.join(","), ...rows].join("\n") + "\n";
}

function clearEvents() {
  try {
    window.localStorage.removeItem(LOG_KEY);
  } catch (e) {
    // Nothing to clear.
  }
}

/* ---------------- Sending the log to the team (anonymous) ----------------
   A copy of each log event is sent to the team's Google Sheet through a small Apps Script web app
   (tools/apps-script/Code.gs). Student names are never sent: only the student ID. The tester can turn
   sending off in Moderator controls. Nothing is sent when no address is set, or when the browser is being
   driven by automated tests (so CI and the live-site check don't fill the Sheet). Sending never blocks or
   breaks the app: the event is always saved on the device first. */

// The Apps Script web app address (from Deploy → Manage deployments); set to "" to stop sending.
let LOG_SEND_URL = "https://script.google.com/macros/s/AKfycbwlfQVF3nxs8I9GFITj8nyxF7tmByjGHDXEkn6wO7X2dUBpa1nHf6WzPdgzGdyITfqD/exec";
const SEND_KEY = "guess-hoo-send-v1"; // { device, enabled, noticeSeen }
const SEND_BATCH = 10; // send after this many events, and whenever the page is hidden or closed
// Also send straight away after these, so a short practice reaches the Sheet as soon as it ends.
const SEND_NOW_EVENTS = new Set(["round_end", "class_complete", "error"]);
const SEND_FIELDS = LOG_COLUMNS.filter((c) => c !== "student_name");
const SEND_SESSION = randomId(); // one per page load
let sendSettingsCache = null;
let sendQueue = [];

function randomId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

// Read once per page load and kept in memory, so redrawing the screen never writes to storage.
function sendSettings() {
  if (sendSettingsCache) return sendSettingsCache;
  try {
    const saved = JSON.parse(window.localStorage.getItem(SEND_KEY));
    if (saved && saved.device) sendSettingsCache = saved;
  } catch (e) {
    // Blocked or damaged; start fresh below.
  }
  if (!sendSettingsCache) {
    sendSettingsCache = { device: randomId(), enabled: true, noticeSeen: false };
    saveSendSettings();
  }
  return sendSettingsCache;
}

function saveSendSettings() {
  try {
    window.localStorage.setItem(SEND_KEY, JSON.stringify(sendSettingsCache));
  } catch (e) {
    // Storage is blocked; the setting lasts until the page closes.
  }
}

// True if this copy of the app is set up to send (an address is set and it isn't an automated test).
function canSend() {
  // No navigator means Node tests; webdriver means a scripted browser (CI, the live-site check). Neither sends.
  const automated = typeof navigator === "undefined" || navigator.webdriver === true;
  return LOG_SEND_URL !== "" && !automated;
}

function isSending() {
  return canSend() && sendSettings().enabled;
}

function setSending(on) {
  sendSettings().enabled = !!on;
  if (!on) sendQueue = [];
  saveSendSettings();
}

function sendNoticeSeen() {
  return sendSettings().noticeSeen;
}

function dismissSendNotice() {
  sendSettings().noticeSeen = true;
  saveSendSettings();
}

function queueForSending(entry) {
  if (!isSending()) return;
  const out = {};
  SEND_FIELDS.forEach((c) => {
    if (entry[c] !== undefined && entry[c] !== null) out[c] = String(entry[c]).slice(0, 200);
  });
  sendQueue.push(out);
  if (sendQueue.length >= SEND_BATCH || SEND_NOW_EVENTS.has(entry.event)) flushSendQueue();
}

// Sends everything queued. sendBeacon keeps working while the page closes; fetch is the fallback.
// Text/plain, so the browser sends it straight away without asking the server first.
function flushSendQueue() {
  if (sendQueue.length === 0 || !isSending()) return;
  const body = JSON.stringify({ device: sendSettings().device, session: SEND_SESSION, events: sendQueue });
  sendQueue = [];
  try {
    const sent = typeof navigator !== "undefined" && navigator.sendBeacon && navigator.sendBeacon(LOG_SEND_URL, body);
    if (!sent && typeof fetch === "function") {
      fetch(LOG_SEND_URL, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain" }, body })
        .catch(() => {}); // offline or blocked: the events are still saved on the device
    }
  } catch (e) {
    // Never let sending break the app.
  }
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  window.addEventListener("pagehide", flushSendQueue);
  window.addEventListener("visibilitychange", () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") flushSendQueue();
  });
}

/* ---------------- Session photo (for moderated usability sessions) ----------------
   A photo of the participant (the person testing the app), taken by the moderator with the participant's
   consent, sent to the team's "Guess hoo? session photos" Drive folder through a separate Apps Script
   (tools/apps-script/photo-receiver.gs). This is NOT anonymous and is kept apart from the session log:
   it has its own consent and its own Drive folder. Never a photo of a student. */

// The photo Apps Script web app address (Deploy → Manage deployments); set to "" to turn the photo feature off.
let PHOTO_SEND_URL = "https://script.google.com/macros/s/AKfycbwL6afmj4loB8tY8GwRVCXkYHzYbZbVRTX5TCqp_mfAXP50oGt42s7ARqGMh2PgKXtU/exec";

// True if the photo feature is set up (an address is set and this isn't an automated test).
function canSendPhoto() {
  const automated = typeof navigator === "undefined" || navigator.webdriver === true;
  return PHOTO_SEND_URL !== "" && !automated;
}

// Sends one photo (a "data:image/..." URL) to the Drive folder, tagged with the device and visit IDs.
// Returns a promise that resolves true on a sent request. no-cors, so the app can't read the result;
// the moderator confirms the photo saved by opening the Drive folder.
function sendSessionPhoto(dataUrl) {
  if (!canSendPhoto() || typeof fetch !== "function") return Promise.resolve(false);
  const body = JSON.stringify({ device: sendSettings().device, session: SEND_SESSION, image: dataUrl });
  return fetch(PHOTO_SEND_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body })
    .then(() => true)
    .catch(() => false); // offline or blocked; the moderator can try again
}

/* ---------------- Ask about Guess hoo? (moderator panel agent) ----------------
   Sends a moderator's question about the product to a separate Apps Script (tools/apps-script/ask-agent.gs),
   which asks Claude using the public repo and the OEC totals, and returns a short plain-language answer.
   Only the question text leaves the phone: no device ID, no log, no student data. */

// The ask-agent Apps Script web app address (Deploy → Manage deployments); "" turns the Ask box off.
// The language the agent answers in on this phone: "en" or "es". Saved, so a Spanish speaker sets it once.
const ASK_LANG_KEY = "guess-hoo-ask-lang-v1";
function askLang() {
  try {
    return window.localStorage.getItem(ASK_LANG_KEY) === "es" ? "es" : "en";
  } catch (e) {
    return "en";
  }
}
function setAskLang(lang) {
  try {
    window.localStorage.setItem(ASK_LANG_KEY, lang === "es" ? "es" : "en");
  } catch (e) {
    // Storage blocked (private window): the choice lasts until the page is closed.
  }
}

let ASK_AGENT_URL = "https://script.google.com/macros/s/AKfycbwBdjErIQ7jbR8ZQlZXKMJiElPSkM1OQd6C3sjNYXvCmAAzmq-zOScx2X4AUfLbktzuhQ/exec";
const ASK_MAX_CHARS = 500;

// True if the Ask box is set up (an address is set and this isn't an automated test).
function canAsk() {
  const automated = typeof navigator === "undefined" || navigator.webdriver === true;
  return ASK_AGENT_URL !== "" && !automated && typeof fetch === "function";
}

// Asks the agent one question. Resolves {ok:true, answer} or {ok:false, error}; never rejects.
// A text/plain POST is a "simple" request, so the browser can read Apps Script's JSON reply without a CORS preflight.
function askAgent(question) {
  const q = String(question || "").trim();
  if (!q) return Promise.resolve({ ok: false, error: "Type a question first." });
  if (q.length > ASK_MAX_CHARS) return Promise.resolve({ ok: false, error: `Keep questions under ${ASK_MAX_CHARS} characters.` });
  if (!canAsk()) return Promise.resolve({ ok: false, error: "The Ask agent isn't set up on this copy of the app." });
  return fetch(ASK_AGENT_URL, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ question: q, lang: askLang() }) })
    .then((res) => res.json())
    .then((data) => (data && data.ok && data.answer
      ? { ok: true, answer: String(data.answer) }
      : { ok: false, error: String((data && data.error) || "The agent didn't answer. Try again.") }))
    .catch(() => ({ ok: false, error: "Couldn't reach the agent. Check the connection and try again." }));
}
