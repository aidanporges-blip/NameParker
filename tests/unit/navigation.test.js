/* Unit test: navigation goes class first. There is no tab bar and no separate progress page: Today lists
   the classes, and a class page holds its progress, practice, cold call and the roster grouped by progress. */

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("../helpers/load-app");

test("no screen has a tab bar, and there is no separate progress page", () => {
  const run = loadApp();
  run(`state.activeKey = "E"`);
  for (const tab of ["home", "class", "sectionMenu", "coldCall", "addClass"]) {
    run(`go("${tab}")`);
    assert.ok(!/class="tabbar"/.test(run(`SCREENS[state.tab]()`)), `${tab} has no tab bar`);
  }
  assert.equal(run(`typeof tabBar`), "undefined");
  assert.equal(run(`typeof progressScreen`), "undefined");
  assert.equal(run(`"progress" in SCREENS`), false);
});

test("the class page leads back to all classes and shows its progress", () => {
  const run = loadApp();
  run(`resetAll(); ACTIONS.pickSection("D")`);
  const html = run(`classScreen()`);
  assert.match(html, /data-action="go" data-arg="home"[^>]*>[\s\S]*?All classes/);
  assert.match(html, /0 of 6 names confident/);
  assert.match(html, /Week \d+ of 15/);
  assert.match(html, /data-arg="sectionMenu"/);
  assert.match(html, /data-arg="coldCall"/);
});

test("pages under a class go back to that class", () => {
  const run = loadApp();
  run(`resetAll(); ACTIONS.pickSection("D")`);
  for (const screen of ["sectionMenuScreen", "coldCallScreen"]) {
    assert.match(run(`${screen}()`), /class="back" data-action="go" data-arg="class"/, screen);
  }
});

test("the roster is grouped: often missed (worst first, with counts), shaky, not practiced, confident", () => {
  const run = loadApp();
  run(`resetAll(); ACTIONS.pickSection("D");
    const r = state.sections.D.roster;
    r[0].status = "learning"; r[0].missedCount = 2;
    r[1].status = "learning"; r[1].missedCount = 5;
    r[2].status = "learning"; r[2].missedCount = 0;
    r[3].status = "confident"; r[3].missedCount = 3;
    r[4].status = "new"; r[5].status = "new";`);
  const g = JSON.parse(run(`JSON.stringify((() => { const g = rosterGroups(activeSection());
    return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.map((s) => s.id)])); })())`));
  const ids = JSON.parse(run(`JSON.stringify(state.sections.D.roster.map((s) => s.id))`));
  assert.deepEqual(g.missed, [ids[1], ids[0]], "most missed first");
  assert.deepEqual(g.shaky, [ids[2]]);
  assert.deepEqual(g.fresh, [ids[4], ids[5]]);
  assert.deepEqual(g.confident, [ids[3]], "a confident name is not listed as missed");

  // One list, no group headings, in that order, each row saying where the student stands.
  const html = run(`classScreen()`);
  assert.ok(!/>(Often missed|Not practiced yet|Shaky|Confident)<\/h2>/.test(html), "no group headings");
  const rowIds = [...html.matchAll(/data-action="openStudent" data-arg="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(rowIds, [ids[1], ids[0], ids[2], ids[4], ids[5], ids[3]]);
  const words = [...html.matchAll(/class="row-sub status-word sw-\w+">([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(words, ["Missed 5&times;", "Missed 2&times;", "Shaky &middot; 1 right", "Not practiced", "Not practiced", "Confident"]);
  assert.match(html, new RegExp(`data-action="practiceMissed" data-arg="${ids[1]},${ids[0]}"[^>]*>Practice the 2 missed names`));
});

test("with nobody missed there is no practice-missed button, and the label reads Confident, not Sure", () => {
  const run = loadApp();
  run(`resetAll(); ACTIONS.pickSection("D"); state.sections.D.roster.forEach((s) => { s.status = "confident"; });`);
  const html = run(`classScreen()`);
  assert.ok(!/practiceMissed/.test(html));
  assert.match(html, />Confident</);
  assert.ok(!/>Sure</.test(html));
});

test("tapping a name opens its card on the same page; closing it leaves the page as it was", () => {
  const run = loadApp();
  run(`resetAll(); ACTIONS.pickSection("E"); globalThis.__s = state.sections.E.roster.find((s) => s.missedCount > 0 && s.pronunciation);`);
  assert.equal(run(`studentCard()`), "", "no card until a name is tapped");
  run(`ACTIONS.openStudent(__s.id)`);
  assert.equal(run(`state.tab`), "class", "still the class page, not a new screen");
  const card = run(`studentCard()`);
  assert.match(card, /role="dialog" aria-modal="true"/);
  assert.ok(card.includes(run(`esc(__s.fullName)`)), "the name");
  assert.ok(card.includes(run(`esc(__s.pronunciation)`)), "the phonetic spelling");
  assert.match(card, /class="initials"/, "the face (initials for the fake classes)");
  assert.match(card, new RegExp(`data-action="speak" data-arg="${run(`esc(__s.fullName)`)}"[^>]*>[\\s\\S]*Hear it out loud`));
  assert.match(card, /Missed \d+&times;/);
  assert.match(card, /data-action="closeStudent"/);
  run(`ACTIONS.closeStudent()`);
  assert.equal(run(`studentCard()`), "");
  assert.equal(run(`state.tab`), "class");
});

test("the card shows a headshot when the student has one, and is never saved", () => {
  const run = loadApp();
  run(`window.LOCAL_CLASS = { key: "N", label: "Section N: Test", students: [{ first: "Testa", last: "Person", photo: "local/team/testa.png", pronunciation: "TES-tuh" }] };
    addLocalClass(state.sections); ACTIONS.pickSection("N"); ACTIONS.openStudent("team-1");`);
  assert.match(run(`studentCard()`), /<img class="initials photo" src="local\/team\/testa\.png" alt="Testa Person"/);
  run(`go("home"); ACTIONS.pickSection("N")`);
  assert.equal(run(`studentCard()`), "", "leaving the class closes the card");
});

test("a class nobody has practiced yet is Not started, never Behind pace", () => {
  const run = loadApp();
  run(`resetAll(); state.week = 10;`);
  const row = run(`homeScreen()`).match(/data-arg="D"[\s\S]*?<\/button>/)[0];
  assert.doesNotMatch(row, /Behind pace/);
  run(`ACTIONS.pickSection("D")`);
  assert.doesNotMatch(run(`classScreen()`), /Behind pace/);
  assert.match(run(`classScreen()`), /Week 10 of 15 &middot; Not started/);
  assert.equal(run(`isBehindPace(state.sections.D)`), false);
});

test("one missed answer starts the class, and then the pace check applies", () => {
  const run = loadApp();
  run(`resetAll(); state.week = 10; state.sections.D.roster[0].missedCount = 1; state.sections.D.roster[0].status = "learning";`);
  assert.equal(run(`isStarted(state.sections.D)`), true);
  assert.match(run(`homeScreen()`).match(/data-arg="D"[\s\S]*?<\/button>/)[0], /Behind pace/);
});

test("a class behind pace says so on Today and on its class page", () => {
  const run = loadApp();
  run(`resetAll(); state.week = 10; state.sections.D.roster[0].status = "learning";`);
  const row = run(`homeScreen()`).match(/data-arg="D"[\s\S]*?<\/button>/)[0];
  assert.match(row, /Behind pace/);
  run(`ACTIONS.pickSection("D")`);
  assert.match(run(`classScreen()`), /Behind pace/);
  // Half the class confident in week 5 (of 15) is ahead of pace.
  run(`state.week = 5; state.sections.D.roster.slice(0, 3).forEach((s) => { s.status = "confident"; });`);
  assert.ok(!/Behind pace/.test(run(`homeScreen()`).match(/data-arg="D"[\s\S]*?<\/button>/)[0]));
  assert.match(run(`classScreen()`), /Ahead of pace/);
});
