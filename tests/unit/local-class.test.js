/* Unit test: the teammates' demo class, which only exists on a team laptop (local/, git-ignored).
   These tests use made-up names: the real ones must never be committed. */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { loadApp } = require("../helpers/load-app");

const ROOT = path.join(__dirname, "..", "..");
const FAKE_CLASS = `{
  key: "N",
  label: "Section N: Test Demo Class",
  students: [
    { first: "Testa", last: "Person", photo: "local/team/testa.png", pronunciation: "TES-tuh PER-sun", mistake: "TEST-uh PER-son" },
    { first: "Fakey", last: "McFake", photo: "local/team/fakey.webp" },
  ],
}`;

test("without the local file, the app has only the usual fake classes and no photos", () => {
  const run = loadApp();
  assert.deepEqual(JSON.parse(run("JSON.stringify(Object.keys(initialSections()))")), ["E", "D"]);
  assert.equal(run("Object.values(initialSections()).flatMap((s) => s.roster).some((s) => s.photo)"), false);
});

test("with the local file, the demo class is added with photos, and its IDs carry no names", () => {
  const run = loadApp();
  run(`window.LOCAL_CLASS = ${FAKE_CLASS}`);
  const s = JSON.parse(run("JSON.stringify(initialSections())"));
  assert.ok(s.N, "the demo class is there");
  assert.equal(run("sectionDescription(initialSections().N.label)"), "Test Demo Class");
  assert.deepEqual(s.N.roster.map((x) => x.id), ["team-1", "team-2"]);
  assert.deepEqual(s.N.roster.map((x) => x.photo), ["local/team/testa.png", "local/team/fakey.webp"]);
  assert.equal(s.N.roster[0].pronunciation, "TES-tuh PER-sun");
  assert.ok(s.E && s.D, "the usual classes are still there");
});

test("a browser with older saved progress gets the demo class added, without overwriting it later", () => {
  const run = loadApp();
  run(`window.LOCAL_CLASS = ${FAKE_CLASS}`);
  run(`globalThis.__saved = { E: { label: "x", roster: [] } }; addLocalClass(__saved)`);
  assert.equal(run("__saved.N.roster.length"), 2);
  run(`__saved.N.roster[0].status = "confident"; addLocalClass(__saved)`);
  assert.equal(run("__saved.N.roster[0].status"), "confident", "progress in the class is kept");
});

test("faces show the photo when a student has one, initials otherwise", () => {
  const run = loadApp();
  assert.match(run(`avatar({ first: "Testa", last: "Person", fullName: "Testa Person", photo: "local/team/testa.png" })`), /<img[^>]+src="local\/team\/testa\.png"/);
  assert.match(run(`avatar({ first: "Noah", last: "Patel", fullName: "Noah Patel" })`), /class="initials"[^>]*>NP</);
});

test("the practice card shows the photo without giving away the name", () => {
  const run = loadApp();
  run(`window.LOCAL_CLASS = ${FAKE_CLASS}; addLocalClass(state.sections); state.activeKey = "N"; go("sectionMenu"); ACTIONS.launch();`);
  const img = run("practiceScreen()").match(/<img class="q-initials q-photo"[^>]*>/);
  assert.ok(img, "the face is a photo");
  assert.ok(!/Testa|Fakey|Person|McFake/.test(img[0]), "the photo's tag doesn't name the student");
});

test("the local file loads only on localhost, and the local folder is never committed", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.match(html, /location\.hostname\)\) \{\s*document\.write\('<script src="local\/team-class\.js">/);
  assert.match(html, /\^\(localhost\|127\\\.0\\\.0\\\.1\|\\\[::1\\\]\)\$/);
  const ignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
  assert.match(ignore, /^local\/$/m);
});
