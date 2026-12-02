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
    globalThis.fetch = (u, opts) => {
      globalThis.__fetches.push({ url: u, body: JSON.parse(opts.body), opts });
      return Promise.resolve();
    };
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

test("automated test browsers never send a photo, and the Today notice isn't shown", () => {
  const run = setup({ webdriver: true });
  run(`sendSessionPhoto("${IMG}")`);
  assert.equal(run("__fetches.length"), 0);
  run(`go("home")`);
  assert.ok(!run("homeScreen()").includes("Before you start"));
});

test("the consent notice asks Yes/No and explains the photo and its limit", () => {
  const run = setup();
  const html = run("homeScreen()");
  assert.match(html, /Before you start/);
  assert.match(html, />Yes</);
  assert.match(html, />No</);
  assert.match(html, /take a photo of/);
  assert.match(html, /never of a student/);
  assert.match(html, /not anonymous/);
  assert.ok(!run("moderatorPanel()").toLowerCase().includes("photo"), "no photo controls in Moderator controls");
});

test("No keeps the notice open until the third click and sends nothing", () => {
  const run = setup();

  assert.match(
    run("homeScreen()"),
    /<button\b[^>]*data-action="declinePhotoWithGag"[^>]*>No<\/button>/
  );

  run(`
    window.matchMedia = () => ({ matches: true });
    globalThis.__noButton = { dataset: {} };
  `);

  for (let click = 1; click <= 3; click++) {
    run("ACTIONS.declinePhotoWithGag(undefined, globalThis.__noButton)");

    assert.equal(
      run("sendNoticeSeen()"),
      click === 3,
      `seen state after click ${click}`
    );
    assert.equal(
      run('homeScreen().includes("Before you start")'),
      click < 3,
      `notice visibility after click ${click}`
    );
    assert.equal(run("__fetches.length"), 0, `no photo sent on click ${click}`);
  }
});

test("Yes dismisses the notice and takes the photo with no dialog of our own", () => {
  const run = setup();
  run("ACTIONS.photoFromNotice()"); // With no camera in Node, this dismisses the notice and returns quietly.
  assert.equal(run("sendNoticeSeen()"), true);
  assert.ok(!run("homeScreen()").includes("Before you start"), "the notice is gone");
  assert.equal(run("typeof photoOverlay"), "undefined", "no overlay in the app");
  assert.equal(run("typeof takeSessionPhoto"), "function");
});
