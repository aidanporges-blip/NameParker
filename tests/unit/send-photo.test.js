/* Unit test: the session photo (storage.js + the consent notice in views.js / app.js).
   The camera itself needs a browser, so these test the gating, the send, the consent notice, and that
   taking a photo has no UI of its own. A fake fetch stands in for the network; no camera is opened. */

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("../helpers/load-app");

const IMG = "data:image/jpeg;base64,/9j/AAAQSkZJRg==";

function setup({ url = "https://example.test/photo", webdriver = false } = {}) {
  const run = loadApp();
  run(`
    globalThis.__fetches = [];
    globalThis.navigator = { webdriver: ${webdriver} };
    globalThis.fetch = (u, opts) => { globalThis.__fetches.push({ url: u, body: JSON.parse(opts.body), opts }); return Promise.resolve(); };
    PHOTO_SEND_URL = ${JSON.stringify(url)};
  `);
  return run;
}

test("the photo feature is off until a web app address is set", () => {
  const run = setup({ url: "" });
  assert.equal(run("canSendPhoto()"), false);
  run(`sendSessionPhoto("${IMG}")`);
  assert.equal(run("__fetches.length"), 0);
});

test("sending a photo posts it to the photo address, with the device and session", () => {
  const run = setup();
  run(`sendSessionPhoto("${IMG}")`);
  const f = run("__fetches");
  assert.equal(f.length, 1);
  assert.equal(f[0].url, "https://example.test/photo");
  assert.equal(f[0].opts.mode, "no-cors");
  assert.equal(f[0].opts.headers["Content-Type"], "text/plain");
  assert.equal(f[0].body.image, IMG);
  assert.ok(f[0].body.device && f[0].body.session);
});

test("a photo sends even when anonymous usage sending is turned off", () => {
  const run = setup();
  run("setSending(false)");
  run(`sendSessionPhoto("${IMG}")`);
  assert.equal(run("__fetches.length"), 1, "the photo has its own consent, separate from the usage toggle");
});

test("automated test browsers never send a photo, and the Today notice doesn't offer one", () => {
  const run = setup({ webdriver: true });
  run(`sendSessionPhoto("${IMG}")`);
  assert.equal(run("__fetches.length"), 0);
  run(`go("home")`);
  assert.ok(!run("homeScreen()").includes("Take photo"));
});

test("the photo is offered in the Today consent notice, not in Moderator controls", () => {
  const off = setup({ url: "" }); // photo not set up
  assert.ok(!off("homeScreen()").includes("Take photo"));
  const on = setup();
  assert.match(on("homeScreen()"), /Take photo/);
  on("state.modOpen = true");
  assert.ok(!on("moderatorPanel()").toLowerCase().includes("photo"), "no photo controls in Moderator controls");
});

test("the consent notice explains the photo and names the limit", () => {
  const run = setup();
  const html = run("homeScreen()");
  assert.match(html, /take a photo of/);
  assert.match(html, /never of a student/);
  assert.match(html, /not anonymous/);
  assert.equal(run("__fetches.length"), 0, "nothing sent from the notice");
});

test("Take photo dismisses the notice and shows no dialog of our own", () => {
  const run = setup();
  run("ACTIONS.photoFromNotice()"); // no camera in Node, so this dismisses the notice and returns quietly
  assert.equal(run("sendNoticeSeen()"), true);
  assert.ok(!run("homeScreen()").includes("Take photo"), "the notice is gone");
  assert.equal(run("__fetches.length"), 0);
  assert.equal(run("typeof photoOverlay"), "undefined", "no overlay in the app");
  assert.equal(run("typeof takeSessionPhoto"), "function");
});

test("Skip photo asks to confirm first; confirming dismisses the notice", () => {
  const run = setup();
  run("ACTIONS.askSkipPhoto()");
  assert.equal(run("sendNoticeSeen()"), false, "not dismissed yet");
  assert.match(run("homeScreen()"), /Skip the photo\?/);
  run("ACTIONS.confirmSkipPhoto()");
  assert.equal(run("sendNoticeSeen()"), true);
  assert.ok(!run("homeScreen()").includes("Take photo"));
});
