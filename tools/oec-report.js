#!/usr/bin/env node
/* OEC report: turns a Guess hoo? session log CSV into the OEC numbers from the design notes (A3, D1).

   Reads either file:
   - the CSV from Export log in Moderator controls (one device), or
   - a CSV downloaded from the team's "Guess hoo? session log" Sheet (File → Download → CSV), which adds
     device and session columns, so each tester is counted separately.

   Usage:  npm run oec -- path/to/log.csv
   Plain Node, no packages. The functions are exported so tests can check the math. */

const fs = require("fs");

const IGNORED_EVENTS = new Set(["setup_check"]); // test rows from setting up the Sheet
const FAST_ANSWER_MS = 10000; // "faces answered within 10 seconds"
const STOP_AFTER_COMPLETE_MS = 30000; // "ended practice within 30 seconds of Class complete"

// CSV text → array of row objects keyed by the header. Handles quoted cells with commas, quotes and newlines.
function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c !== "")) rows.push(row);
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.trim().replace(/^﻿/, ""));
  return rows.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] === undefined ? "" : r[i]])));
}

const ratio = (num, den) => ({ num, den, pct: den > 0 ? Math.round((num / den) * 100) : null });
const median = (xs) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Rows → the OEC numbers.
function computeOecs(allRows) {
  const rows = allRows
    .filter((r) => r.event && !IGNORED_EVENTS.has(r.event))
    .map((r) => ({ ...r, device: r.device || "this device", t: Date.parse(r.timestamp) }))
    .sort((a, b) => a.t - b.t);
  const roundKey = (r) => `${r.device}|${r.round}`;
  const byEvent = (name) => rows.filter((r) => r.event === name);

  // Rounds: timed rounds that ran to the end of their time, and how the others ended.
  const starts = byEvent("round_start");
  const ends = new Map(byEvent("round_end").map((r) => [roundKey(r), r]));
  const timed = starts.filter((r) => /^\d+(\.\d+)? min$/.test(r.duration));
  const timedOnTime = timed.filter((r) => (ends.get(roundKey(r)) || {}).reason === "timer").length;
  const endedEarly = starts.filter((r) => (ends.get(roundKey(r)) || {}).reason === "ended early").length;
  const noEnd = starts.filter((r) => !ends.has(roundKey(r))).length;

  // Missed names: after a wrong answer, was the student's next answer right?
  const answers = byEvent("answer");
  let resurfaced = 0, laterRight = 0;
  answers.forEach((a, i) => {
    if (a.result !== "wrong") return;
    const next = answers.slice(i + 1).find((b) => b.device === a.device && b.section === a.section && b.student_id === a.student_id);
    if (!next) return;
    resurfaced++;
    if (next.result === "right") laterRight++;
  });

  // Faces answered within 10 seconds.
  const timedAnswers = answers.filter((a) => a.ms !== "" && !isNaN(Number(a.ms)));
  const fast = timedAnswers.filter((a) => Number(a.ms) <= FAST_ANSWER_MS).length;

  // Time from tapping the class to the first face.
  const firstFace = byEvent("first_face").map((r) => Number(r.ms)).filter((n) => !isNaN(n));

  // Class complete, then practice ended within 30 seconds.
  const completes = byEvent("class_complete");
  const stopped = completes.filter((c) => {
    const end = ends.get(roundKey(c));
    return end && end.t - c.t >= 0 && end.t - c.t <= STOP_AFTER_COMPLETE_MS;
  }).length;

  // Cold call: devices that generated a list, out of devices that used the app.
  const active = new Set(rows.filter((r) => r.event === "round_start" || r.event === "cold_call").map((r) => r.device));
  const coldCallers = new Set(byEvent("cold_call").map((r) => r.device));

  const bySection = {};
  starts.forEach((r) => { bySection[r.section] = (bySection[r.section] || 0) + 1; });

  return {
    devices: active.size,
    roundsStarted: starts.length,
    timedOnTime: ratio(timedOnTime, timed.length),
    endedEarly,
    noEnd,
    missedLaterRight: ratio(laterRight, resurfaced),
    fastAnswers: ratio(fast, timedAnswers.length),
    firstFaceMedianMs: median(firstFace),
    firstFaceWithin10s: ratio(firstFace.filter((n) => n <= FAST_ANSWER_MS).length, firstFace.length),
    completeThenStop: ratio(stopped, completes.length),
    coldCallDevices: ratio(coldCallers.size, active.size),
    roundsBySection: bySection,
    errors: byEvent("error").length,
  };
}

// The numbers → a plain-text table.
function formatReport(o) {
  const r = (x) => (x.den === 0 ? ["no data", ""] : [`${x.num} of ${x.den}`, `${x.pct}%`]);
  const lines = [
    ["Timed rounds that ran to the end of their time", ...r(o.timedOnTime)],
    ["Previously missed names later answered correctly", ...r(o.missedLaterRight)],
    ["Faces answered within 10 seconds", ...r(o.fastAnswers)],
    ["First face within 10 seconds of tapping the class", ...r(o.firstFaceWithin10s)],
    ["Time to first face (median)", o.firstFaceMedianMs === null ? "no data" : `${(o.firstFaceMedianMs / 1000).toFixed(1)} s`, ""],
    ["Class complete, then practice ended within 30 s", ...r(o.completeThenStop)],
    ["Devices that generated a cold-call list", ...r(o.coldCallDevices)],
  ];
  const w0 = Math.max(...lines.map((l) => l[0].length)), w1 = Math.max(...lines.map((l) => l[1].length));
  const sections = Object.entries(o.roundsBySection).map(([k, n]) => `${k}: ${n}`).join(", ") || "none";
  return [
    `${o.devices} device${o.devices === 1 ? "" : "s"}, ${o.roundsStarted} round${o.roundsStarted === 1 ? "" : "s"} started (by section: ${sections}); ${o.endedEarly} ended early, ${o.noEnd} with no end recorded; ${o.errors} error${o.errors === 1 ? "" : "s"}`,
    "",
    ...lines.map(([a, b, c]) => `${a.padEnd(w0)}  ${b.padEnd(w1)}  ${c}`.trimEnd()),
    "",
    "Seen only by a moderator, not in the log: whether the professor started the section they meant to,",
    "and whether they can name the still-shaky students after the readback.",
  ].join("\n");
}

if (require.main === module) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: npm run oec -- path/to/session-log.csv");
    process.exit(1);
  }
  console.log(formatReport(computeOecs(parseCsv(fs.readFileSync(file, "utf8")))));
}

module.exports = { parseCsv, computeOecs, formatReport };
