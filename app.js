/* Guess Hoo? (Name Parker) app logic.
   Plain JavaScript. Data lives in data.js; saving lives in storage.js. */

const TOTAL_WEEKS = 15;
const DURATIONS = [1, 5, 10];
const COLD_CALL_MAX = 30;
const TEASE_MS = 1600; // the circles tease before the first pick (900 ms before each one after)
const FIELD_H = 340; // height of the cold call field, matches .cc-field in style.css

/* ---------------- Error reporting ---------------- */

const MAX_ERRORS_PER_LOAD = 20;
const loggedErrors = new Set();

function logError(message, where) {
  const key = `${message} @ ${where}`;
  if (loggedErrors.has(key) || loggedErrors.size >= MAX_ERRORS_PER_LOAD) return;
  loggedErrors.add(key);
  logEvent("error", { message, where, section: currentSectionKey() });
}

function currentSectionKey() {
  try {
    return state.activeKey;
  } catch (e) {
    return "";
  }
}

function errorPlace(file, line) {
  return file ? `${String(file).split("/").pop()}:${line || "?"}` : "";
}

window.addEventListener("error", (e) => {
  logError(e.message || "Unknown error", errorPlace(e.filename, e.lineno));
});

window.addEventListener("unhandledrejection", (e) => {
  const reason = e.reason;
  logError(reason && reason.message ? reason.message : String(reason), "promise");
});

/* ---------------- State ---------------- */

const state = {
  sections: seedProgress(initialSections()),
  activeKey: "E",
  tab: "home",
  mode: "easy",
  duration: null,
  namesFilter: "all",
  week: 5,
  modOpen: false,
  ask: { open: false, question: "", answer: null, error: null, busy: false },
  focusQueue: null,
  practice: null,
  classUi: { syncing: false, uploaded: false, openStudent: null },
  fit: { minutes: "", note: "", ok: true },
  addClass: { picked: CANVAS_COURSES[0].id, query: "" },
  coldCall: freshColdCall(5),
  coldCalled: {},
};

const savedProgress = loadProgress();
if (savedProgress) {
  Object.assign(state, savedProgress);
  addLocalClass(state.sections); // the teammates' local demo class, if this browser's saved progress predates it
  if (!state.sections[state.activeKey]) state.activeKey = Object.keys(state.sections)[0];
}

let timerId = null;
let classTappedAt = null;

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
    // Speech is unavailable in this browser.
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

function coldCallList(roster, count, withReplacement) {
  if (roster.length === 0) return [];
  if (!withReplacement) return shuffle(roster).slice(0, Math.min(count, roster.length));
  return Array.from({ length: count }, () => roster[Math.floor(Math.random() * roster.length)]);
}

function coldCallPool(key) {
  const called = state.coldCalled[key] || [];
  return state.sections[key].roster.filter((s) => !called.includes(s.id));
}

function coldCallMax(key) {
  return state.coldCall.replace ? COLD_CALL_MAX : coldCallPool(key).length;
}

function freshColdCall(count) {
  return { replace: false, count, list: [], revealed: 0, bubbles: [], popped: [], spinning: false };
}

// The circles for one round: up to 20 students who could be picked, always including the ones that will be,
// each starting at a random place on a loose grid, so they don't pile up.
function coldCallBubbles(candidates, list) {
  const picked = [...new Map(list.map((s) => [s.id, s])).values()];
  const others = shuffle(candidates.filter((s) => !picked.some((p) => p.id === s.id)));
  const members = shuffle([...picked, ...others].slice(0, Math.max(20, picked.length)));
  const cols = Math.ceil(Math.sqrt(members.length));
  const rows = Math.ceil(members.length / cols);
  const cells = shuffle(Array.from({ length: cols * rows }, (_, i) => i)).slice(0, members.length);
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  return members.map((student, i) => {
    const c = cells[i] % cols, r = Math.floor(cells[i] / cols);
    return {
      student,
      x: Math.round(((c + 0.5) / cols) * 80 + 10 + rand(-4, 4)),
      y: Math.round(((r + 0.5) / rows) * 76 + 12 + rand(-4, 4)),
    };
  });
}

/* The float loop: every circle wanders around the whole field at its own speed, turning gently, bouncing off
   the edges and nudging away from its neighbours, and slowly grows and shrinks. While teasing, everything speeds
   up and pulses harder. The chosen circle glides to the middle and swells. Positions live in ccFloat.pos, so a
   re-render picks them up where they were. Stops when the page changes; "reduce motion" phones get no movement. */
const ccFloat = { raf: 0, last: 0, pos: new Map(), tease: false, excite: 0 };

function ccFloatStop() {
  if (ccFloat.raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(ccFloat.raf);
  ccFloat.raf = 0;
}

function ccFloatStart() {
  ccFloatStop();
  if (typeof requestAnimationFrame !== "function") return;
  const field = document.querySelector(".cc-field");
  if (!field || typeof field.querySelectorAll !== "function") return;
  const W = field.clientWidth, H = field.clientHeight || FIELD_H;
  const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const items = [...field.querySelectorAll(".cc-bubble")].map((el) => {
    const id = el.dataset.id;
    let p = ccFloat.pos.get(id);
    if (!p) {
      const b = state.coldCall.bubbles.find((x) => x.student.id === id);
      const heading = Math.random() * 2 * Math.PI, speed = 28 + Math.random() * 26;
      p = { x: (b.x / 100) * W, y: (b.y / 100) * H, vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
            phase: Math.random() * 2 * Math.PI, pf: 1.4 + Math.random() * 1.2, s: 1 };
      ccFloat.pos.set(id, p);
    }
    return { el, pulse: el.firstElementChild, r: el.offsetWidth / 2, p };
  });
  const draw = (it) => {
    it.el.style.transform = `translate(${(it.p.x - it.r).toFixed(1)}px, ${(it.p.y - it.r).toFixed(1)}px)`;
    it.pulse.style.transform = `scale(${it.p.s.toFixed(3)})`;
  };
  items.forEach(draw);
  if (still) return;

  ccFloat.last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - ccFloat.last) / 1000);
    ccFloat.last = now;
    const ease = (rate) => Math.min(1, dt * rate);
    ccFloat.excite += ((ccFloat.tease ? 1 : 0) - ccFloat.excite) * ease(3);
    const e = ccFloat.excite;
    const live = items.filter((it) => it.el.isConnected);
    const free = live.filter((it) => !it.el.classList.contains("chosen"));

    for (const it of live) {
      const p = it.p;
      if (!free.includes(it)) {
        // Chosen: glide to the middle and swell.
        p.x += (W / 2 - p.x) * ease(5);
        p.y += (H / 2 - p.y) * ease(5);
        p.s += (2.2 - p.s) * ease(5);
        continue;
      }
      const turn = (Math.random() - 0.5) * 3 * dt;
      const c = Math.cos(turn), s = Math.sin(turn);
      [p.vx, p.vy] = [p.vx * c - p.vy * s, p.vx * s + p.vy * c];
      const k = 1 + 2.6 * e;
      p.x += p.vx * k * dt;
      p.y += p.vy * k * dt;
      const m = it.r * 1.2; // room for the pulse, so circles aren't cut off at the edge
      if (p.x < m) { p.x = m; p.vx = Math.abs(p.vx); }
      if (p.x > W - m) { p.x = W - m; p.vx = -Math.abs(p.vx); }
      if (p.y < m) { p.y = m; p.vy = Math.abs(p.vy); }
      if (p.y > H - m) { p.y = H - m; p.vy = -Math.abs(p.vy); }
      p.phase += dt * p.pf * (1 + 1.6 * e);
      p.s += (1 + (0.13 + 0.17 * e) * Math.sin(p.phase) - p.s) * ease(8);
    }
    // Neighbours drift apart instead of sitting on top of each other.
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) {
        const a = free[i].p, b = free[j].p;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
        const min = (free[i].r + free[j].r) * 1.05;
        if (d >= min) continue;
        const nx = dx / d, ny = dy / d, push = (min - d) * 0.5 * ease(6);
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (closing < 0) { a.vx += nx * closing; a.vy += ny * closing; b.vx -= nx * closing; b.vy -= ny * closing; }
      }
    }
    live.forEach(draw);
    ccFloat.raf = live.length ? requestAnimationFrame(tick) : 0;
  };
  ccFloat.raf = requestAnimationFrame(tick);
}

// One pick at a time: tease, then the chosen circle swells in the middle, pops, and its name drops into the list.
// Works on the page directly (not render()) so the floating circles keep moving smoothly.
function coldCallRun() {
  const cc = state.coldCall;
  const here = () => state.tab === "coldCallPick";
  if (!here() && cc.revealed < cc.list.length) {
    // Left mid-round: only the names actually shown count as called.
    const unshown = cc.list.slice(cc.revealed).map((s) => s.id);
    if (!cc.replace) {
      const key = state.activeKey;
      state.coldCalled[key] = (state.coldCalled[key] || []).filter((id) => !unshown.includes(id));
    }
    cc.list = cc.list.slice(0, cc.revealed);
  }
  if (!here() || cc.revealed >= cc.list.length) {
    cc.revealed = cc.list.length;
    cc.spinning = false;
    render();
    return;
  }

  const target = cc.list[cc.revealed];
  const bubble = document.querySelector(`.cc-bubble[data-id="${target.id}"]`);
  const step = (ms, fn) => setTimeout(() => (here() ? fn() : coldCallRun()), ms);
  ccFloat.tease = true;
  step(cc.revealed === 0 ? TEASE_MS : 900, () => {
    ccFloat.tease = false;
    if (bubble) bubble.classList.add("chosen");
    step(750, () => {
      if (bubble) bubble.classList.add("pop");
      step(330, () => {
        cc.revealed++;
        if (bubble) {
          bubble.classList.remove("chosen", "pop");
          if (!cc.replace) {
            cc.popped.push(target.id);
            bubble.remove();
          }
        }
        const list = document.getElementById("cc-picked");
        if (list) list.innerHTML = ccPickedRows();
        const status = document.getElementById("cc-status");
        if (status) status.textContent = ccPickStatus();
        step(500, coldCallRun);
      });
    });
  });
}

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function activeSection() {
  return state.sections[state.activeKey];
}

function fitDuration(text) {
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

function isBehindPace(section = activeSection()) {
  const cov = coverageOf(section);
  const expected = Math.round((state.week / TOTAL_WEEKS) * 100);
  return cov < expected - 5;
}

/* ---------------- Status and practice rules ---------------- */

const STATUS = {
  confident: { cls: "sure", label: "Confident", icon: "check" },
  learning: { cls: "shaky", label: "Shaky", icon: "tilde" },
  new: { cls: "new", label: "New", icon: "personPlus" },
};

function statusOf(student) {
  return STATUS[student.status] || STATUS.new;
}

function needsPractice(student) {
  return student.status !== "confident";
}

function wasMissed(student) {
  return student.missedCount > 0;
}

// Right answers in a row needed for a name to count as Confident.
const CONFIDENT_AFTER = 2;

// Right answers in a row since the last miss. Progress saved before this was counted has no number:
// a Shaky name never missed had been right once, and a missed one starts from zero.
function rightInARow(student) {
  if (typeof student.rightInARow === "number") return student.rightInARow;
  return student.status === "learning" && !wasMissed(student) ? 1 : 0;
}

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

function pickQuestion() {
  const student = chooseStudent();
  return { student, options: buildOptions(student) };
}

function chooseStudent() {
  const pool = practicePool();
  const p = state.practice;
  const n = p.asked + 1;
  const byId = (id) => pool.find((s) => s.id === id);
  p.reask = p.reask.filter((r) => byId(r.id));

  let from;
  const due = p.reask.find((r) => r.due <= n);
  if (due) {
    from = [byId(due.id)];
  } else {
    const waiting = p.reask.map((r) => r.id);
    const needing = pool.filter((s) => needsPractice(s) && !waiting.includes(s.id));
    if (needing.length > 0) from = needing;
    else if (p.reask.length > 0) from = [byId(p.reask[0].id)];
    else from = pool;
  }
  const student = from[Math.floor(Math.random() * from.length)];
  p.reask = p.reask.filter((r) => r.id !== student.id);
  p.asked = n;
  return student;
}

function buildOptions(student) {
  const roster = activeSection().roster;
  let options;
  if (state.mode === "easy") {
    const distractors = shuffle(roster.filter((s) => s.id !== student.id)).slice(0, 3);
    options = shuffle([student, ...distractors]).map((s) => ({
      id: s.id,
      text: s.fullName,
      isCorrect: s.id === student.id,
    }));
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

function nextRoundNumber() {
  return loadEvents().reduce((max, e) => Math.max(max, e.round || 0), 0) + 1;
}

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
  state.practice = {
    question: null,
    asked: 0,
    reask: [],
    picked: null,
    score: { correct: 0, total: 0 },
    duration: minutes,
    secondsLeft: minutes ? minutes * 60 : null,
    ended: false,
    startStatuses: snapshotStatuses(),
    round: nextRoundNumber(),
    startedAt: Date.now(),
    shownAt: null,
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

  // Confident takes two right answers in a row, so one lucky guess (1 in 4 in Easy Mode) can't
  // mark a missed name as known or complete the class. Any miss starts the count again.
  if (correct) {
    s.rightInARow = rightInARow(s) + 1;
    if (s.status !== "confident") s.status = s.rightInARow >= CONFIDENT_AFTER ? "confident" : "learning";
  } else {
    s.missedCount += 1;
    s.rightInARow = 0;
    s.status = "learning";
    p.reask = p.reask.filter((r) => r.id !== s.id);
    p.reask.push({ id: s.id, due: p.asked + 2 });
  }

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
  addClass: addClassScreen,
  coldCall: coldCallScreen,
  coldCallPick: coldCallPickScreen,
};

let lastRenderedTab = null;

function render() {
  const oldScroll = document.querySelector(".scroll");
  const keepScroll = lastRenderedTab === state.tab && oldScroll ? oldScroll.scrollTop : 0;

  document.getElementById("root").innerHTML = `<div class="phone"><div class="screen">
      <div class="statusbar"><span>9:41</span>${statusBarIcons()}</div>
      <div class="scroll${state.tab !== "practice" ? " with-mod" : ""}">${SCREENS[state.tab]()}</div>
      <div class="home-ind"></div>
      ${state.tab === "class" ? studentCard() : ""}
    </div></div>`;

  document.getElementById("mod-root").innerHTML = state.tab === "practice" ? "" : moderatorPanel();
  document.querySelector(".scroll").scrollTop = keepScroll;
  lastRenderedTab = state.tab;
  if (state.tab === "coldCallPick") ccFloatStart();
  else ccFloatStop();
  const close = document.querySelector(".sheet-close");
  if (close && close.focus) close.focus();
}

/* ---------------- Navigation and actions ---------------- */

function go(tab) {
  if (state.tab === "practice" && tab !== "practice") stopTimer();
  if (tab === "class") state.classUi = { syncing: false, uploaded: false, openStudent: null };
  if (tab === "addClass") state.addClass = { picked: firstOpenCourse(), query: "" };
  if (tab === "sectionMenu" && state.tab !== "sectionMenu") state.fit = { minutes: "", note: "", ok: true };
  if (tab === "practice") startPractice(state.duration);
  if (tab === "coldCall" && state.tab !== "coldCall" && state.tab !== "coldCallPick") {
    state.coldCall = freshColdCall(Math.max(1, Math.min(5, coldCallPool(state.activeKey).length)));
  }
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
  // The student card on the class page: on screen only, never saved.
  openStudent: (id) => {
    state.classUi.openStudent = id;
    render();
  },
  closeStudent: () => {
    const id = state.classUi.openStudent;
    state.classUi.openStudent = null;
    render();
    // Put focus back on the name that was tapped.
    const row = document.querySelector(`.roster-row[data-arg="${id}"]`);
    if (row && row.focus) row.focus();
  },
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
    let candidates;
    if (cc.replace) {
      candidates = activeSection().roster;
      cc.list = coldCallList(candidates, cc.count, true);
    } else {
      const pool = coldCallPool(key);
      if (pool.length === 0) return;
      candidates = pool;
      cc.list = coldCallList(pool, cc.count, false);
      state.coldCalled[key] = [...(state.coldCalled[key] || []), ...cc.list.map((s) => s.id)];
      cc.count = Math.max(1, Math.min(cc.count, coldCallMax(key)));
    }
    logEvent("cold_call", { section: key, mode: cc.replace ? "replacement" : "no replacement", names: cc.list.length });
    const animate = typeof window.matchMedia === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cc.bubbles = coldCallBubbles(candidates, cc.list);
    cc.popped = [];
    ccFloat.pos.clear();
    ccFloat.tease = false;
    cc.revealed = animate ? 0 : cc.list.length;
    cc.spinning = animate;
    state.tab = "coldCallPick";
    render();
    if (animate) coldCallRun();
  },
  coldCallStartOver: () => {
    if (state.coldCall.spinning) return;
    state.coldCalled[state.activeKey] = [];
    Object.assign(state.coldCall, { list: [], revealed: 0, bubbles: [], popped: [] });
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
    state.fit = { minutes: "", note: "", ok: true };
    saveProgress(state);
    render();
  },
  launch: () => {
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
  setAskLang: (lang) => {
    setAskLang(lang);
    render();
  },
  toggleAsk: () => {
    state.ask.open = !state.ask.open;
    render();
  },
  toggleSending: () => {
    setSending(!isSending());
    render();
  },
  photoFromNotice: () => {
    dismissSendNotice();
    render();
    takeSessionPhoto();
  },
  // The first two No clicks move the button. The third closes the notice.
  declinePhotoWithGag: (_arg, button) => {
    const clicks = Number(button.dataset.chaseClicks || 0) + 1;
    button.dataset.chaseClicks = String(clicks);

    if (clicks === 1) {
      runAwayNo(button);
    } else if (clicks === 3) {
      dismissSendNotice();
      render();
    }
  },
  reset: () => resetAll(),
};

function takeSessionPhoto() {
  const media = typeof navigator !== "undefined" && navigator.mediaDevices;
  if (!media || !media.getUserMedia) return;

  media.getUserMedia({ video: { facingMode: "user" }, audio: false }).then((stream) => {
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
        const scale = Math.min(1, 640 / video.videoWidth);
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
        done();
      }
    };

    setTimeout(grab, 500);
  }).catch(() => {});
}

function runAwayNo(button) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const start = button.getBoundingClientRect();
  const spacer = document.createElement("span");
  spacer.setAttribute("aria-hidden", "true");
  Object.assign(spacer.style, {
    display: "inline-block",
    width: `${start.width}px`,
    height: `${start.height}px`,
    flexShrink: "0",
  });
  button.before(spacer);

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

  let timer = setTimeout(move, 50);

  function move() {
    if (!button.isConnected) return;

    const viewport = document.documentElement;
    const maxX = Math.max(0, viewport.clientWidth - button.offsetWidth);
    const maxY = Math.max(0, viewport.clientHeight - button.offsetHeight);
    const x = Math.round(Math.random() * maxX);
    const y = Math.round(Math.random() * maxY);
    const duration = button.dataset.chaseClicks === "1" ? 1000 : 400;

    button.style.transition = `transform ${duration}ms linear`;
    button.style.transform = `translate(${x}px, ${y}px)`;
    timer = setTimeout(move, duration + 100);
  }

  // Queue the faster move after the delegated handler counts the second click.
  button.addEventListener("click", () => {
    if (button.dataset.chaseClicks !== "1") return;
    clearTimeout(timer);
    timer = setTimeout(move, 0);
  });
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el || el.disabled) return;
  const handler = ACTIONS[el.dataset.action];
  if (handler) handler(el.dataset.arg, el);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.classUi.openStudent) ACTIONS.closeStudent();
});

function applyFit(typed) {
  const result = fitDuration(typed);
  state.fit = { minutes: typed, note: result.note, ok: result.ok };
  if (result.duration !== undefined) {
    state.duration = result.duration;
    saveProgress(state);
  }
  return result;
}

function submitAsk() {
  const ask = state.ask;
  if (ask.busy) return Promise.resolve();
  ask.busy = true;
  ask.answer = null;
  ask.error = null;
  render();
  return askAgent(ask.question).then((result) => {
    ask.busy = false;
    if (result.ok) ask.answer = result.answer;
    else ask.error = result.error;
    render();
    // The panel scrolls on short screens; bring the answer into view.
    const shown = document.getElementById("ask-result");
    if (shown && shown.scrollIntoView) shown.scrollIntoView({ block: "nearest" });
  });
}

document.addEventListener("submit", (e) => {
  if (e.target.dataset.form === "ask") {
    e.preventDefault();
    submitAsk();
    return;
  }
  if (e.target.dataset.form !== "fit") return;
  e.preventDefault();
  applyFit(document.getElementById("fit-minutes").value);
  render();
});


document.addEventListener("input", (e) => {
  if (e.target.id === "fit-minutes") state.fit.minutes = e.target.value;
  if (e.target.id === "ask-question") state.ask.question = e.target.value;
  if (e.target.id === "course-search") {
    state.addClass.query = e.target.value;
    document.getElementById("course-list").innerHTML = courseList();
  }
  if (e.target.id === "week-slider") {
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
