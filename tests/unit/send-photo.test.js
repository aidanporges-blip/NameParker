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

test("automated test browsers never send a photo and see no photo button", () => {
  const run = setup({ webdriver: true });
  run(`sendSessionPhoto("${IMG}")`);
  assert.equal(run("__fetches.length"), 0);
  run("state.modOpen = true");
  assert.ok(!run("moderatorPanel()").includes("Take session photo"));
});

test("Moderator controls shows the photo button only when the feature is set up", () => {
  const off = setup({ url: "" });
  off("state.modOpen = true");
  assert.ok(!off("moderatorPanel()").includes("Take session photo"));
  const on = setup();
  on("state.modOpen = true");
  assert.match(on("moderatorPanel()"), /Take session photo/);
});

test("the consent step explains the photo and names the limit before any camera opens", () => {
  const run = setup();
  run("ACTIONS.photoOpen()");
  assert.equal(run("state.photo.step"), "consent");
  const html = run("moderatorPanel()");
  assert.match(html, /person testing the app/);
  assert.match(html, /Never take a photo of a student/);
  assert.match(html, /It is not anonymous/);
  assert.equal(run("__fetches.length"), 0, "nothing sent at the consent step");
});

test("cancelling the consent step clears the photo flow", () => {
  const run = setup();
  run("ACTIONS.photoOpen()");
  run("ACTIONS.photoClose()");
  assert.equal(run("state.photo"), null);
});

test("capture does nothing without a live camera frame", () => {
  const run = setup();
  run("state.photo = { step: 'camera' }");
  run("ACTIONS.photoCapture()"); // fake page has no <video> with a frame
  assert.equal(run("state.photo.step"), "camera");
  assert.equal(run("__fetches.length"), 0);
});

test("a taken photo shows a preview with Send and Retake", () => {
  const run = setup();
  run(`state.photo = { step: "preview", dataUrl: "${IMG}" }`);
  const html = run("photoOverlay()");
  assert.match(html, /data-action="photoUpload"/);
  assert.match(html, /data-action="photoRetake"/);
  assert.ok(html.includes(IMG));
});
