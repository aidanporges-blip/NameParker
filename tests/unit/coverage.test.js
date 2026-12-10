/* Unit test: the coverage percentage, coverageOf(), shown on the home and Progress screens.
   It rounds down, so the number only reaches 100% when the class really is complete. */

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("../helpers/load-app");

const run = loadApp();
const coverageOf = run("coverageOf");
const isComplete = run("isComplete");

// A made-up class: `sure` students are Confident ("confident"), the rest are Shaky.
function makeClass(sure, total) {
  return {
    roster: Array.from({ length: total }, (_, i) => ({ id: `s${i}`, status: i < sure ? "confident" : "learning" })),
  };
}

test("199 of 200 shows 99%, not 100%", () => {
  assert.equal(coverageOf(makeClass(199, 200)), 99);
});

test("every student Confident shows 100%", () => {
  assert.equal(coverageOf(makeClass(6, 6)), 100);
  assert.equal(coverageOf(makeClass(200, 200)), 100);
});

test("100% appears only when the class is complete", () => {
  for (let total = 1; total <= 300; total++) {
    for (const sure of [total - 1, total]) {
      const section = makeClass(sure, total);
      assert.equal(coverageOf(section) === 100, isComplete(section), `${sure} of ${total}`);
    }
  }
});

test("an empty class shows 0%", () => {
  assert.equal(coverageOf(makeClass(0, 0)), 0);
});

test("answering never writes to the browser console", () => {
  const logs = [];
  const app = loadApp();
  app("console.log = (...args) => globalThis.__logs.push(args)");
  app("globalThis.__logs = []");
  app(`resetAll(); state.activeKey = "D"; go("class"); ACTIONS.launch();
       for (let i = 0; i < 10 && !state.practice.ended; i++) {
         const right = state.practice.question.options.findIndex((o) => o.isCorrect);
         answer(i % 2 ? right : (right + 1) % state.practice.question.options.length);
         nextQuestion();
       }`);
  logs.push(...app("globalThis.__logs"));
  assert.deepEqual(logs, []);
});
