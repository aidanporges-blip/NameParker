/* Unit test: sending the anonymous session log to the team's Google Sheet (storage.js).
   Uses a fake navigator.sendBeacon and fetch, so nothing really leaves the machine. */

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("../helpers/load-app");

// Loads the app with a fake network. `url` is the web app address ("" = not set up).
function setup({ url = "https://example.test/exec", webdriver = false, beaconWorks = true } = {}) {
  const run = loadApp();
  run(`
    globalThis.__beacons = []; globalThis.__fetches = [];
    globalThis.navigator = {
      webdriver: ${webdriver},
      sendBeacon: (u, body) => { globalThis.__beacons.push({ url: u, body: JSON.parse(body) }); return ${beaconWorks}; },
    };
    globalThis.fetch = (u, opts) => { globalThis.__fetches.push({ url: u, body: JSON.parse(opts.body), opts }); return Promise.resolve(); };
    LOG_SEND_URL = ${JSON.stringify(url)};
  `);
  return run;
}

// Logs n answer events for a fake student.
const logAnswers = (run, n) =>
  run(`for (let i = 0; i < ${n}; i++) logEvent("answer", { round: 1, section: "D", student_id: "s" + i, student_name: "Lucia Moreno", result: "right", ms: 900 })`);

test("nothing is sent when no web app address is set", () => {
  const run = setup({ url: "" });
  logAnswers(run, 25);
  run(`fireWindowEvent("pagehide", {})`);
  assert.equal(run("__beacons.length + __fetches.length"), 0);
  assert.equal(run("canSend()"), false);
});

test("events are sent in batches of 10, with the device and session, and no student names", () => {
  const run = setup();
  logAnswers(run, 10);
  const beacons = run("__beacons");
  assert.equal(beacons.length, 1);
  const { url, body } = beacons[0];
  assert.equal(url, "https://example.test/exec");
  assert.equal(body.events.length, 10);
  assert.ok(body.device && body.session);
  assert.equal(body.events[0].student_id, "s0");
  assert.equal(body.events[0].event, "answer");
  assert.ok(!JSON.stringify(body).includes("Lucia"), "a student name was sent");
  assert.ok(!JSON.stringify(body).includes("student_name"));
});

test("the rest are sent when the page is hidden or closed", () => {
  const run = setup();
  logAnswers(run, 13);
  assert.equal(run("__beacons.length"), 1); // the first 10
  run(`fireWindowEvent("pagehide", {})`);
  assert.equal(run("__beacons.length"), 2);
  assert.equal(run("__beacons[1].body.events.length"), 3);
  run(`fireWindowEvent("pagehide", {})`); // nothing left: no empty send
  assert.equal(run("__beacons.length"), 2);
});

test("a short round is sent as soon as it ends, without waiting for 10 events or the page closing", () => {
  const run = setup();
  run(`logEvent("round_start", { round: 1, section: "D" })`);
  logAnswers(run, 3);
  assert.equal(run("__beacons.length"), 0, "nothing sent mid-round");
  run(`logEvent("round_end", { round: 1, section: "D", reason: "ended early" })`);
  assert.equal(run("__beacons.length"), 1);
  assert.equal(run("__beacons[0].body.events.length"), 5);
  assert.equal(run("__beacons[0].body.events[4].event"), "round_end");
});

test("Class complete and errors are sent straight away too", () => {
  const run = setup();
  run(`logEvent("class_complete", { round: 1, section: "D" })`);
  run(`logEvent("error", { message: "boom", where: "app.js:1" })`);
  assert.equal(run("__beacons.length"), 2);
  assert.deepEqual(JSON.parse(run(`JSON.stringify(__beacons.map((b) => b.body.events[0].event))`)), ["class_complete", "error"]);
});

test("every event is still saved on the device, whether or not it is sent", () => {
  const run = setup();
  logAnswers(run, 13);
  assert.equal(run("loadEvents().length"), 13);
  assert.equal(run("loadEvents()[0].student_name"), "Lucia Moreno"); // kept on the device for the moderator
});

test("turning sending off stops it, and the choice is saved", () => {
  const run = setup();
  run("setSending(false)");
  logAnswers(run, 25);
  run(`fireWindowEvent("pagehide", {})`);
  assert.equal(run("__beacons.length"), 0);
  assert.equal(run(`JSON.parse(localStorage.getItem("guess-hoo-send-v1")).enabled`), false);
  run("setSending(true)");
  logAnswers(run, 10);
  assert.equal(run("__beacons.length"), 1);
});

test("automated test browsers never send, and see no notice", () => {
  const run = setup({ webdriver: true });
  logAnswers(run, 25);
  run(`fireWindowEvent("pagehide", {})`);
  assert.equal(run("__beacons.length + __fetches.length"), 0);
  run(`go("home")`);
  assert.ok(!run("homeScreen()").includes("sends anonymous usage"));
});

test("if sendBeacon refuses, fetch sends the batch instead", () => {
  const run = setup({ beaconWorks: false });
  logAnswers(run, 10);
  const fetches = JSON.parse(run("JSON.stringify(__fetches.map((f) => ({ n: f.body.events.length, mode: f.opts.mode, type: f.opts.headers['Content-Type'] })))"));
  assert.deepEqual(fetches, [{ n: 10, mode: "no-cors", type: "text/plain" }]);
});

test("Today shows the notice until it is dismissed; Moderator controls has the off switch", () => {
  const run = setup();
  assert.ok(run("homeScreen()").includes("This test version sends anonymous usage"));
  run("ACTIONS.dismissSendNotice()");
  assert.ok(!run("homeScreen()").includes("This test version sends anonymous usage"));
  run("state.modOpen = true");
  assert.match(run("moderatorPanel()"), /Send anonymous usage: On/);
  run("ACTIONS.toggleSending()");
  assert.match(run("moderatorPanel()"), /Send anonymous usage: Off/);
});

test("redrawing the screen doesn't write the send settings again and again", () => {
  const run = setup();
  run(`globalThis.__writes = 0; const set = localStorage.setItem; localStorage.setItem = (k, v) => { if (k === "guess-hoo-send-v1") __writes++; set(k, v); }`);
  for (let i = 0; i < 50; i++) run(`homeScreen(); state.modOpen = true; moderatorPanel();`);
  assert.ok(run("__writes") <= 1, `${run("__writes")} writes`);
});
