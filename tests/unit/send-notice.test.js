/* Unit test: the one-time "Before you start" notice on Today. It tells testers that this version sends
   anonymous usage and how to turn it off. The participant photo was removed, so the notice only covers
   data sharing, and no camera or photo code is left in the app. */

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("../helpers/load-app");

function setup({ url = "https://example.test/exec", webdriver = false } = {}) {
  const run = loadApp();
  run(`
    globalThis.navigator = { webdriver: ${webdriver}, sendBeacon: () => true };
    globalThis.fetch = () => Promise.resolve();
    LOG_SEND_URL = ${JSON.stringify(url)};
    go("home");
  `);
  return run;
}

test("the notice explains the anonymous data sharing and has a single OK button", () => {
  const run = setup();
  const html = run("homeScreen()");
  assert.match(html, /Before you start/);
  assert.match(html, /sends anonymous usage/);
  assert.match(html, /never student names/);
  assert.match(html, /turn that off in Moderator controls/);
  assert.match(html, /data-action="dismissSendNotice">OK</);
});

test("the notice says nothing about a photo or camera, and has no Yes / No", () => {
  const html = setup()("homeScreen()");
  assert.doesNotMatch(html.toLowerCase(), /photo|camera/);
  assert.doesNotMatch(html, />Yes<|>No</);
});

test("OK dismisses the notice for good", () => {
  const run = setup();
  run("ACTIONS.dismissSendNotice()");
  assert.equal(run("sendNoticeSeen()"), true);
  assert.ok(!run("homeScreen()").includes("Before you start"));
});

test("no notice when sending isn't set up, or in automated test browsers", () => {
  assert.ok(!setup({ url: "" })("homeScreen()").includes("Before you start"));
  assert.ok(!setup({ webdriver: true })("homeScreen()").includes("Before you start"));
});

test("the photo feature is gone from the app", () => {
  const run = setup();
  for (const name of ["PHOTO_SEND_URL", "canSendPhoto", "sendSessionPhoto", "takeSessionPhoto", "runAwayNo"]) {
    assert.equal(run(`typeof ${name}`), "undefined", `${name} should be removed`);
  }
  assert.equal(run("typeof ACTIONS.photoFromNotice"), "undefined");
  assert.equal(run("typeof ACTIONS.declinePhotoWithGag"), "undefined");
});
