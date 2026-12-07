/* Unit test: the cold call picking page (floating face circles). The animation needs a browser, so these test
   the flow between the two pages, which circles are on the page, and leaving partway through a round. */

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("../helpers/load-app");

function openColdCall(key = "E") {
  const run = loadApp();
  run(`resetAll(); state.activeKey = "${key}"; go("class"); go("coldCall");`);
  return run;
}

test("the setup page has a Cold call button and no wheel", () => {
  const run = openColdCall();
  const html = run("coldCallScreen()");
  assert.match(html, /data-action="coldCallGenerate">Cold call</);
  assert.doesNotMatch(html, /cc-wheel|Spin/);
});

test("Cold call opens the picking page with the names, and Done goes back with them counted", () => {
  const run = openColdCall();
  run(`ACTIONS.coldCallMode("once"); state.coldCall.count = 3; ACTIONS.coldCallGenerate();`);
  assert.equal(run("state.tab"), "coldCallPick");
  const html = run("coldCallPickScreen()");
  assert.match(html, /3 students called/);
  assert.equal((html.match(/class="cc-num"/g) || []).length, 3);
  assert.match(html, /data-arg="coldCall">Done</);
  run(`go("coldCall")`);
  assert.equal(run("state.tab"), "coldCall");
  assert.equal(run("coldCallPool('E').length"), 9, "the 3 called stay called after Done");
  assert.equal(run("state.coldCall.count"), 3, "the settings are kept");
});

test("every picked student is among the floating circles, placed inside the field", () => {
  const run = openColdCall();
  for (let t = 0; t < 50; t++) {
    const ok = run(`(() => {
      ACTIONS.coldCallStartOver(); go("coldCall");
      ACTIONS.coldCallMode("repeat"); state.coldCall.count = 8; ACTIONS.coldCallGenerate();
      const ids = state.coldCall.bubbles.map((b) => b.student.id);
      const inside = state.coldCall.bubbles.every((b) => b.x >= 5 && b.x <= 95 && b.y >= 5 && b.y <= 95);
      return state.coldCall.list.every((s) => ids.includes(s.id)) && new Set(ids).size === ids.length && inside;
    })()`);
    assert.ok(ok);
  }
});

test("a big class shows at most 20 circles, and still includes everyone picked", () => {
  const run = openColdCall();
  const r = run(`(() => {
    const roster = Array.from({ length: 60 }, (_, i) => ({ id: "big" + i, first: "Test", last: "Student" + i, fullName: "Test Student" + i }));
    const bubbles = coldCallBubbles(roster, roster.slice(0, 5));
    const ids = bubbles.map((b) => b.student.id);
    return [bubbles.length, roster.slice(0, 5).every((s) => ids.includes(s.id))];
  })()`);
  assert.equal(r[0], 20);
  assert.equal(r[1], true);
});

test("once everyone is called, Pick again is greyed out and the page says why", () => {
  const run = openColdCall("D");
  run(`ACTIONS.coldCallMode("once"); state.coldCall.count = 99; ACTIONS.coldCallGenerate();`);
  const html = run("coldCallPickScreen()");
  assert.match(html, /Everyone in this class has been called/);
  assert.match(html, /data-action="coldCallGenerate" disabled>Pick again/);
});

test("leaving partway through a round counts only the names already shown", () => {
  const run = openColdCall();
  const r = run(`(() => {
    ACTIONS.coldCallMode("once"); state.coldCall.count = 5; ACTIONS.coldCallGenerate();
    Object.assign(state.coldCall, { spinning: true, revealed: 2 }); // as if 2 had popped
    go("coldCall");                                                   // Back to cold call
    coldCallRun();                                                    // the next animation step notices
    return [state.coldCall.list.length, coldCallPool("E").length, state.coldCall.spinning];
  })()`);
  assert.deepEqual([...r], [2, 10, false]);
});
