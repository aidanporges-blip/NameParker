/* Unit test: error reporting. When something breaks, the app saves it in the session log,
   so it shows up in Export log. Fires fake browser "error" events at the real app, no browser needed. */

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("../helpers/load-app");

// A fake browser error event, like the one a phone fires when the app's code throws.
function fakeError(message, line = 42) {
  return `fireWindowEvent("error", { message: ${JSON.stringify(message)}, filename: "https://example.test/NameParker/app.js", lineno: ${line} })`;
}

const errorsIn = (run) => run(`loadEvents().filter((e) => e.event === "error")`);

test("an error becomes a row in the exported CSV, with its message and where it happened", () => {
  const run = loadApp();
  run(fakeError("Cannot read properties of undefined (reading 'roster')", 120));
  const csv = run("exportEvents()");
  const [header, row] = csv.trim().split("\n");
  const cols = header.split(",");
  const cells = row.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/); // split on commas outside quotes
  assert.equal(cells[cols.indexOf("event")], "error");
  assert.equal(cells[cols.indexOf("message")], "Cannot read properties of undefined (reading 'roster')");
  assert.equal(cells[cols.indexOf("where")], "app.js:120");
  assert.equal(cells[cols.indexOf("section")], "E");
});

test("errors from promises are logged too", () => {
  const run = loadApp();
  run(`fireWindowEvent("unhandledrejection", { reason: new Error("speech failed") })`);
  const errors = errorsIn(run);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].message, "speech failed");
  assert.equal(errors[0].where, "promise");
});

test("the same error repeated on every tap is logged once", () => {
  const run = loadApp();
  for (let i = 0; i < 50; i++) run(fakeError("render failed"));
  assert.equal(errorsIn(run).length, 1);
});

test("at most 20 different errors are logged per page load", () => {
  const run = loadApp();
  for (let i = 0; i < 30; i++) run(fakeError(`error number ${i}`));
  assert.equal(errorsIn(run).length, 20);
});

test("logging an error never changes practice progress", () => {
  const run = loadApp();
  const snapshot = () =>
    run(`JSON.stringify({ sections: state.sections, saved: localStorage.getItem("guess-hoo-progress-v1") })`);
  const before = snapshot();
  for (let i = 0; i < 5; i++) run(fakeError(`error number ${i}`));
  assert.equal(snapshot(), before);
});

test("Moderator controls shows how many errors are in the log", () => {
  const run = loadApp();
  run(fakeError("first"));
  run(fakeError("second"));
  run("state.modOpen = true");
  assert.match(run("moderatorPanel()"),/Export log \(\d+ events, 2 errors\)/);
});
