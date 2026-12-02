/* Guess Hoo? (Name Parker) app logic: the "controller" and "view" in MVC terms.
   Plain JavaScript, no frameworks. Data lives in data.js; saving lives in storage.js. */

const TOTAL_WEEKS = 15;
const DURATIONS = [1, 5, 10]; // timed round lengths, in minutes
const COLD_CALL_MAX = 30; // most names in one cold call list when names can repeat
const SPIN_MS = 1600; // how long the cold call wheel spins for each name

/* ---------------- Error reporting ----------------
   If something breaks on a phone, save it in the session log so it shows up in Export log.
   Set up first, before the state below is built, so errors while the app starts are caught too. */

const MAX_ERRORS_PER_LOAD = 20; // an error on every tap shouldn't fill the log
const loggedErrors = new Set(); // "message @ where" already logged since the page loaded

function logError(message, where) {
  const key = `${message} @ ${where}`;
  if (loggedErrors.has(key) || loggedErrors.size >= MAX_ERRORS_PER_LOAD) return;
  loggedErrors.add(key);
  logEvent("error", { message, where, section: currentSectionKey() });
}

// The class in use, or "" if the error happened before the app state was built.
function currentSectionKey() {
  try {
    return state.activeKey; // throws while `state` (below) doesn't exist yet
  } catch (e) {
    return "";
  }
}

// "https://…/NameParker/app.js", line 12 → "app.js:12"
function errorPlace(file, line) {
  return file ? `${String(file).split("/").pop()}:${line || "?"}` : "";
}

window.addEventListener("error", (e) => {
  logError(e.message || "Unknown error", errorPlace(e.filename, e.lineno));
});

// Errors in code that runs later (promises), which the "error" event doesn't see.
window.addEventListener("unhandledrejection", (e) => {
  const reason = e.reason;
  logError(reason && reason.message ? reason.message : String(reason), "promise");
});

/* ---------------- State ---------------- */

const state = {
  sections: seedProgress(initialSections()),
  activeKey: "E",
  tab: "home", // home | class | sectionMenu | practice | progress | addClass | coldCall
  mode: "easy", // easy | hard
  duration: null, // null (untimed) or minutes
  namesFilter: "all", // all | missed
  week: 5,
  modOpen: false,
  focusQueue: null, // list of student ids to practice, or null for all
  practice: null, // the current practice session (see startPractice)
  showAllNeeds: false, // Progress screen: show every name that needs practice, not just the top three
  classUi: { syncing: false, uploaded: false },
  fit: { minutes: "", note: "", ok: true }, // Story 2: "I have N minutes" on the practice setup screen (not saved)
  addClass: { picked: CANVAS_COURSES[0].id, query: "" },
  coldCall: freshColdCall(5), // Random cold call page (not saved)
  coldCalled: {}, // per class: ids already cold called with no replacement, e.g. { E: [...] } (not saved)
};

// Pick up where the professor left off, if this browser has saved progress.
const savedProgress = loadProgress();
if (savedProgress) {
  Object.assign(state, savedProgress);
  if (!state.sections[state.activeKey]) state.activeKey = Object.keys(state.sections)[0];
}

let timerId = null;
let classTappedAt = null; // when the class was tapped on the home screen, for the first_face event

/* ---------------- Helpers ---------------- */

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function initials(first, last) {
  return `${first[0]}${last[0]}`.toUpperCase();
}

function syllableChunks(word) {
  return word.match(/[^aeiouAEIOU]*[aeiouAEIOU]+[^aeiouAEIOU]*/g) || [word];
}

function correctPhonetic(student) {
  if (student.pronunciation) return student.pronunciation.toUpperCase();
  return [student.first, student.last].map((w) => syllableChunks(w).join("-").toUpperCase()).join(" ");
}

function mistakePhonetic(student) {
  if (student.mistakePronunciation) return student.mistakePronunciation.toUpperCase();
  return [student.first, student.last]
    .map((w) => {
      const chunks = syllableChunks(w);
      const reordered = chunks.length > 1 ? [...chunks].reverse() : chunks;
      return reordered.join("-").toUpperCase();
    })
    .join(" ");
}

function coverageOf(section) {
  if (!section || section.roster.length === 0) return 0;
  const confident = section.roster.filter((s) => !needsPractice(s)).length;
  // Round down, so the number never says 100% while someone is still Shaky (199 of 200 shows 99%).
  return Math.floor((confident / section.roster.length) * 100);
}

function sectionDescription(label) {
  const idx = label.indexOf(":");
  return idx >= 0 ? label.slice(idx + 1).trim() : label;
}

function speak(text) {
  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.9;
      window.speechSynthesis.speak(utter);
    }
  } catch (e) {
    // Speech isn't available in this browser; do nothing.
  }
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// A random cold call list from one class. No replacement: shuffle and take the first `count`,
// so every name is different. Replacement: `count` separate picks from the whole class, so names can repeat.
function coldCallList(roster, count, withReplacement) {
  if (roster.length === 0) return [];
  if (!withReplacement) return shuffle(roster).slice(0, Math.min(count, roster.length));
  return Array.from({ length: count }, () => roster[Math.floor(Math.random() * roster.length)]);
}

// Students in this class who haven't been cold called yet (no replacement). Each class keeps its own list.
function coldCallPool(key) {
  const called = state.coldCalled[key] || [];
  return state.sections[key].roster.filter((s) => !called.includes(s.id));
}

// The most names the cold call page allows for the current mode.
function coldCallMax(key) {
  return state.coldCall.replace ? COLD_CALL_MAX : coldCallPool(key).length;
}

// Cold call page settings when it opens. list: the picked students; revealed: how many the wheel has
// landed on so far; slices: the students on the wheel during a spin; angle: the wheel's rotation.
function freshColdCall(count) {
  return { replace: false, count, list: [], revealed: 0, slices: [], spinning: false, angle: 0, hitId: null };
}

// Spin the wheel to the next picked student, show their name, pop their slice out (no replacement), repeat.
function coldCallSpin() {
  const cc = state.coldCall;
  if (state.tab !== "coldCall" && cc.revealed < cc.list.length) {
    // Left the page mid-spin: only the names the wheel actually showed count as called.
    const unshown = cc.list.slice(cc.revealed).map((s) => s.id);
    if (!cc.replace) {
      const key = state.activeKey;
      state.coldCalled[key] = (state.coldCalled[key] || []).filter((id) => !unshown.includes(id));
    }
    cc.list = cc.list.slice(0, cc.revealed);
  }
  if (state.tab !== "coldCall" || cc.revealed >= cc.list.length) {
    cc.revealed = cc.list.length;
    cc.spinning = false;
    render();
    return;
  }
  const target = cc.list[cc.revealed];
  const n = cc.slices.length;
  const center = ((cc.slices.findIndex((s) => s.id === target.id) + 0.5) * 360) / n;
  const jitter = (Math.random() - 0.5) * (360 / n) * 0.6; // land somewhere inside the slice, not dead center
  const want = (((360 - center - jitter) % 360) + 360) % 360;
  const now = ((cc.angle % 360) + 360) % 360;
  const next = cc.angle + 3 * 360 + ((want - now + 360) % 360); // three full turns, then stop on the student
  cc.hitId = null;
  render(); // draw at the old angle, then turn
  const wheel = document.querySelector(".cc-wheel");
  requestAnimationFrame(() => {
    wheel.style.transition = `transform ${SPIN_MS}ms cubic-bezier(.17,.67,.2,1)`;
    wheel.style.transform = `rotate(${next}deg)`;
  });
  cc.angle = next;
  setTimeout(() => {
    cc.hitId = target.id;
    cc.revealed++;
    render();
    setTimeout(() => {
      if (!cc.replace) cc.slices = cc.slices.filter((s) => s.id !== target.id);
      coldCallSpin();
    }, 600);
  }, SPIN_MS);
}

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function activeSection() {
  return state.sections[state.activeKey];
}

// Story 2: the longest timed round that ends before class, and a sentence saying why.
// Returns duration: a number of minutes, null for untimed, or undefined to leave the timer alone.
function fitDuration(text) {
  // Accept "4", "4.5", ".5", "4." and a comma decimal ("0,5"), which some phone keyboards show.
  const raw = String(text).trim().replace(",", ".");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(raw)) {
    return { duration: undefined, ok: false, note: "Type your minutes as a number, like 4." };
  }
  const minutes = Number(raw);
  const fits = DURATIONS.filter((d) => d <= minutes);
  if (fits.length === 0) {
    return {
      duration: null,
      ok: false,
      note: `Even a ${DURATIONS[0]}-minute round would run past the bell. Switched to Untimed, so you can stop anytime.`,
    };
  }
  const pick = fits[fits.length - 1];
  const tooLong = DURATIONS.find((d) => d > minutes);
  return {
    duration: pick,
    ok: true,
    note: `${pick} min fits your ${minutes} min.${tooLong ? ` ${tooLong} min would run past the bell.` : ""}`,
  };
}

function isBehindPace() {
  const cov = coverageOf(activeSection());
  const expected = Math.round((state.week / TOTAL_WEEKS) * 100);
  return cov < expected - 5;
}

/* ---------------- Status and practice rules ---------------- */

const STATUS = {
  confident: { cls: "sure", label: "Sure", icon: "check" },
  learning: { cls: "shaky", label: "Shaky", icon: "tilde" },
  new: { cls: "new", label: "New", icon: "personPlus" },
};

function statusOf(student) {
  return STATUS[student.status] || STATUS.new;
}

// The two practice rules. A student needs practice until they're "confident" (Sure).
// "Was missed" is a different rule: missed at least once, even if they're Sure now.
function needsPractice(student) {
  return student.status !== "confident";
}

function wasMissed(student) {
  return student.missedCount > 0;
}

// Every student is Sure. Checks the students directly rather than trusting a percentage
// (199 of 200 is 99.5%, which some rounding would show as 100%).
function isComplete(section) {
  return !!section && section.roster.length > 0 && section.roster.every((s) => !needsPractice(s));
}

/* ---------------- Practice logic ---------------- */

function practicePool() {
  const roster = activeSection().roster;
  if (state.focusQueue && state.focusQueue.length > 0) {
    const focused = roster.filter((s) => state.focusQueue.includes(s.id));
    if (focused.length > 0) return focused;
  }
  return roster;
}

// The next question: who to ask, then the answers to choose from.
function pickQuestion() {
  const student = chooseStudent();
  return { student, options: buildOptions(student) };
}

// Pick the next student: a missed student who is due again first, otherwise a random
// name that isn't "confident" yet (skipping anyone already waiting to be re-asked).
function chooseStudent() {
  const pool = practicePool();
  const p = state.practice;
  const n = p.asked + 1; // the question number being picked
  const byId = (id) => pool.find((s) => s.id === id);
  p.reask = p.reask.filter((r) => byId(r.id)); // drop anyone no longer in the pool

  let from;
  const due = p.reask.find((r) => r.due <= n);
  if (due) {
    from = [byId(due.id)];
  } else {
    const waiting = p.reask.map((r) => r.id);
    const needing = pool.filter((s) => needsPractice(s) && !waiting.includes(s.id));
    if (needing.length > 0) from = needing;
    else if (p.reask.length > 0) from = [byId(p.reask[0].id)]; // nobody else left: re-ask now
    else from = pool;
  }
  const student = from[Math.floor(Math.random() * from.length)];
  p.reask = p.reask.filter((r) => r.id !== student.id);
  p.asked = n;
  return student;
}

// The answer buttons: Easy Mode shows the name among 3 others from the class,
// Hard Mode shows the right pronunciation and a mistaken one.
function buildOptions(student) {
  const roster = activeSection().roster;
  let options;
  if (state.mode === "easy") {
    const distractors = shuffle(roster.filter((s) => s.id !== student.id)).slice(0, 3);
    options = shuffle([student, ...distractors]).map((s) => ({ id: s.id, text: s.fullName, isCorrect: s.id === student.id }));
  } else {
    options = shuffle([
      { text: correctPhonetic(student), isCorrect: true },
      { text: mistakePhonetic(student), isCorrect: false },
    ]);
  }
  return options;
}

function snapshotStatuses() {
  const snap = {};
  activeSection().roster.forEach((s) => {
    snap[s.id] = s.status;
  });
  return snap;
}

/* ---------------- Session log ---------------- */

// The next round number: one more than the highest round already in the log.
function nextRoundNumber() {
  return loadEvents().reduce((max, e) => Math.max(max, e.round || 0), 0) + 1;
}

// Logs the end of the current round, once. reason: "timer" or "ended early".
function logRoundEnd(reason) {
  const p = state.practice;
  if (!p || p.endLogged) return;
  p.endLogged = true;
  logEvent("round_end", {
    round: p.round,
    section: state.activeKey,
    reason,
    score: `${p.score.correct}/${p.score.total}`,
    seconds_played: Math.round((Date.now() - p.startedAt) / 1000),
  });
}

function downloadLog() {
  const csv = exportEvents();
  if (!csv) {
    state.modMessage = "Nothing logged yet.";
    render();
    return;
  }
  // UTC, like the timestamps inside the file, so the name and the rows match (the Z marks UTC).
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const name = `guess-hoo-log-${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}-${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}Z.csv`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  state.modMessage = `Exported ${name}`;
  render();
}

function startPractice(minutes) {
  stopTimer();
  // Build the session first, so pickQuestion() reads this round's re-ask list, not the last round's.
  state.practice = {
    question: null,
    asked: 0, // questions shown so far this round
    reask: [], // missed students to ask again soon: { id, due } where due is a question number
    picked: null, // index of the option the user tapped
    score: { correct: 0, total: 0 },
    duration: minutes,
    secondsLeft: minutes ? minutes * 60 : null,
    ended: false,
    startStatuses: snapshotStatuses(), // for the recap: who became Sure this round
    round: nextRoundNumber(),
    startedAt: Date.now(),
    shownAt: null, // when the current question appeared, for response time
    endLogged: false,
  };
  const p = state.practice;
  logEvent("round_start", {
    round: p.round,
    section: state.activeKey,
    mode: state.mode,
    duration: minutes ? `${minutes} min` : "untimed",
    names: state.focusQueue && state.focusQueue.length > 0 ? "missed only" : "all",
  });
  p.question = pickQuestion();
  p.shownAt = Date.now();
  if (classTappedAt !== null) {
    logEvent("first_face", { round: p.round, section: state.activeKey, ms: p.shownAt - classTappedAt });
    classTappedAt = null;
  }
  if (minutes) startTimer();
}

function startTimer() {
  stopTimer();
  timerId = setInterval(() => {
    const p = state.practice;
    if (!p || p.ended || p.duration === null) return stopTimer();
    p.secondsLeft -= 1;
    if (p.secondsLeft <= 0) {
      p.secondsLeft = 0;
      p.ended = true;
      stopTimer();
      logRoundEnd("timer");
      render();
    } else {
      updateTimerDisplay();
    }
  }, 1000);
}

function stopTimer() {
  if (timerId) clearInterval(timerId);
  timerId = null;
}

// Update just the timer, so the rest of the screen isn't redrawn every second.
function updateTimerDisplay() {
  const p = state.practice;
  const text = document.getElementById("timer-text");
  const timer = document.getElementById("timer");
  const fill = document.getElementById("track-fill");
  if (text) text.textContent = `${formatTime(p.secondsLeft)} left`;
  if (timer) timer.classList.toggle("low", p.secondsLeft <= 10);
  if (fill) fill.style.width = `${(1 - p.secondsLeft / (p.duration * 60)) * 100}%`;
}

function answer(index) {
  const p = state.practice;
  if (p.picked !== null) return;
  p.picked = index;
  const correct = p.question.options[index].isCorrect;
  p.score.correct += correct ? 1 : 0;
  p.score.total += 1;
  const s = p.question.student;
  const wasComplete = isComplete(activeSection());
  if (correct) {
    s.status = s.status === "new" ? "learning" : "confident";
  } else {
    s.missedCount += 1;
    s.status = "learning";
    // Story 4: ask a missed student again within the next two questions.
    p.reask = p.reask.filter((r) => r.id !== s.id);
    p.reask.push({ id: s.id, due: p.asked + 2 });
  }
  // This answer made every student in the class Sure.
  p.justCompleted = !wasComplete && isComplete(activeSection());
  logEvent("answer", {
    round: p.round,
    section: state.activeKey,
    student_id: s.id,
    student_name: s.fullName,
    result: correct ? "right" : "wrong",
    new_status: s.status,
    ms: Date.now() - p.shownAt,
  });
  // For the OEC "ended practice within 30 seconds of Class complete" (tools/oec-report.js).
  if (p.justCompleted) logEvent("class_complete", { round: p.round, section: state.activeKey });
  saveProgress(state);
  render();
}

function nextQuestion() {
  const p = state.practice;
  p.picked = null;
  p.justCompleted = false;
  p.question = pickQuestion();
  p.shownAt = Date.now();
  render();
}

/* ---------------- Rendering ---------------- */

const SCREENS = {
  home: homeScreen,
  class: classScreen,
  sectionMenu: sectionMenuScreen,
  practice: practiceScreen,
  progress: progressScreen,
  addClass: addClassScreen,
  coldCall: coldCallScreen,
};

let lastRenderedTab = null;

function render() {
  const oldScroll = document.querySelector(".scroll");
  const keepScroll = lastRenderedTab === state.tab && oldScroll ? oldScroll.scrollTop : 0;

  document.getElementById("root").innerHTML = `<div class="phone"><div class="screen">
      <div class="statusbar"><span>9:41</span>${statusBarIcons()}</div>
      <div class="scroll${state.tab !== "practice" ? " with-mod" : ""}">${SCREENS[state.tab]()}</div>
      ${state.tab !== "addClass" && state.tab !== "practice" ? tabBar() : ""}
      <div class="home-ind"></div>
    </div></div>`;
  // Hidden during practice: without the tab bar the floating button would cover the answers.
  document.getElementById("mod-root").innerHTML = state.tab === "practice" ? "" : moderatorPanel();

  document.querySelector(".scroll").scrollTop = keepScroll;
  lastRenderedTab = state.tab;
}

/* ---------------- Navigation and actions ---------------- */

function go(tab) {
  if (state.tab === "practice" && tab !== "practice") stopTimer();
  if (tab === "class") state.classUi = { syncing: false, uploaded: false };
  if (tab === "addClass") state.addClass = { picked: firstOpenCourse(), query: "" };
  if (tab === "sectionMenu" && state.tab !== "sectionMenu") state.fit = { minutes: "", note: "", ok: true };
  if (tab === "practice") startPractice(state.duration);
  if (tab === "coldCall" && state.tab !== "coldCall") {
    state.coldCall = freshColdCall(Math.max(1, Math.min(5, coldCallPool(state.activeKey).length)));
  }
  if (tab !== state.tab) state.showAllNeeds = false;
  state.tab = tab;
  render();
}

function resetAll() {
  stopTimer();
  clearProgress();
  Object.assign(state, {
    sections: seedProgress(initialSections()),
    activeKey: "E",
    mode: "easy",
    duration: null,
    namesFilter: "all",
    week: 5,
    focusQueue: null,
    practice: null,
    coldCalled: {},
  });
  saveProgress(state);
  go("home");
}

const ACTIONS = {
  go: (arg) => go(arg),
  pickSection: (key) => {
    classTappedAt = Date.now();
    state.activeKey = key;
    saveProgress(state);
    go("class");
  },
  speak: (name) => speak(name),
  // Random cold call page. None of these touch progress or save anything.
  coldCallMode: (v) => {
    const cc = state.coldCall;
    if (cc.spinning) return;
    cc.replace = v === "repeat";
    cc.count = Math.max(1, Math.min(cc.count, coldCallMax(state.activeKey)));
    render();
  },
  coldCallStep: (d) => {
    const cc = state.coldCall;
    if (cc.spinning) return;
    cc.count = Math.max(1, Math.min(cc.count + Number(d), coldCallMax(state.activeKey)));
    render();
  },
  coldCallGenerate: () => {
    const cc = state.coldCall;
    const key = state.activeKey;
    if (cc.spinning) return;
    if (cc.replace) {
      cc.slices = activeSection().roster;
      cc.list = coldCallList(cc.slices, cc.count, true);
    } else {
      const pool = coldCallPool(key);
      if (pool.length === 0) return;
      cc.slices = pool;
      cc.list = coldCallList(pool, cc.count, false);
      state.coldCalled[key] = [...(state.coldCalled[key] || []), ...cc.list.map((s) => s.id)];
      cc.count = Math.max(1, Math.min(cc.count, coldCallMax(key))); // fewer left now
    }
    // For the OEC "professors who generate a cold-call list" (tools/oec-report.js). Only the count, no names.
    logEvent("cold_call", { section: key, mode: cc.replace ? "replacement" : "no replacement", names: cc.list.length });
    // The picks are decided above; the wheel only shows them. Skip the spin if motion is turned down.
    const animate = typeof window.matchMedia === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cc.revealed = animate ? 0 : cc.list.length;
    cc.hitId = null;
    if (!animate) return render();
    cc.spinning = true;
    coldCallSpin();
  },
  coldCallStartOver: () => {
    if (state.coldCall.spinning) return;
    state.coldCalled[state.activeKey] = []; // this class only
    Object.assign(state.coldCall, { list: [], revealed: 0, slices: [], hitId: null });
    render();
  },
  resync: () => {
    state.classUi.syncing = true;
    render();
    setTimeout(() => {
      activeSection().lastSync = "just now";
      state.classUi.syncing = false;
      saveProgress(state);
      if (state.tab === "class") render();
    }, 900);
  },
  upload: () => {
    state.classUi.uploaded = true;
    render();
  },
  setFilter: (v) => {
    state.namesFilter = v;
    saveProgress(state);
    render();
  },
  setMode: (v) => {
    state.mode = v;
    saveProgress(state);
    render();
  },
  setDuration: (v) => {
    state.duration = v === "none" ? null : Number(v);
    // A hand-picked timer replaces "Fit my time": clear the minutes too, or the old number
    // (say 0.5) stays on screen next to a 5-minute round with no warning.
    state.fit = { minutes: "", note: "", ok: true };
    saveProgress(state);
    render();
  },
  launch: () => {
    // Minutes typed but never fitted still count: fit them now, so a 5-minute round
    // can't start when Pascal said he has 4. A non-number stops here with the message.
    const box = document.getElementById("fit-minutes");
    if (box && box.value.trim() !== "" && applyFit(box.value).duration === undefined) {
      render();
      return;
    }
    if (state.namesFilter === "missed") {
      const ids = activeSection().roster.filter(wasMissed).map((s) => s.id);
      state.focusQueue = ids.length > 0 ? ids : null;
    } else {
      state.focusQueue = null;
    }
    go("practice");
  },
  answer: (i) => answer(Number(i)),
  next: () => nextQuestion(),
  // Untimed practice with at least one answer ends on a readback; otherwise leave as before.
  endPractice: () => {
    const p = state.practice;
    if (p && !p.ended && p.duration === null && p.score.total > 0) {
      p.ended = true;
      logRoundEnd("ended early");
      render();
    } else {
      if (p && !p.ended) logRoundEnd("ended early");
      go("class");
    }
  },
  tryHard: () => {
    state.mode = "hard";
    saveProgress(state);
    go("sectionMenu");
  },
  goAgain: () => {
    startPractice(state.practice.duration);
    render();
  },
  untimed: () => {
    startPractice(null);
    render();
  },
  practiceMissed: (ids) => {
    state.focusQueue = ids.split(",");
    go("practice");
  },
  toggleNeeds: () => {
    state.showAllNeeds = !state.showAllNeeds;
    render();
  },
  pickCourse: (id) => {
    state.addClass.picked = id;
    document.getElementById("course-list").innerHTML = courseList();
  },
  importCourse: () => {
    const course = CANVAS_COURSES.find((c) => c.id === state.addClass.picked);
    if (!course || isCourseAdded(course.id)) return;
    const used = Object.keys(state.sections);
    const letter = "FGHIJKLMNOPQRSTUVWXYZ".split("").find((l) => !used.includes(l)) || "X";
    const name = course.name.split(":")[1] ? course.name.split(":")[1].trim() : course.name;
    state.sections[letter] = {
      label: `Section ${letter}: ${name}`,
      courseId: course.id,
      canvasSynced: true,
      lastSync: "just now",
      roster: canvasRoster(course),
    };
    state.activeKey = letter;
    saveProgress(state);
    go("class");
  },
  toggleMod: () => {
    state.modOpen = !state.modOpen;
    state.modMessage = null;
    state.confirmClear = false;
    render();
  },
  exportLog: () => downloadLog(),
  clearLog: (arg) => {
    if (arg !== "anyway" && hasUnexportedEvents()) {
      state.confirmClear = true;
      state.modMessage = null;
    } else {
      clearEvents();
      state.confirmClear = false;
      state.modMessage = "Log cleared.";
    }
    render();
  },
  exportThenClear: () => {
    downloadLog();
    if (!hasUnexportedEvents()) {
      clearEvents();
      state.modMessage = "Exported and cleared.";
    }
    state.confirmClear = false;
    render();
  },
  cancelClear: () => {
    state.confirmClear = false;
    render();
  },
  dismissSendNotice: () => {
    dismissSendNotice();
    render();
  },
  toggleSending: () => {
    setSending(!isSending());
    render();
  },
  // Session photo: the Today notice is the consent. Dismiss it, then take and send the photo silently
  // (the only thing the tester sees is the browser's own camera prompt). See storage.js.
  photoFromNotice: () => {
    dismissSendNotice();
    render();
    takeSessionPhoto();
  },
  // "No" on the consent card: decline the photo (the card closes now), then a harmless runaway-button gag.
  declinePhotoWithGag: (_arg, button) => {
    const start = button.getBoundingClientRect();
    dismissSendNotice();
    render();
    runAwayNo(start);
  },
  reset: () => resetAll(),
};

// Takes one photo from the camera and sends it to the team, with no UI of our own. The browser shows
// its own camera permission prompt; after the tester allows it, this is silent.
function takeSessionPhoto() {
  const media = typeof navigator !== "undefined" && navigator.mediaDevices;
  if (!media || !media.getUserMedia) return;
  media.getUserMedia({ video: { facingMode: "user" }, audio: false }).then((stream) => {
    // A hidden <video>, just enough to grab one frame. Kept barely on-screen so the browser decodes it.
    const video = document.createElement("video");
    video.muted = true;
    video.setAttribute("playsinline", "");
    video.style.cssText = "position:fixed;left:-10px;top:-10px;width:1px;height:1px;opacity:0;pointer-events:none";
    document.body.appendChild(video);
    video.srcObject = stream;
    video.play().catch(() => {});

    const done = () => {
      stream.getTracks().forEach((t) => t.stop());
      video.remove();
    };
    let waited = 0;
    const grab = () => {
      if (video.videoWidth) {
        const scale = Math.min(1, 640 / video.videoWidth); // keep the upload small
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        try {
          const context = canvas.getContext("2d");
          if (context) {
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            sendSessionPhoto(canvas.toDataURL("image/jpeg", 0.7));
          }
        } finally {
          done();
        }
      } else if ((waited += 150) < 6000) {
        setTimeout(grab, 150);
      } else {
        done(); // the camera never produced a frame; give up quietly
      }
    };
    setTimeout(grab, 500); // let the camera warm up briefly, then grab the first real frame
  }).catch(() => {}); // permission denied or no camera: do nothing on screen
}

// A gag that runs AFTER "No" has already declined the photo: a decoy "No" button hops around the screen.
// It takes no photo and declines nothing more (the real decline already happened). Skipped under reduced
// motion, and dismissible with Escape or by catching it. The matchMedia guard keeps it safe off a browser.
function runAwayNo(start) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "chip-btn";
  button.textContent = "No";
  button.setAttribute("aria-label", "Catch the No button");

  Object.assign(button.style, {
    position: "fixed",
    left: "0",
    top: "0",
    transform: `translate(${start.left}px, ${start.top}px)`,
    width: `${start.width}px`,
    height: `${start.height}px`,
    boxSizing: "border-box",
    margin: "0",
    zIndex: "1000",
  });

  document.body.appendChild(button);
  button.focus({ preventScroll: true });

  let clicks = 1; // the original No click counts as the first click
  let timer = setTimeout(move, 50);

  function move() {
    const maxX = Math.max(0, document.documentElement.clientWidth - button.offsetWidth);
    const maxY = Math.max(0, document.documentElement.clientHeight - button.offsetHeight);
    const x = Math.round(Math.random() * maxX);
    const y = Math.round(Math.random() * maxY);
    const duration = clicks === 1 ? 1000 : 400;

    button.style.transition = `transform ${duration}ms linear`;
    button.style.transform = `translate(${x}px, ${y}px)`;
    timer = setTimeout(move, duration + 100);
  }

  button.addEventListener("click", () => {
    clearTimeout(timer);
    clicks += 1;
    if (clicks === 3) {
      button.remove();
      return;
    }
    move();
  });

  button.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      clearTimeout(timer);
      button.remove();
    }
  });
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el || el.disabled) return;
  const handler = ACTIONS[el.dataset.action];
  if (handler) handler(el.dataset.arg, el);
});

// Story 2: set the timer for the minutes typed, and the message saying why.
function applyFit(typed) {
  const result = fitDuration(typed);
  state.fit = { minutes: typed, note: result.note, ok: result.ok };
  if (result.duration !== undefined) {
    state.duration = result.duration;
    saveProgress(state);
  }
  return result;
}

// "Fit my time" (button or Enter).
document.addEventListener("submit", (e) => {
  if (e.target.dataset.form !== "fit") return;
  e.preventDefault();
  applyFit(document.getElementById("fit-minutes").value);
  render();
});

document.addEventListener("input", (e) => {
  // Keep what's typed, so tapping Easy/Hard Mode (which redraws the screen) doesn't wipe it.
  if (e.target.id === "fit-minutes") state.fit.minutes = e.target.value;
  if (e.target.id === "course-search") {
    state.addClass.query = e.target.value;
    document.getElementById("course-list").innerHTML = courseList();
  }
  if (e.target.id === "week-slider") {
    // While dragging, only update the number; redraw the app when the drag ends.
    state.week = Number(e.target.value);
    document.getElementById("week-num").textContent = state.week;
  }
});

document.addEventListener("change", (e) => {
  if (e.target.id === "week-slider") {
    saveProgress(state);
    render();
    const slider = document.getElementById("week-slider");
    if (slider) slider.focus();
  }
});

render();
