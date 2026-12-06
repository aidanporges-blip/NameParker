/* Unit test: when a name counts as Confident (course audit, B4). It takes two right answers in a row,
   so one lucky guess can't mark a missed name as known or complete the class. */

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("../helpers/load-app");

// Practice Section D with only the first student left to learn; everyone else is Confident.
function practiceOneStudent(run, setup) {
  run(`(() => {
    resetAll();
    state.sections.D.roster.forEach((s, i) => { s.status = i === 0 ? "new" : "confident"; });
    ${setup || ""}
    state.activeKey = "D"; state.mode = "easy"; state.duration = null; state.focusQueue = null;
    go("practice");
    globalThis.__s = state.sections.D.roster[0];
  })()`);
}

// Answer the question for the student on screen, then move on to the next question.
function answerThem(run, right) {
  run(`if (state.practice.question.student !== __s) state.practice.question = { student: __s, options: buildOptions(__s) };`);
  run(`answer(state.practice.question.options.findIndex((o) => o.isCorrect === ${right}))`);
  run(`ACTIONS.next()`);
}

const status = (run) => run(`__s.status`);

test("a new name: right once is Shaky, right twice in a row is Confident", () => {
  const run = loadApp();
  practiceOneStudent(run);
  answerThem(run, true);
  assert.equal(status(run), "learning");
  assert.equal(run(`__s.rightInARow`), 1);
  answerThem(run, true);
  assert.equal(status(run), "confident");
});

test("a missed name needs two right answers in a row, not one", () => {
  const run = loadApp();
  practiceOneStudent(run);
  answerThem(run, false);
  assert.equal(status(run), "learning");
  assert.equal(run(`__s.rightInARow`), 0);
  answerThem(run, true);
  assert.equal(status(run), "learning", "one right after a miss is still Shaky");
  answerThem(run, true);
  assert.equal(status(run), "confident");
});

test("a miss in between starts the count again", () => {
  const run = loadApp();
  practiceOneStudent(run);
  answerThem(run, true);
  answerThem(run, false);
  answerThem(run, true);
  assert.equal(status(run), "learning");
  assert.equal(run(`__s.missedCount`), 1);
});

test("a Confident name missed once drops to Shaky and needs two rights to come back", () => {
  const run = loadApp();
  practiceOneStudent(run, `state.sections.D.roster[0].status = "confident"; state.sections.D.roster[0].rightInARow = 2;`);
  answerThem(run, false);
  assert.equal(status(run), "learning");
  answerThem(run, true);
  assert.equal(status(run), "learning");
  answerThem(run, true);
  assert.equal(status(run), "confident");
});

test("one lucky guess on the last missed name doesn't complete the class", () => {
  const run = loadApp();
  practiceOneStudent(run, `state.sections.D.roster[0].status = "learning"; state.sections.D.roster[0].missedCount = 3;`);
  run(`answer(state.practice.question.options.findIndex((o) => o.isCorrect))`);
  assert.equal(run(`isComplete(state.sections.D)`), false);
  assert.equal(run(`state.practice.justCompleted`), false);
  assert.doesNotMatch(run(`practiceScreen()`), /Class complete!/);
});

test("progress saved before the count existed loads without changing anyone", () => {
  const run = loadApp();
  // Old saved students have no rightInARow: a Shaky name never missed was right once; a missed one wasn't.
  assert.equal(run(`rightInARow({ status: "learning", missedCount: 0 })`), 1);
  assert.equal(run(`rightInARow({ status: "learning", missedCount: 4 })`), 0);
  assert.equal(run(`rightInARow({ status: "new", missedCount: 0 })`), 0);
  // So an old never-missed Shaky name still becomes Confident on its next right answer, as before.
  practiceOneStudent(run, `state.sections.D.roster[0].status = "learning"; delete state.sections.D.roster[0].rightInARow;`);
  answerThem(run, true);
  assert.equal(status(run), "confident");
});

test("the roster shows a missed name that is halfway back", () => {
  const run = loadApp();
  practiceOneStudent(run, `state.sections.D.roster[0].status = "learning"; state.sections.D.roster[0].missedCount = 5;`);
  assert.match(run(`progressWord(__s)`), />Missed 5&times;</);
  answerThem(run, true);
  assert.match(run(`progressWord(__s)`), />Missed 5&times; &middot; 1 right</);
});
