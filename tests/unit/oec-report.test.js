/* Unit test: the OEC report (tools/oec-report.js) on a small fake log with hand-worked answers.
   tests/fixtures/session-log-example.csv has two devices:
   - dev-a: a 1-minute round that runs to the timer (s1 missed, then right later, but slowly at 12 s),
            an untimed round that reaches Class complete and ends 20 s later, and one cold call list.
   - dev-b: a 5-minute round ended early (s7 missed twice, then right) with one error,
            and a 1-minute round with no end recorded (s8 missed, never asked again).
   Plus one setup_check row that must be ignored. */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { parseCsv, computeOecs, formatReport } = require("../../tools/oec-report");

const rows = parseCsv(fs.readFileSync(path.join(__dirname, "..", "fixtures", "session-log-example.csv"), "utf8"));
const o = computeOecs(rows);
const plain = (x) => ({ num: x.num, den: x.den, pct: x.pct });

test("reads every row, including a quoted message with a comma", () => {
  assert.equal(rows.length, 23);
  const error = rows.find((r) => r.event === "error");
  assert.equal(error.message, "Cannot read properties of undefined (reading 'roster'), in a test");
  assert.equal(error.where, "app.js:120");
});

test("counts devices and rounds, and ignores setup rows", () => {
  assert.equal(o.devices, 2);
  assert.equal(o.roundsStarted, 4);
  assert.deepEqual({ ...o.roundsBySection }, { D: 2, E: 2 });
  assert.equal(o.endedEarly, 2);
  assert.equal(o.noEnd, 1);
  assert.equal(o.errors, 1);
});

test("timed rounds that ran to the end of their time: 1 of 3", () => {
  assert.deepEqual(plain(o.timedOnTime), { num: 1, den: 3, pct: 33 });
});

test("previously missed names later answered correctly: 2 of 3", () => {
  // s1 wrong → right; s7 wrong → wrong; s7 wrong → right; s8 wrong → never asked again (not counted).
  assert.deepEqual(plain(o.missedLaterRight), { num: 2, den: 3, pct: 67 });
});

test("faces answered within 10 seconds: 7 of 8", () => {
  assert.deepEqual(plain(o.fastAnswers), { num: 7, den: 8, pct: 88 });
});

test("time to first face: median 1.6 s, 3 of 4 within 10 seconds", () => {
  assert.equal(o.firstFaceMedianMs, 1600);
  assert.deepEqual(plain(o.firstFaceWithin10s), { num: 3, den: 4, pct: 75 });
});

test("class complete, then practice ended within 30 seconds: 1 of 1", () => {
  assert.deepEqual(plain(o.completeThenStop), { num: 1, den: 1, pct: 100 });
});

test("devices that generated a cold-call list: 1 of 2", () => {
  assert.deepEqual(plain(o.coldCallDevices), { num: 1, den: 2, pct: 50 });
});

test("the printed table shows each OEC, and says what only a moderator can see", () => {
  const out = formatReport(o);
  assert.match(out, /Timed rounds that ran to the end of their time\s+1 of 3\s+33%/);
  assert.match(out, /Time to first face \(median\)\s+1\.6 s/);
  assert.match(out, /2 devices, 4 rounds started \(by section: D: 2, E: 2\)/);
  assert.match(out, /Seen only by a moderator/);
});

test("an empty log says 'no data' instead of dividing by zero", () => {
  const out = formatReport(computeOecs(parseCsv("timestamp,event\n")));
  assert.match(out, /Timed rounds that ran to the end of their time\s+no data/);
  assert.ok(!out.includes("NaN"));
});
