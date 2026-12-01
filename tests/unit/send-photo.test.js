/* Unit test: the session photo (storage.js + the consent flow in app.js/views.js).
   The camera itself needs a browser, so these test the gating, the send, and the consent UI, with a fake fetch.
   Nothing really leaves the machine, and no camera is opened. */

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
  assert.ok(!on("moderatorPanel()").includes("Take session photo"), "no longer in Moderator controls");
});

test("the consent notice explains the photo and names the limit before any camera opens", () => {
  const run = setup();
  const html = run("homeScreen()");
  assert.match(html, /take a photo of/);
  assert.match(html, /never of a student/);
  assert.match(html, /not anonymous/);
  assert.equal(run("__fetches.length"), 0, "nothing sent from the notice");
});

test("Take photo opens the camera and dismisses the notice; Skip just dismisses", () => {
  const take = setup();
  take("ACTIONS.photoFromNotice()");
  assert.ok(take("state.photo") !== null, "the photo flow started");
  assert.equal(take("sendNoticeSeen()"), true);
  assert.ok(!take("homeScreen()").includes("Take photo"), "the notice is gone");

  const skip = setup();
  skip("ACTIONS.dismissSendNotice()");
  assert.equal(skip("sendNoticeSeen()"), true);
  assert.ok(!skip("homeScreen()").includes("Take photo"));
});

test("capture does nothing without a live camera frame", () => {
  const run = setup();
  run("state.photo = { step: 'camera' }");
  run("capturePhoto()"); // fake page has no <video> with a frame
  assert.equal(run("state.photo.step"), "camera");
  assert.equal(run("__fetches.length"), 0);
});

test("there is no preview or Send step; the photo sends itself", () => {
  const run = setup();
  assert.equal(run("typeof ACTIONS.photoUpload"), "undefined", "no manual send action");
  run(`state.photo = { step: "sending" }`);
  assert.match(run("photoOverlay()"), /sending the photo/i);
  run(`state.photo = { step: "done", message: "Photo sent." }`);
  const done = run("photoOverlay()");
  assert.match(done, /Photo sent\./);
  assert.ok(!done.includes("Send to team"));
});
