/* Unit test: "Ask about Guess hoo?" in the moderator panel (storage.js askAgent + views.js / app.js).
   A fake fetch stands in for the ask-agent Apps Script; nothing reaches Claude. */

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("../helpers/load-app");

function setup({ url = "https://example.test/ask", webdriver = false, reply = { ok: true, answer: "Missed names come back within two questions." }, fail = false } = {}) {
  const run = loadApp();
  run(`
    globalThis.__fetches = [];
    globalThis.navigator = { webdriver: ${webdriver} };
    globalThis.fetch = (u, opts) => {
      globalThis.__fetches.push({ url: u, body: JSON.parse(opts.body), opts });
      return ${fail} ? Promise.reject(new Error("offline")) : Promise.resolve({ json: () => Promise.resolve(${JSON.stringify(reply)}) });
    };
    ASK_AGENT_URL = ${JSON.stringify(url)};
    state.modOpen = true;
  `);
  return run;
}

test("the Ask box is hidden until an agent address is set", () => {
  const run = setup({ url: "" });
  assert.equal(run("canAsk()"), false);
  assert.doesNotMatch(run("moderatorPanel()"), /Ask about Guess hoo\?/);
});

test("the Ask box is hidden in automated browser tests", () => {
  const run = setup({ webdriver: true });
  assert.equal(run("canAsk()"), false);
  assert.doesNotMatch(run("moderatorPanel()"), /Ask about Guess hoo\?/);
});

test("opening the Ask box shows the question form, the student-info note, and widens the panel", () => {
  const run = setup();
  assert.match(run("moderatorPanel()"), /Ask a question/);
  run("ACTIONS.toggleAsk()");
  const html = run("moderatorPanel()");
  assert.match(html, /class="mod wide"/);
  assert.match(html, /id="ask-question"/);
  assert.match(html, /Don't type student info/);
});

test("asking posts only the question as text/plain and shows the answer", async () => {
  const run = setup();
  run(`ACTIONS.toggleAsk(); state.ask.question = "  How do missed names work?  ";`);
  await run("submitAsk()");
  const f = run("__fetches");
  assert.equal(f.length, 1);
  assert.equal(f[0].url, "https://example.test/ask");
  assert.equal(f[0].opts.method, "POST");
  assert.equal(f[0].opts.headers["Content-Type"], "text/plain");
  assert.equal(f[0].opts.mode, undefined, "the app must be able to read the reply, so no no-cors");
  assert.equal(JSON.stringify(f[0].body), JSON.stringify({ question: "How do missed names work?", lang: "en" }), "only the trimmed question and the answer language are sent");
  assert.equal(run("state.ask.busy"), false);
  assert.match(run("moderatorPanel()"), /Missed names come back within two questions\./);
});

test("the answer is escaped, not run as HTML", async () => {
  const run = setup({ reply: { ok: true, answer: "<img src=x onerror=alert(1)>" } });
  run(`ACTIONS.toggleAsk(); state.ask.question = "hi";`);
  await run("submitAsk()");
  const html = run("moderatorPanel()");
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img/);
});

test("an error from the agent is shown instead of an answer", async () => {
  const run = setup({ reply: { ok: false, error: "The agent has answered its 50 questions for today." } });
  run(`ACTIONS.toggleAsk(); state.ask.question = "hi";`);
  await run("submitAsk()");
  assert.equal(run("state.ask.answer"), null);
  assert.match(run("moderatorPanel()"), /50 questions for today/);
});

test("a network failure shows a friendly error", async () => {
  const run = setup({ fail: true });
  run(`ACTIONS.toggleAsk(); state.ask.question = "hi";`);
  await run("submitAsk()");
  assert.match(run("state.ask.error"), /Couldn't reach the agent/);
});

test("empty and over-long questions never leave the phone", async () => {
  const run = setup();
  assert.equal((await run(`askAgent("   ")`)).ok, false);
  assert.equal((await run(`askAgent("x".repeat(501))`)).ok, false);
  assert.equal((await run(`askAgent("x".repeat(500))`)).ok, true);
  assert.equal(run("__fetches.length"), 1);
});

test("the agent answers in English unless Español is picked", async () => {
  const run = setup();
  run("ACTIONS.toggleAsk()");
  assert.match(run("moderatorPanel()"), /data-arg="en" aria-pressed="true">English/);
  await run(`askAgent("hi")`);
  assert.equal(run("__fetches[0].body.lang"), "en");
});

test("picking Español sends lang es and is remembered on this phone", async () => {
  const run = setup();
  run(`ACTIONS.toggleAsk(); ACTIONS.setAskLang("es");`);
  assert.match(run("moderatorPanel()"), /data-arg="es" aria-pressed="true">Español/);
  await run(`askAgent("¿Cómo funciona?")`);
  assert.equal(run("__fetches[0].body.lang"), "es");
  assert.equal(run(`window.localStorage.getItem("guess-hoo-ask-lang-v1")`), "es");
  run(`ACTIONS.setAskLang("en")`);
  assert.equal(run("askLang()"), "en");
});
