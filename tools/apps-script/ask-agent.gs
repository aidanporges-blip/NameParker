/**
 * Guess hoo? "Ask about Guess hoo?" agent, for the Moderator panel.
 *
 * Someone asks the moderator a question about the product, the repo, the design or the stack.
 * The moderator types it into the panel; this web app asks Claude and sends back a short,
 * plain-language answer. Claude can read the public GitHub repo and the OEC totals on the
 * session log's "OEC summary" tab. It never sees raw log rows or the git-ignored local/ folder.
 *
 * Setup (once):
 *   1. Create an API key at https://console.anthropic.com (Settings > API keys).
 *   2. Open https://script.google.com, create a new project, paste this file in as Code.gs.
 *   3. Project Settings > Script Properties > Add property:
 *        ANTHROPIC_API_KEY = <your key>
 *      Paste the key here only. Never put it in this file or in the repo.
 *   4. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *      Approve the permissions it asks for (external requests, and reading the session log Sheet).
 *   5. Copy the web app URL (ends in /exec) into ASK_AGENT_URL in storage.js.
 *
 * Request:  POST, body text/plain JSON {"question": "...", "lang": "en" | "es"}  (lang is optional; default "en")
 * Reply:    {"ok": true, "answer": "..."}  or  {"ok": false, "error": "..."}
 *
 * Limits, because the URL is public and every question costs money (about 2-5 cents):
 *   - 500 characters per question
 *   - 50 questions a day (all callers together)
 *   - at most 5 tool rounds per question
 *
 * Model: claude-opus-5-5 at low effort. Refusal fallbacks are on ("fallbacks": "default"):
 * if the model declines a question, the API retries it on Anthropic's recommended fallback model.
 */

const MODEL = "claude-opus-5-5";
const API_URL = "https://api.anthropic.com/v1/messages";
const REPO = "aidanporges-blip/NameParker";
const RAW_BASE = "https://raw.githubusercontent.com/" + REPO + "/main/";
const SESSION_LOG_ID = "1M9NmfmbiKkPR7siWmUNVbGMD82mMnREWRn9i-PaEcag";
const OEC_TAB = "OEC summary";

const MAX_QUESTION = 500;
const DAILY_LIMIT = 50;
const MAX_TOOL_ROUNDS = 5;
const MAX_FILE_CHARS = 60000;
const CACHE_SECONDS = 600;

const INSTRUCTIONS = [
  "You answer questions about Guess hoo?, a mobile web app built by team NameParker that helps professors learn and confidently use their students' names.",
  "A team member is in a conversation (a class, a demo, a usability session) and someone just asked them a question. They will read your answer aloud or paraphrase it.",
  "Answer in one to three short, plain sentences that a non-programmer understands. No jargon unless the question uses it; no markdown, lists or headings.",
  "If it helps, name the one file where the answer lives (for example views.js or docs/design-notes.md).",
  "The design notes and README are below. For anything else, use the tools: list the repo's files, read a file, or get the live OEC numbers from the session log.",
  "If the repo and the numbers don't settle it, say you don't know rather than guess.",
  "Reply in the language the question is asked in, unless told otherwise below. Keep file and function names as they are.",
  "All student data in the app is fake. Never ask for or repeat a real student's name."
].join("\n");

const TOOLS = [
  {
    name: "list_repo_files",
    description: "List every file path in the Guess hoo? GitHub repo (main branch). Use it to find which file to read.",
    input_schema: { type: "object", properties: {}, additionalProperties: false }
  },
  {
    name: "read_repo_file",
    description: "Read one text file from the Guess hoo? repo (main branch), e.g. app.js, views.js, storage.js, style.css, tests/unit/rules.test.js. Long files are cut at 60,000 characters.",
    input_schema: {
      type: "object",
      properties: { path: { type: "string", description: "Path from the repo root, as list_repo_files gives it." } },
      required: ["path"],
      additionalProperties: false
    }
  },
  {
    name: "get_live_oec_numbers",
    description: "Read the current totals from the 'OEC summary' tab of the session log Sheet: the settings, activity counts and each OEC's numerator, denominator and rate. Totals only, never individual rows.",
    input_schema: { type: "object", properties: {}, additionalProperties: false }
  }
];

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const question = String(body.question || "").trim();
    const lang = body.lang === "es" ? "es" : "en";
    if (!question) return reply({ ok: false, error: "Type a question first." });
    if (question.length > MAX_QUESTION) {
      return reply({ ok: false, error: "Keep questions under " + MAX_QUESTION + " characters." });
    }
    if (!takeDailySlot()) {
      return reply({ ok: false, error: "The agent has answered its " + DAILY_LIMIT + " questions for today. Try again tomorrow." });
    }
    return reply({ ok: true, answer: ask(question, lang) });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: "Something went wrong asking the agent. Try again in a minute." });
  }
}

function doGet() {
  return reply({ ok: true, info: "Guess hoo? ask agent. POST {\"question\": \"...\"}." });
}

function ask(question, lang) {
  const key = PropertiesService.getScriptProperties().getProperty("ANTHROPIC_API_KEY");
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set in Script Properties.");

  const system = [
    { type: "text", text: INSTRUCTIONS },
    {
      type: "text",
      text: "<design_notes>\n" + cachedFetch("docs/design-notes.md") + "\n</design_notes>\n\n<readme>\n" +
        cachedFetch("README.md") + "\n</readme>",
      cache_control: { type: "ephemeral" }
    }
  ];
  // After the cached block, so switching language doesn't lose the cache.
  if (lang === "es") {
    system.push({ type: "text", text: "Answer in simple, natural Spanish, whatever language the question is in." });
  }
  const messages = [{ role: "user", content: question }];

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const res = callClaude(key, system, messages, round < MAX_TOOL_ROUNDS);
    if (res.stop_reason === "refusal") return "I can't help with that one.";

    const toolUses = res.content.filter(b => b.type === "tool_use");
    if (res.stop_reason !== "tool_use" || toolUses.length === 0) {
      const text = res.content.filter(b => b.type === "text").map(b => b.text).join(" ").trim();
      return text || "I don't know.";
    }

    messages.push({ role: "assistant", content: res.content });
    messages.push({
      role: "user",
      content: toolUses.map(t => ({ type: "tool_result", tool_use_id: t.id, content: runTool(t.name, t.input || {}) }))
    });
  }
  return "That took too many lookups. Try asking a narrower question.";
}

function callClaude(key, system, messages, allowTools) {
  const payload = {
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low" },
    fallbacks: "default",
    system: system,
    messages: messages
  };
  // On the last round, offer no tools so the model has to answer with what it has.
  if (allowTools) payload.tools = TOOLS;

  const resp = UrlFetchApp.fetch(API_URL, {
    method: "post",
    contentType: "application/json",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2026-10-21",
      "anthropic-beta": "server-side-fallback-2026-07-01"
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  const code = resp.getResponseCode();
  if (code !== 200) throw new Error("Claude API " + code + ": " + resp.getContentText().slice(0, 500));
  return JSON.parse(resp.getContentText());
}

function runTool(name, input) {
  try {
    if (name === "list_repo_files") return listRepoFiles();
    if (name === "read_repo_file") return readRepoFile(String(input.path || ""));
    if (name === "get_live_oec_numbers") return liveOecNumbers();
    return "Unknown tool: " + name;
  } catch (err) {
    return "Tool error: " + err.message;
  }
}

function listRepoFiles() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get("tree");
  if (hit) return hit;
  const resp = UrlFetchApp.fetch("https://api.github.com/repos/" + REPO + "/git/trees/main?recursive=1", {
    headers: { Accept: "application/vnd.github+json" },
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) return "Could not list the repo (GitHub " + resp.getResponseCode() + ").";
  const paths = JSON.parse(resp.getContentText()).tree.filter(t => t.type === "blob").map(t => t.path).join("\n");
  cache.put("tree", paths.slice(0, 90000), CACHE_SECONDS);
  return paths;
}

function readRepoFile(path) {
  if (!/^[\w./ -]+$/.test(path) || path.indexOf("..") !== -1) return "That isn't a valid repo path.";
  if (/\.(png|jpe?g|gif|webp|ico|pdf|zip|woff2?)$/i.test(path)) return "That's a binary file; I can only read text files.";
  const text = cachedFetch(path);
  return text.length > MAX_FILE_CHARS ? text.slice(0, MAX_FILE_CHARS) + "\n[cut at " + MAX_FILE_CHARS + " characters]" : text;
}

function cachedFetch(path) {
  const cache = CacheService.getScriptCache();
  const key = "f:" + path;
  const hit = cache.get(key);
  if (hit !== null) return hit;
  const resp = UrlFetchApp.fetch(RAW_BASE + path.split("/").map(encodeURIComponent).join("/"), { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) return "(Could not read " + path + ": GitHub " + resp.getResponseCode() + ")";
  const text = resp.getContentText();
  if (text.length < 95000) cache.put(key, text, CACHE_SECONDS); // CacheService caps values at 100 KB
  return text;
}

function liveOecNumbers() {
  const sheet = SpreadsheetApp.openById(SESSION_LOG_ID).getSheetByName(OEC_TAB);
  if (!sheet) return "The OEC summary tab is missing.";
  // A1:F30 holds the settings, activity counts and the OEC table; workings and later rows are left out.
  return sheet.getRange("A1:F30").getDisplayValues()
    .filter(r => r.some(c => c !== ""))
    .map(r => r.filter(c => c !== "").join(" | "))
    .join("\n");
}

function takeDailySlot() {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const props = PropertiesService.getScriptProperties();
    const today = Utilities.formatDate(new Date(), "America/New_York", "yyyy-MM-dd");
    const used = props.getProperty("day") === today ? Number(props.getProperty("used") || 0) : 0;
    if (used >= DAILY_LIMIT) return false;
    props.setProperties({ day: today, used: String(used + 1) });
    return true;
  } finally {
    lock.releaseLock();
  }
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
