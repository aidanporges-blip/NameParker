/* Integration test: play real rounds in the app (no browser), export the session log the way
   Moderator controls does, and check the OEC report reads it correctly. */

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("../helpers/load-app");
const { parseCsv, computeOecs } = require("../../tools/oec-report");

test("a miss, a later right answer, Class complete and a cold call all show up in the report", () => {
  const run = loadApp();
  run(`
    clearEvents(); resetAll();
    // Research Seminar with every student Sure except two, so the class completes during the round.
    const roster = state.sections.D.roster;
    roster.forEach((s, i) => { s.status = i < 2 ? "learning" : "confident"; });
    ACTIONS.pickSection("D"); go("sectionMenu"); ACTIONS.launch();
    const p = () => state.practice;
    const right = () => p().question.options.findIndex((o) => o.isCorrect);
    // Miss the first face on purpose, then answer everything right until the class is complete.
    answer((right() + 1) % p().question.options.length);
    for (let i = 0; i < 20 && !p().justCompleted; i++) { nextQuestion(); answer(right()); }
    ACTIONS.endPractice();
    ACTIONS.pickSection("E"); go("coldCall"); state.coldCall.count = 3; ACTIONS.coldCallGenerate();
  `);
  const csv = run("exportEvents()");
  const o = computeOecs(parseCsv(csv));

  assert.equal(o.roundsStarted, 1);
  assert.equal(o.missedLaterRight.den, 1, "the missed student came back");
  assert.equal(o.missedLaterRight.num, 1, "and was answered correctly");
  assert.equal(o.completeThenStop.den, 1, "Class complete was logged");
  assert.equal(o.completeThenStop.num, 1, "and practice ended right after");
  assert.equal(o.coldCallDevices.num, 1);
  assert.equal(o.fastAnswers.den, o.fastAnswers.num, "answers in a test run are instant");
  assert.ok(!csv.includes("undefined"));
});
