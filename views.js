/* Guess Hoo? (Name Parker) views: the "view" in MVC terms. Every function here returns HTML for the
   current state and changes nothing; render() in app.js draws the result. Loaded before app.js, and only
   called after app.js has built the state. */

/* ---------------- Icons and small pieces ---------------- */

const ICONS = {
  tilde: '<path d="M3 14c3-4.5 6-4.5 9 0s6 4.5 9 0"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  clock: '<g><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></g>',
  play: '<path d="M8.5 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  speaker: '<g><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></g>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  home: '<path d="M3 11 12 3.5 21 11v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="currentColor" stroke="none"/>',
  users: '<g fill="currentColor" stroke="none"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 19.5c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6z"/><circle cx="17" cy="9" r="2.6"/><path d="M16.2 13.6c3.1 0 5.3 2.1 5.3 5.9h-4.4c0-2.3-.4-4.3-.9-5.9z"/></g>',
  bars: '<g fill="currentColor" stroke="none"><rect x="4" y="13" width="3.6" height="7.5" rx="1"/><rect x="10.2" y="8.5" width="3.6" height="12" rx="1"/><rect x="16.4" y="3.5" width="3.6" height="17" rx="1"/></g>',
  search: '<g><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></g>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  cloud: '<path d="M7 18.5a4.2 4.2 0 0 1-.5-8.4A5.8 5.8 0 0 1 17.6 9a4.8 4.8 0 0 1-.1 9.5z"/>',
  refresh: '<g><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4.5v5h-5"/></g>',
  warning: '<g><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/></g>',
  personPlus: '<g><circle cx="10" cy="8" r="3.5"/><path d="M3.5 19.5c0-3.4 2.9-5.5 6.5-5.5 1.2 0 2.3.2 3.2.7M18 13.5v6M15 16.5h6"/></g>',
  person: '<g fill="currentColor" stroke="none"><circle cx="12" cy="9" r="4"/><path d="M4.5 20.5c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5z"/></g>',
};

function icon(name, s = 16, w = 2.2, cls = "") {
  return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${cls ? ` class="${cls}"` : ""} aria-hidden="true">${ICONS[name]}</svg>`;
}

function pill(cls, iconName, text) {
  return `<span class="pill pill-${cls}">${iconName ? icon(iconName, 14, 2.6) : ""}${text}</span>`;
}

function statusPill(student) {
  const m = statusOf(student);
  return pill(m.cls, m.icon, m.label);
}

function wordmark() {
  return `<span class="wordmark">Guess H<span class="oo">oo<svg class="rays" width="24" height="11" viewBox="0 0 24 11" aria-hidden="true"><path d="M12 1.5v5.5M4 4l3 4M20 4l-3 4" stroke="var(--orange)" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg></span></span>`;
}

function header(withHomeLink) {
  const mark = withHomeLink
    ? `<button data-action="go" data-arg="home" aria-label="Guess Hoo home">${wordmark()}</button>`
    : `<h1 style="margin:0">${wordmark()}</h1>`;
  return `<div class="app-header">${mark}<span class="me" aria-hidden="true">${icon("person", 22)}</span></div>`;
}

function backLink(target, text) {
  return `<button class="back" data-action="go" data-arg="${target}">${icon("arrowLeft", 16)} ${text}</button>`;
}

function rotunda() {
  let columns = "";
  for (let i = 0; i < 6; i++) columns += `<rect x="${48 + i * 9}" y="55" width="4.5" height="19" rx="1" fill="#14213D"/>`;
  return `<svg class="hero-art" viewBox="0 0 140 112" aria-hidden="true">
    <ellipse cx="112" cy="16" rx="16" ry="6" fill="#DCE2EC"/>
    <ellipse cx="100" cy="18" rx="10" ry="5" fill="#DCE2EC"/>
    <ellipse cx="34" cy="26" rx="14" ry="5" fill="#E3E8F0"/>
    <path d="M0 112 C22 86 48 84 70 94 S118 78 140 86 V112Z" fill="#CFD6E3"/>
    <circle cx="24" cy="80" r="11" fill="#B9C3D4"/>
    <circle cx="120" cy="78" r="12" fill="#B9C3D4"/>
    <rect x="40" y="80" width="64" height="7" rx="1.5" fill="#14213D"/>
    <rect x="43" y="74" width="58" height="6" fill="#14213D"/>
    ${columns}
    <path d="M40 55 L72 45 L104 55 Z" fill="#14213D"/>
    <rect x="54" y="38" width="36" height="7" fill="#14213D"/>
    <path d="M54 38 a18 18 0 0 1 36 0z" fill="#E57200"/>
    <rect x="69.5" y="16" width="5" height="5" rx="1" fill="#14213D"/>
    <path d="M0 112 C30 98 70 100 100 106 S130 104 140 102 V112Z" fill="#DCE2EC"/>
  </svg>`;
}

function ring(pct, label, size = 96, stroke = 10) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const half = size / 2;
  return `<div class="ring" style="width:${size}px;height:${size}px" role="img" aria-label="${pct}%">
    <svg width="${size}" height="${size}">
      <circle cx="${half}" cy="${half}" r="${r}" fill="none" stroke="#E8EBF1" stroke-width="${stroke}"/>
      <circle cx="${half}" cy="${half}" r="${r}" fill="none" stroke="var(--green)" stroke-width="${stroke}"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - clamped / 100)}" stroke-linecap="round"
        transform="rotate(-90 ${half} ${half})"/>
    </svg>
    <span class="ring-label">${label !== undefined ? esc(label) : `${pct}%`}</span>
  </div>`;
}

function avatar(student, size = 48) {
  if (student.photo) {
    return `<img class="initials photo" src="${esc(student.photo)}" alt="${esc(student.fullName)}" style="width:${size}px;height:${size}px">`;
  }
  return `<div class="initials" style="width:${size}px;height:${size}px;font-size:${size / 2.7}px" aria-label="${esc(student.fullName)}">${esc(initials(student.first, student.last))}</div>`;
}

function statusBarIcons() {
  return `<span class="sb-icons" aria-hidden="true">
    <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
    <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor"><path d="M8 11.5l2.3-2.6a3.2 3.2 0 0 0-4.6 0zM3.4 6.8a6.6 6.6 0 0 1 9.2 0l-1.4 1.6a4.5 4.5 0 0 0-6.4 0zM1 4.2a10 10 0 0 1 14 0l-1.4 1.6a7.9 7.9 0 0 0-11.2 0z"/></svg>
    <svg width="26" height="12" viewBox="0 0 26 12" fill="currentColor"><rect x=".5" y=".5" width="22" height="11" rx="3" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="19" height="8" rx="1.8"/><rect x="23.5" y="4" width="1.8" height="4" rx=".9" opacity=".4"/></svg>
  </span>`;
}

/* ---------------- Cold call bubbles ---------------- */

// One floating face circle on the cold call page. Its place, drift and pulse were chosen at random when the
// round started (coldCallBubbles in app.js); the negative delay picks the float up where it was, so a
// re-render doesn't make the circles jump.
function ccBubble(b, size, elapsed) {
  const style = [
    `--x:${b.x}%`, `--y:${b.y}%`, `--size:${size}px`, `--dx:${b.dx}px`, `--dy:${b.dy}px`,
    `--dur:${b.dur}s`, `--pdur:${b.pdur}s`, `--delay:${(b.delay - elapsed).toFixed(2)}s`,
  ].join(";");
  return `<div class="cc-bubble" data-id="${esc(b.student.id)}" style="${style}"><div class="cc-pulse"><span class="cc-face">${avatar(b.student, size)}</span></div></div>`;
}

// The numbered list of names picked so far; the newest drops in while a round is running.
function ccPickedRows() {
  const cc = state.coldCall;
  return cc.list
    .slice(0, cc.revealed)
    .map(
      (s, i) => `<div class="list-row${cc.spinning && i === cc.revealed - 1 ? " cc-drop" : ""}">
        <span class="cc-num">${i + 1}</span>${avatar(s, 40)}
        <p class="row-title grow">${esc(s.fullName)}</p>
      </div>`
    )
    .join("");
}

function ccPickStatus() {
  const cc = state.coldCall;
  const n = cc.list.length;
  return cc.spinning ? `Picking ${Math.min(cc.revealed + 1, n)} of ${n}…` : `${n} ${n === 1 ? "student" : "students"} called`;
}

/* ---------------- Screens ---------------- */

function homeScreen() {
  const keys = Object.keys(state.sections);
  const rows = keys
    .map((k) => {
      const s = state.sections[k];
      const cov = coverageOf(s);
      const done = isComplete(s);
      const behind = !done && isBehindPace(s);
      return `<button class="list-row" data-action="pickSection" data-arg="${k}">
        <span class="letter">${k}</span>
        <span class="grow">
          <span class="row-title">${esc(sectionDescription(s.label))}</span>
          <span class="row-sub">${s.roster.length} students${done ? ' &middot; <b class="done-word">Complete</b>' : behind ? ' &middot; <b class="behind-word">Behind pace</b>' : ""}</span>
          <span class="bar${done ? " done" : ""}"><span style="width:${cov}%"></span></span>
        </span>
        ${done
          ? `<span class="pct done" aria-label="Complete">${icon("check", 16, 3)}</span>`
          : `<span class="pct">${cov}%</span>`}
        ${icon("chevron", 18, 2.2, "chev")}
      </button>`;
    })
    .join("");

  return `${header(false)}
    <section class="hero">
      <div class="hero-copy">
        <h2 class="display">Pick a class to practice.</h2>
      </div>
      ${rotunda()}
    </section>
    ${(canSend() || canSendPhoto()) && !sendNoticeSeen() ? sendNotice() : ""}
    <div class="section-head"><h2 class="h2">Your classes</h2><span class="meta">${keys.length} sections</span></div>
    <div class="card list">${rows}</div>
    <button class="add-row" data-action="go" data-arg="addClass">${icon("plus", 18, 2.6)} Add a class</button>`;
}

function classScreen() {
  const section = activeSection();
  const ui = state.classUi;
  // Each row opens that student's card (see studentCard) on top of this page.
  const row = (s) => {
    const m = statusOf(s);
    return `<button class="list-row roster-row" data-action="openStudent" data-arg="${esc(s.id)}" aria-haspopup="dialog">
        <span class="av-wrap">${avatar(s, 48)}
          <span class="av-badge av-${m.cls}" title="${m.label}">${icon(m.icon, 11, 3)}</span>
        </span>
        <span class="grow">
          <span class="row-title">${esc(s.fullName)}</span>
          ${progressWord(s)}
        </span>
        ${icon("chevron", 18, 2.2, "chev")}
      </button>`;
  };
  const groups = rosterGroups(section);
  const ordered = [...groups.missed, ...groups.shaky, ...groups.fresh, ...groups.confident];
  const practiceMissed = groups.missed.length === 0
    ? ""
    : `<button class="btn btn-secondary btn-sm" data-action="practiceMissed" data-arg="${groups.missed.map((s) => s.id).join(",")}">Practice the ${groups.missed.length === 1 ? "missed name" : `${groups.missed.length} missed names`} ${icon("arrow", 16)}</button>`;

  return `${backLink("home", "All classes")}
    ${header(true)}
    <div class="page-title">
      <p class="eyebrow">Your class &middot; Section ${state.activeKey}</p>
      <h1 class="title">${esc(sectionDescription(section.label))}</h1>
    </div>
    ${progressCard(section)}
    <div class="stack">
      <button class="btn btn-primary" data-action="go" data-arg="sectionMenu">Practice these names ${icon("arrow", 18)}</button>
      <button class="btn btn-secondary" data-action="go" data-arg="coldCall">Random cold call</button>
    </div>
    <div class="section-head"><h2 class="h2">Class roster</h2><span class="meta">${section.roster.length} students</span></div>
    ${practiceMissed}
    <div class="card list roster-list">${ordered.map(row).join("")}</div>
    <div class="card canvas-card">
      <span class="icon-tile navy">${icon("cloud", 22)}</span>
      <span class="grow">
        <span class="row-title">Canvas roster</span>
        <span class="row-sub">${ui.syncing ? "Syncing…" : `Connected · ${section.roster.length} students · Synced ${esc(section.lastSync)}`}</span>
      </span>
      <button class="chip-btn" data-action="resync"${ui.syncing ? " disabled" : ""}>${ui.syncing ? "…" : `${icon("refresh", 14, 2.6)} Re-sync`}</button>
    </div>
    ${ui.uploaded
      ? '<p class="link ok">Roster file uploaded</p>'
      : '<button class="link" data-action="upload">Roster missing someone? Upload a file instead</button>'}`;
}

// A student's progress in a few words: "Missed 5×", "Missed 5× · 1 right", "Shaky · 1 right",
// "Not practiced", "Confident". One right in a row is halfway: the next right answer makes it Confident.
function progressWord(s) {
  const [cls, text] = !needsPractice(s) ? ["sure", "Confident"]
    : wasMissed(s) ? ["missed", `Missed ${s.missedCount}&times;${rightInARow(s) > 0 ? " &middot; 1 right" : ""}`]
    : s.status === "learning" ? ["shaky", "Shaky &middot; 1 right"]
    : ["new", "Not practiced"];
  return `<span class="row-sub status-word sw-${cls}">${text}</span>`;
}

// The student card that pops up over the class page when a name is tapped. Not a new screen: the
// page stays put behind it. Closes with ✕, a tap outside, or Esc.
function studentCard() {
  const id = state.classUi.openStudent;
  const s = id && activeSection().roster.find((x) => x.id === id);
  if (!s) return "";
  return `<div class="sheet-wrap">
      <button class="sheet-backdrop" data-action="closeStudent" aria-label="Close" tabindex="-1"></button>
      <div class="card student-card" role="dialog" aria-modal="true" aria-labelledby="student-card-name">
        <button class="sheet-close" data-action="closeStudent" aria-label="Close">${icon("x", 18, 2.6)}</button>
        ${avatar(s, 128)}
        <h2 class="student-card-name" id="student-card-name">${esc(s.fullName)}</h2>
        ${s.pronunciation ? `<p class="student-card-pron">“${esc(s.pronunciation)}”</p>` : ""}
        ${progressWord(s)}
        <button class="btn btn-primary" data-action="speak" data-arg="${esc(s.fullName)}">${icon("speaker", 18)} Hear it out loud</button>
      </div>
    </div>`;
}

// The roster split by progress. Often missed comes first, worst first; anyone missed and not yet
// confident is there, so a name appears in exactly one group.
function rosterGroups(section) {
  const missed = [], shaky = [], fresh = [], confident = [];
  for (const s of section.roster) {
    if (!needsPractice(s)) confident.push(s);
    else if (wasMissed(s)) missed.push(s);
    else if (s.status === "learning") shaky.push(s);
    else fresh.push(s);
  }
  missed.sort((a, b) => b.missedCount - a.missedCount);
  return { missed, shaky, fresh, confident };
}

// The class page's progress summary: how many names are confident, the week, and the pace.
function progressCard(section) {
  const total = section.roster.length;
  const confident = section.roster.filter((s) => !needsPractice(s)).length;
  const coverage = coverageOf(section);
  const done = isComplete(section);
  const expected = Math.round((state.week / TOTAL_WEEKS) * 100);
  const pace = done
    ? '<b class="done-word">Class complete</b>'
    : isBehindPace(section) ? '<b class="behind-word">Behind pace</b>'
    : coverage > expected + 5 ? '<b class="done-word">Ahead of pace</b>' : "On pace";
  return `<div class="card prog-card">
      ${ring(coverage, `${confident}/${total}`, 56, 7)}
      <span class="grow">
        <span class="row-title">${done ? `You know all ${total} names.` : `${confident} of ${total} names confident`}</span>
        <span class="row-sub">Week ${state.week} of ${TOTAL_WEEKS} &middot; ${pace}</span>
      </span>
    </div>`;
}

function sectionMenuScreen() {
  const section = activeSection();
  const coverage = coverageOf(section);
  const missedCount = section.roster.filter(wasMissed).length;
  const opt = (on, action, arg, label) =>
    `<button class="opt${on ? " on" : ""}" data-action="${action}" data-arg="${arg}" aria-pressed="${on}">${label}</button>`;
  const timers = [null, ...DURATIONS]
    .map((d) => opt(state.duration === d, "setDuration", d === null ? "none" : d, d === null ? "Untimed" : `${d} min`))
    .join("");

  return `${backLink("class", "Back to roster")}
    ${header(true)}
    <div class="card summary">
      <p class="eyebrow">Section ${state.activeKey}</p>
      <p class="summary-title">${esc(sectionDescription(section.label))}</p>
      <div class="summary-stats">
        <span><b>${section.roster.length}</b> students</span>
        <span><b>${coverage}%</b> confident</span>
        <span>Week <b>${state.week}</b> of ${TOTAL_WEEKS}</span>
      </div>
    </div>
    <p class="group-label">Which names</p>
    <div class="seg">
      ${opt(state.namesFilter === "all", "setFilter", "all", "All names")}
      ${opt(state.namesFilter === "missed", "setFilter", "missed", `Often missed (${missedCount})`)}
    </div>
    <p class="group-label">Mode</p>
    <div class="seg">
      <button class="opt tall${state.mode === "easy" ? " on" : ""}" data-action="setMode" data-arg="easy" aria-pressed="${state.mode === "easy"}">Easy Mode<small>Multiple choice</small></button>
      <button class="opt tall${state.mode === "hard" ? " on" : ""}" data-action="setMode" data-arg="hard" aria-pressed="${state.mode === "hard"}">Hard Mode<small>Pick the pronunciation</small></button>
    </div>
    <p class="group-label">Timer</p>
    <form class="fit" data-form="fit">
      <label class="fit-label" for="fit-minutes">Minutes until class</label>
      <input id="fit-minutes" inputmode="decimal" autocomplete="off" placeholder="e.g. 4" value="${esc(state.fit.minutes)}">
      <button class="chip-btn" type="submit">Fit my time</button>
    </form>
    ${state.fit.note ? `<p class="fit-note${state.fit.ok ? "" : " warn"}" role="status">${esc(state.fit.note)}</p>` : ""}
    <div class="seg">${timers}</div>
    <button class="btn btn-primary btn-lg" data-action="launch">Start practice ${icon("arrow", 20)}</button>`;
}

function coldCallScreen() {
  const section = activeSection();
  const cc = state.coldCall;
  const total = section.roster.length;
  const left = coldCallPool(state.activeKey).length;
  const calledSoFar = total - left;
  const max = coldCallMax(state.activeKey);
  const allCalled = !cc.replace && left === 0;
  const atMax = cc.count >= max;
  const note = cc.replace
    ? atMax ? `Up to ${COLD_CALL_MAX} names at a time.` : `Names can repeat (up to ${COLD_CALL_MAX}).`
    : allCalled
      ? "Everyone in this class has been called. Start over to put everyone back."
      : atMax
        ? left === total
          ? `With no replacement, each student can appear only once, so the most is ${max}.`
          : `Only ${left} ${left === 1 ? "student hasn't" : "students haven't"} been called yet. Start over to put everyone back.`
        : `Each student at most once (up to ${max}).`;
  const off = cc.spinning ? " disabled" : "";

  return `${backLink("class", "Back to roster")}
    ${header(true)}
    <div class="card summary">
      <p class="eyebrow">Random cold call &middot; Section ${state.activeKey}</p>
      <p class="summary-title">${esc(sectionDescription(section.label))}</p>
      <div class="summary-stats"><span><b>${section.roster.length}</b> students</span></div>
    </div>
    <p class="group-label">Picking</p>
    <div class="seg">
      <button class="opt tall${cc.replace ? "" : " on"}" data-action="coldCallMode" data-arg="once" aria-pressed="${!cc.replace}"${off}>No replacement<small>Each student once</small></button>
      <button class="opt tall${cc.replace ? " on" : ""}" data-action="coldCallMode" data-arg="repeat" aria-pressed="${cc.replace}"${off}>Replacement<small>Names can repeat</small></button>
    </div>
    <p class="group-label">How many students</p>
    <div class="stepper">
      <button class="step" data-action="coldCallStep" data-arg="-1" aria-label="Fewer"${cc.count <= 1 || cc.spinning ? " disabled" : ""}>&minus;</button>
      <span class="step-val" aria-live="polite">${cc.count}</span>
      <button class="step" data-action="coldCallStep" data-arg="1" aria-label="More"${atMax || cc.spinning ? " disabled" : ""}>+</button>
    </div>
    <p class="cc-note${atMax || allCalled ? " max" : ""}" role="status">${note}</p>
    ${cc.replace
      ? ""
      : `<div class="cc-called">
          <span>Called so far: <b>${calledSoFar}</b> of ${total}</span>
          ${calledSoFar > 0 ? `<button class="chip-btn" data-action="coldCallStartOver"${off}>Start over</button>` : ""}
        </div>`}
    <button class="btn btn-primary btn-lg" data-action="coldCallGenerate"${total === 0 || allCalled || cc.spinning ? " disabled" : ""}>Cold call</button>`;
}

// The cold call picking page: face circles float and pulse, then one at a time a circle swells, pops, and the
// name drops into the list below. coldCallRun in app.js drives the animation.
function coldCallPickScreen() {
  const cc = state.coldCall;
  const n = cc.bubbles.length;
  const size = n <= 6 ? 76 : n <= 12 ? 62 : 50;
  const elapsed = (Date.now() - cc.floatStart) / 1000;
  const bubbles = cc.bubbles
    .filter((b) => cc.replace || !cc.popped.includes(b.student.id))
    .map((b) => ccBubble(b, size, elapsed))
    .join("");
  const more = cc.replace || coldCallPool(state.activeKey).length > 0;
  return `${backLink("coldCall", "Back to cold call")}
    <p class="eyebrow cc-pick-eyebrow">Random cold call &middot; Section ${state.activeKey}</p>
    <p id="cc-status" class="cc-pick-status" role="status">${ccPickStatus()}</p>
    <div class="cc-field" aria-hidden="true">${bubbles}</div>
    <div id="cc-picked" class="card list cc-list">${ccPickedRows()}</div>
    ${cc.spinning
      ? ""
      : `${more ? "" : '<p class="cc-note">Everyone in this class has been called. Start over on the cold call page to put everyone back.</p>'}
        <div class="cc-pick-actions">
          <button class="btn btn-secondary" data-action="go" data-arg="coldCall">Done</button>
          <button class="btn btn-primary" data-action="coldCallGenerate"${more ? "" : " disabled"}>Pick again ${icon("refresh", 18)}</button>
        </div>`}`;
}

function practiceScreen() {
  const section = activeSection();
  const p = state.practice;
  const q = p.question.student;
  const answered = p.picked !== null;
  const answeredCorrectly = answered && p.question.options[p.picked].isCorrect;
  const acingEasy = state.mode === "easy" && p.score.total >= 3 && p.score.correct / p.score.total >= 0.9;

  // No logo or back link here: both lead out of practice, so "End practice" is the only way out.
  let html = `<div class="card session-card">
      <p class="eyebrow">${state.mode === "easy" ? "Easy mode" : "Hard mode"} &middot; Section ${state.activeKey}${state.focusQueue && state.focusQueue.length > 0 ? " &middot; Missed only" : ""}</p>
      <p class="session-title">${esc(sectionDescription(section.label))}</p>`;
  if (!p.ended) {
    html += `<div class="session-stats">
        <span>Class size<b>${section.roster.length}</b></span>
        <span class="grow">This session<b class="${p.score.total ? "" : "dim"}">${p.score.correct}/${p.score.total}</b></span>
        ${p.duration !== null
          ? `<span id="timer" class="timer${p.secondsLeft <= 10 ? " low" : ""}">${icon("clock", 17)} <span id="timer-text">${formatTime(p.secondsLeft)} left</span></span>`
          : ""}
      </div>`;
    if (p.duration !== null) {
      html += `<div class="track"><span id="track-fill" style="width:${(1 - p.secondsLeft / (p.duration * 60)) * 100}%"></span></div>`;
    }
  }
  html += `</div>`;

  if (p.ended) {
    html += recapView(section, p, acingEasy);
  } else if (p.justCompleted) {
    // The answer that finished the class: one big card in place of the question, so it can't be missed.
    return `${html}<div class="card done-card" role="status">
        <span class="done-ico">${icon("check", 30, 3)}</span>
        <h2 class="done-title">Class complete!</h2>
        <p class="done-sub">You know all ${section.roster.length} names in ${esc(sectionDescription(section.label))}.</p>
      </div>
      <div class="btn-row">
        <button class="btn btn-secondary" data-action="endPractice">End practice</button>
        <button class="btn btn-primary" data-action="next">Keep going ${icon("arrow", 18)}</button>
      </div>`;
  } else {
    if (acingEasy && p.duration === null) {
      html += hardModeNudge(`${p.score.correct}/${p.score.total} and counting!`);
    }
    html += `<div class="card question">
        ${q.photo
          ? `<img class="q-initials q-photo" src="${esc(q.photo)}" alt="A student's photo">`
          : `<div class="q-initials" aria-label="Student initials">${esc(initials(q.first, q.last))}</div>`}
        <p class="eyebrow center">${state.mode === "easy" ? "Who is this?" : "How do you say their name?"}</p>
        <h2 class="prompt">${state.mode === "easy" ? "Choose the name." : "Pick the pronunciation."}</h2>
      </div>`;

    const buttons = p.question.options
      .map((opt, i) => {
        let cls = "";
        if (answered && i === p.picked) cls = opt.isCorrect ? " correct" : " wrong";
        else if (answered && opt.isCorrect) cls = " correct";
        return `<button class="answer${state.mode === "hard" ? " phon" : ""}${cls}" data-action="answer" data-arg="${i}"${answered ? " disabled" : ""}>${esc(opt.text)}</button>`;
      })
      .join("");
    html += `<div class="answers${state.mode === "hard" ? " col" : ""}">${buttons}</div>`;

    if (answered) {
      html += `<div class="feedback ${answeredCorrectly ? "good" : "bad"}" role="status">
          <span class="fb-ico">${icon(answeredCorrectly ? "check" : "x", 18, 2.8)}</span>
          <div>
            <p class="fb-title">${answeredCorrectly ? `Nice, that's ${esc(q.first)}.` : `Missed. That's ${esc(q.fullName)}.`}</p>
          </div>
        </div>`;
    }
    if (state.mode === "hard" && answered) {
      html += `<button class="card hear" data-action="speak" data-arg="${esc(q.fullName)}">
          <span class="play">${icon("play", 24)}</span>
          <span class="grow">
            <span class="hear-label">Hear how to say it</span>
            <span class="hear-phon">${esc(correctPhonetic(q))}</span>
          </span>
        </button>`;
    }
    if (answered) {
      // Side by side after answering, so the whole question fits on one screen.
      return `${html}<div class="btn-row">
          <button class="btn btn-secondary" data-action="endPractice">End practice</button>
          <button class="btn btn-primary" data-action="next">Next name ${icon("arrow", 18)}</button>
        </div>`;
    }
  }

  // The recap has its own "Back to roster" button.
  if (!p.ended) html += `<button class="btn btn-secondary" data-action="endPractice">End practice</button>`;
  return html;
}

// Shown once on Today: tells the tester what the app sends, and (when set up) offers the session photo.
// This card is the photo's consent, so taking the photo from here opens the camera straight away.
function sendNotice() {
  const photo = canSendPhoto();
  const parts = [];
  if (canSend()) parts.push("This test version sends anonymous usage to the Guess hoo team — what you tap and how long it takes, never student names. You can turn that off in Moderator controls.");
  if (photo) parts.push("We'd also like to take a photo of <b>you</b>, so the team remembers who we tested. The photo is not anonymous, and is never of a student. Take one?");
  return `<div class="nudge${photo ? " nudge-consent" : ""}" role="status">
    <div class="grow"><p class="nudge-title">Before you start</p><p class="nudge-sub">${parts.join(" ")}</p></div>
    ${photo
      ? `<div class="consent-actions"><button type="button" class="chip-btn" data-action="declinePhotoWithGag">No</button><button type="button" class="chip-btn solid" data-action="photoFromNotice">Yes</button></div>`
      : `<button type="button" class="chip-btn solid" data-action="dismissSendNotice">OK</button>`}
  </div>`;
}

function hardModeNudge(title) {
  return `<div class="nudge">
    <div class="grow"><p class="nudge-title">${title}</p><p class="nudge-sub">Ready to try Hard Mode?</p></div>
    <button class="chip-btn solid" data-action="tryHard">Try it</button>
  </div>`;
}

function recapView(section, p, acingEasy) {
  const newlyConfident = p.startStatuses
    ? section.roster.filter((s) => p.startStatuses[s.id] !== "confident" && s.status === "confident").length
    : 0;
  const stillShaky = section.roster.filter(needsPractice).sort((a, b) => b.missedCount - a.missedCount);

  let html = `<section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">Session recap</p>
        <h2 class="display">${p.duration === null ? "Practice done." : `${p.duration} minute${p.duration === 1 ? "" : "s"} well spent.`}</h2>
        <p class="lede">${newlyConfident} ${newlyConfident === 1 ? "name" : "names"} went from shaky to confident.${stillShaky.length > 0 ? ` ${stillShaky.length} still worth a glance.` : ""}</p>
      </div>
      ${rotunda()}
    </section>
    <div class="card stat-split" style="margin-bottom:14px">
      <div class="split-cell">
        <p class="big-num">${newlyConfident}</p>
        <p class="split-label">newly confident</p>
        ${pill("sure", "check", `Score ${p.score.correct}/${p.score.total}`)}
      </div>
      <div class="split-cell">
        <p class="split-cap">Roster confidence</p>
        ${ring(coverageOf(section))}
        <p class="split-note">Names you're confident about</p>
      </div>
    </div>`;

  if (acingEasy) html += hardModeNudge("Acing Easy Mode!");

  if (stillShaky.length > 0) {
    const rows = stillShaky
      .slice(0, 5)
      .map(
        (s) => `<div class="list-row">${avatar(s, 44)}
          <div class="grow"><p class="row-title">${esc(s.fullName)}</p>${s.pronunciation ? `<p class="pron">“${esc(s.pronunciation)}”</p>` : ""}</div>
          ${statusPill(s)}
        </div>`
      )
      .join("");
    html += `<div class="section-head" style="margin-top:8px"><h2 class="h2">Still worth a glance</h2></div>
      <div class="card list" style="margin-bottom:16px">${rows}${stillShaky.length > 5 ? `<p class="more">+${stillShaky.length - 5} more</p>` : ""}</div>`;
  }

  html += `<div class="stack" style="margin-bottom:10px">
      <button class="btn btn-primary" data-action="goAgain">${p.duration === null ? "Keep going" : "Go again"} ${icon("arrow", 18)}</button>
      ${p.duration === null ? "" : '<button class="btn btn-secondary" data-action="untimed">Untimed practice</button>'}
      <button class="btn btn-secondary" data-action="go" data-arg="class">Back to roster</button>
    </div>`;
  return html;
}

// A Canvas course counts as added once one of the sections came from it.
function isCourseAdded(id) {
  return Object.values(state.sections).some((s) => s.courseId === id);
}

function firstOpenCourse() {
  const course = CANVAS_COURSES.find((c) => !isCourseAdded(c.id));
  return course ? course.id : null;
}

function courseList() {
  const { picked, query } = state.addClass;
  return CANVAS_COURSES.filter((c) => c.name.toLowerCase().includes(query.toLowerCase()))
    .map((c) => {
      const added = isCourseAdded(c.id);
      const on = !added && picked === c.id;
      return `<button class="course${on ? " on" : ""}" data-action="pickCourse" data-arg="${c.id}" aria-pressed="${on}"${added ? ' disabled style="opacity:.55"' : ""}>
        <span class="grow"><span class="row-title">${esc(c.name)}</span><span class="row-sub">${added ? "Already added" : `${c.size} students`}</span></span>
        <span class="radio">${on ? icon("check", 14, 3) : ""}</span>
      </button>`;
    })
    .join("");
}

function addClassScreen() {
  return `${backLink("home", "Back")}
    <div class="page-title" style="margin-top:16px">
      <p class="eyebrow">Canvas import</p>
      <h1 class="title">Add a class</h1>
      <p class="lede">Choose a course from Canvas to import its roster.</p>
    </div>
    <label class="search">${icon("search", 20)}
      <input id="course-search" value="${esc(state.addClass.query)}" placeholder="Search your Canvas courses">
    </label>
    <div id="course-list">${courseList()}</div>
    <p class="link" style="margin:6px 0 18px">Canvas not working? Upload a roster file instead</p>
    ${firstOpenCourse()
      ? `<button class="btn btn-primary" data-action="importCourse">Import course ${icon("arrow", 18)}</button>`
      : '<p class="empty" style="text-align:center">All your Canvas courses are already added.</p>'}`;
}

// "Ask about Guess hoo?": the moderator types a question someone asked about the product, and gets a
// short plain-language answer from the ask agent (storage.js askAgent).
function askSection() {
  const ask = state.ask;
  if (!ask.open) {
    return `<p class="mod-label">Ask about Guess hoo?</p>
      <button class="mod-reset" data-action="toggleAsk">Ask a question</button>`;
  }
  const lang = askLang();
  return `<p class="mod-label">Ask about Guess hoo?</p>
    <div class="ask-lang" role="group" aria-label="Answer language">
      <button type="button" data-action="setAskLang" data-arg="en" aria-pressed="${lang === "en"}">English</button>
      <button type="button" data-action="setAskLang" data-arg="es" aria-pressed="${lang === "es"}">Español</button>
    </div>
    <form data-form="ask" class="ask-form">
      <textarea id="ask-question" rows="3" maxlength="${ASK_MAX_CHARS}" placeholder="e.g. How does the app pick which name comes next?" aria-label="Your question"${ask.busy ? " disabled" : ""}>${esc(ask.question)}</textarea>
      <button class="mod-reset" type="submit"${ask.busy ? " disabled" : ""}>${ask.busy ? "Looking that up…" : "Ask"}</button>
    </form>
    ${ask.answer ? `<p id="ask-result" class="ask-answer" role="status">${esc(ask.answer)}</p>` : ""}
    ${ask.error ? `<p id="ask-result" class="mod-note warn" role="status">${esc(ask.error)}</p>` : ""}
    <p class="mod-note">Questions go to Claude. Don't type student info.</p>
    <button class="mod-reset" data-action="toggleAsk">Close</button>`;
}

function moderatorPanel() {
  // Shown on the collapsed toggle too, so a moderator sees it before the session, without opening the panel.
  // ("Moderator · logging off" is the longest label that fits on one line in the 180px phone panel.)
  const loggingOff = !canLog();
  const events = loadEvents();
  const errors = events.filter((e) => e.event === "error").length;
  const logCount = `${events.length} events${errors ? `, ${errors} error${errors === 1 ? "" : "s"}` : ""}`;
  return `<div class="mod${state.modOpen && state.ask.open ? " wide" : ""}">
    <button class="mod-toggle${loggingOff ? " warn" : ""}" data-action="toggleMod" aria-expanded="${state.modOpen}">${state.modOpen ? "Hide moderator controls ▴" : loggingOff ? "Moderator · logging off ▾" : "Moderator controls ▾"}</button>
    ${state.modOpen
      ? `<div class="mod-body">
          <label>Current week: <b id="week-num" style="color:var(--ink)">${state.week}</b> of ${TOTAL_WEEKS}
            <input id="week-slider" type="range" min="1" max="${TOTAL_WEEKS}" value="${state.week}" step="1">
          </label>
          <button class="mod-reset" data-action="reset">Reset all progress</button>
          <p class="mod-label">Session log</p>
          ${loggingOff
            ? '<p class="mod-note warn" role="status">Logging is off in this browser, so nothing from this session will be saved. Open the app in a normal (not private) window, or allow this site to store data.</p>'
            : ""}
          <button class="mod-reset mod-log" data-action="exportLog">Export log (${logCount})</button>
          ${state.confirmClear
            ? `<p class="mod-note">Not exported since the last event. Export first?</p>
               <button class="mod-reset" data-action="exportThenClear">Export, then clear</button>
               <button class="mod-reset" data-action="clearLog" data-arg="anyway">Clear without exporting</button>
               <button class="mod-reset" data-action="cancelClear">Cancel</button>`
            : '<button class="mod-reset" data-action="clearLog">Clear log</button>'}
          ${canSend()
            ? `<button class="mod-reset" data-action="toggleSending" aria-pressed="${isSending()}">Send anonymous usage: ${isSending() ? "On" : "Off"}</button>
               <p class="mod-note">${isSending() ? "Events go to the team's Sheet, without student names." : "Nothing leaves this phone."}</p>`
            : ""}
          ${state.modMessage ? `<p class="mod-note">${esc(state.modMessage)}</p>` : ""}
          ${canAsk() ? askSection() : ""}
        </div>`
      : ""}
  </div>`;
}
