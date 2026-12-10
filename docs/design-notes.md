# Guess hoo? Design notes

Team NameParker: Aidan, Zander, Ximena, Colin, Ashby. Live app: https://aidanporges-blip.github.io/NameParker/

These notes pull together the product intent, how the app is built, and how changes reach users. They follow the order the course auditor uses. Sources: the product brief (`Product Brief/…Guess_hoo_Product_Brief To Date.docx.pdf`), `Product Brief/stories.md`, the product charter, the team's usability testing notes, the code, and the pull request write-ups in `docs/pull-requests/`. Where something has not been decided or measured yet, it says so.

A note on names: **Guess hoo?** is the product. **NameParker** (or Name Parker) is the team and the repository. The early charter describes a "web application that uses AI" with live Canvas import; the product as built is a **mobile web app** (it runs in a phone browser) with **simulated** Canvas data, and the practice itself uses no AI. The one AI feature is the "Ask about Guess hoo?" agent in Moderator controls (C2, C3), which we added so the team could get answers about the app while running tests with users. An AI practice coach for professors is a good fit (hypothesis 2), but we chose not to build it fully in this version; we are testing it by hand first (A1). We still wanted to experiment with integrating AI, and the moderator panel let us do that without changing the professor's drill.

---

## A. Design intent

### A1. The experiment

**What we are finding out.** Whether instructors who teach more than two classes will use one- to five-minute, targeted practice sessions often enough to actually learn names faster, and whether that is worth a department supporting. The brief states three testable hypotheses.

Most early product bets miss, so each one has a line in the sand, set before testing, and a decision we take if it misses. A miss tells us what to change next; it does not mean the project failed.

| Hypothesis | How we test it | Line in the sand, and if it misses |
|---|---|---|
| If instructors with more than two classes get a roster-ready prototype, at least 40% will finish setup and start three practice rounds in the first week. | Concierge onboarding with the live prototype and sample rosters. | 40% activation, and 50% of activated users completing three rounds. **If it misses:** setup is the blocker, so we simplify onboarding (a ready sample roster on first open, fewer steps) and retest before adding features. |
| If a coach proposes a section-specific session in the ten minutes before class, more instructors will practice than with a fixed calendar reminder. | Wizard of Oz: a team member sends the tailored recommendation; the control group gets a plain reminder. | At least a 15% relative lift, with no more than one wrong-section round per 100. **If it misses:** we don't build the coach; a plain reminder is cheaper, and the effort goes into the drill itself. |
| If missed names come back inside a short round, recall of those names improves over two weeks versus plain roster review. | The adaptive prototype versus a static photo roster. | At least a 20 percentage-point improvement. **If it misses:** we try spacing misses further apart (next session, not within two questions) before claiming the app beats a photo roster. |

**Assumptions underneath them,** and how we check each:

| Assumption | How we check it | Where it stands |
|---|---|---|
| Instructors feel the problem (misnaming students is embarrassing and costs participation). | At onboarding, ask: "In the last two weeks, did you avoid using a student's name or get one wrong?" At least half say yes. | Not measured yet. |
| They have short gaps before class. | Ask for their class times at onboarding; the session log shows whether rounds start in the 15 minutes before a class. At least half do. | Not measured yet; the session log can show it. |
| They will practice on a phone in those gaps. | In usability sessions, watch whether testers finish a round one-handed while walking. | Partly: testers did, but would not type names (see A4), so typing was removed. |
| The roster with photos is easy to get (from Canvas). | Ask three instructors to open their Canvas roster with photos and time it. Under five minutes each. | Not checked yet; the prototype uses fake Canvas data. |

**Terms:** *concierge* means a team member does the onboarding by hand. *Wizard of Oz* means a person does, behind the scenes, what the software would do, so the idea can be tested before it is built. *OEC* (overall evaluation criterion) is the one ratio that says whether a story is working. *Line in the sand* is the result we commit to before testing.

**Why an app, and not something cheaper.** The cheap alternatives are the LMS photo roster, paper or Quizlet flashcards, and memory. None of them can do the three things the hypotheses depend on:
- **Practice the names most at risk first**: missed names come back within two questions, and Confident students drop out of the set.
- **Know when you are done**: per-class coverage ("5 of 6 names confident", "Class complete").
- **Fit the time you have**: a 1-, 5- or 10-minute round chosen from "I have 4 minutes".

Those only work if the tool records each answer, which is why a working app is the vehicle. Where something cheaper can answer the question, we use it first: the coach hypothesis is tested with a Wizard-of-Oz concierge (a person sending messages) before anything is built.

**Early-user voices** (from our own usability sessions with professors; see A4):
- "Why did it forget my 'often missed' setting?" (the filter reset every time).
- Nobody wanted to type a full name on a phone while walking to class.
- "How do you actually say it?" The first thing a tester wanted after missing a name was to hear it.

### A2. Persona, job to be done, situation

**Persona: Pascal the Professor**, in a specific moment: walking to Section T with about four minutes, a bag on one shoulder, phone in one hand. He can confidently name only part of the roster.

**Job to be done:** when I am about to interact with a class, help me recall each student's name confidently enough to use it without hesitating, so students feel seen and I can call on them directly. This is a need, not a solution.

**Current alternatives:** scanning the LMS photo roster, asking students again, relying on where people sit, making his own flashcards, or avoiding using names.

### A3. Goals and user stories

Full stories with Given-When-Then scenarios, including non-happy paths, are in [`Product Brief/stories.md`](../Product%20Brief/stories.md). The key ones and their OECs (overall evaluation criteria, from the brief):

| Story (short) | OEC | Built in |
|---|---|---|
| Epic: one short drill on the section I'm about to teach, so I walk in knowing the faces I was least sure of | Correct-section starts / all session starts | Core app |
| Identify the section I'm about to teach | First rounds started on the section the moderator named / sessions started | Core app |
| Choose a duration that fits my time | Rounds completed within the stated window / rounds started | PR #4, #5 (Fit my time) |
| Answer a name from a face | Faces answered within 10 seconds / faces shown | Core app |
| A missed name comes back | Previously missed names later correct / previously missed names resurfaced | Story 4 fix |
| Know how much time is left | Rounds ended on time / timed rounds started | Core app |
| Section-specific readback | Rounds after which the professor names the still-shaky students when asked / completed rounds | PR #2 |
| A clear sign when I know every name | Instructors who end practice on that class within 30 seconds of "Class complete" / instructors reaching 100% | PR #1, #6 |
| Random cold call in class | Professors who generate a cold-call list in a week / active professors | PR #8 |

Every OEC above is something we can see: in the exported session log (round starts and ends, answers with their timing, the section), or by a moderator watching a session (which section the professor meant, whether they can say who is still shaky). Each key story has a happy-path scenario and at least one "goes wrong" scenario in `stories.md` (for example: under a minute before class, the only shaky student missed, 199 of 200 Confident, everyone already cold called). Scenarios that are not built yet are marked there. The story statements describe the need, not a solution; the coach story is tested by hand first (A1, hypothesis 2).

### A4. Testing with users

**What we did.** Short sessions with three professors in the "walking to class" situation: a couple of minutes, one hand, not looking closely at the screen. These sessions used an earlier prototype, before the current code.

**Hard Mode, then and now.** In that prototype, Hard Mode showed a face and asked the professor to type the student's full name. Testers didn't want to type on a phone while walking, so we rebuilt Hard Mode as a choice between the right pronunciation and a common mistake. **The rebuilt Hard Mode has not been tested with users yet;** it is first on the list for the next round, together with the "Class complete!" card, which came from our own phone test.

**What surprised us, and what we changed:**

| Observation | Change |
|---|---|
| The "often missed" filter reset to "All names" whenever a tester switched sections, which confused them. | The filter now stays as the user left it (saved on the device). |
| There was no end to a session; testers kept going with no sense of done. | A 1-, 5- or 10-minute timer with a recap: score, names that went from Shaky to Confident, and who is still Shaky. |
| Nobody wanted to type a full name on a phone while walking. | Hard Mode rebuilt: pick between the right pronunciation and a common mistake, no typing. Not yet retested with users. |
| After a miss, the first thing testers wanted was to hear the name. | "Hear how to say it" after answering in Hard Mode, and a speaker button on every roster row, read the name aloud. |
| The practice screen was a stack of boxes, pushing Next off screen mid-answer. | Trimmed so the question, answers and Next fit on one phone screen, with navigation hidden during practice. |
| (Our own phone test) the "done" moment was easy to miss: one line that vanished on the next tap. | A full "Class complete!" card and a Complete mark on the home screen (PR #6). |

**Open question we are still weighing:** how much one or two sessions should change the product. Strong signals (typing on a phone while walking) clearly justify a change; others may be one person's edge case. Next round: retest the changes on more professors before adding features.

**Caveat:** the "common mistake" pronunciations were written by the team for the fake roster, not taken from real usage. In a real product the student or professor would supply the correct pronunciation.

---

## B. Unpacking

### B1. Key MVC components

All of the UX sits in **one MVC**, in four plain JavaScript files loaded by `index.html` in this order (`data.js`, `storage.js`, `views.js`, `app.js`):

| Part | File | What it does |
|---|---|---|
| **Model** | `data.js` | The fake classes and students (`initialSections()`), the student record (`makeStudent()`), starting progress for the demo (`seedProgress()`), and the fake Canvas courses (`CANVAS_COURSES`, `canvasRoster()`). |
| **Persistence** | `storage.js` | The only place the app saves or loads: progress (`loadProgress()`, `saveProgress()`, `clearProgress()`) and the session log (`logEvent()`, `loadEvents()`, `exportEvents()`, `clearEvents()`). Today it uses the browser's local storage; swapping in a real database would change only this file. It is also the only place that sends anything off the device: an anonymous copy of the session log, to the team's Google Sheet (see C3). |
| **Controller** | `app.js` | The app `state`, the rules (`needsPractice`, `wasMissed`, `isComplete`, `coverageOf`, `isBehindPace`), the practice engine (`startPractice`, `chooseStudent`, `buildOptions`, `answer`, `nextQuestion`), and one `ACTIONS` table that every button calls (25 actions, such as `answer`, `launch`, `coldCallGenerate`). |
| **Views** | `views.js` | Seven screen functions (`homeScreen`, `classScreen`, `sectionMenuScreen`, `practiceScreen`, `addClassScreen`, `coldCallScreen`, `coldCallPickScreen`), the student card that pops up over the class page (`studentCard`), the moderator panel, and the small pieces they share (icons, pills, the coverage ring, the cold call's floating face circles). Each returns HTML for the current state and changes nothing; `render()` in `app.js` draws it. |

**How a tap flows:** the button's `data-action` → the matching `ACTIONS` entry → it updates `state` (often through a rule or the practice engine) → `saveProgress()` if saved data changed → `render()` redraws the screen. `render()` only draws; it never saves.

**Integration points** (outside this MVC): browser storage through `storage.js`; the browser's speech engine for "Hear it"; and Canvas, which is **simulated** (see C3).

### B2. Key UIs and comparables

**Context:** a phone, one hand, a few minutes, half-attention, often in a hallway. The UIs are built for a 375-pixel-wide screen: big tap targets, the practice question and buttons fit on one screen without scrolling, and navigation is hidden during practice so a stray tap can't end the round.

**Key UIs:**
1. **Home (Today):** classes with coverage; finished classes marked Complete with a green check, and classes behind pace marked "Behind pace".
2. **Class:** a progress summary ("3 of 12 names confident", the week and the pace), Practice these names, Random cold call, and the roster as one list, most missed first, each name with "Missed 5×", "Shaky · 1 right", "Not practiced" or "Confident". Tapping a name pops up a card with the face, name, phonetic spelling and "Hear it out loud". (This replaced a separate Progress page and a tab bar; see D1.)
3. **Practice setup:** all names or often missed; Easy or Hard Mode; "Minutes until class" (Fit my time) or Untimed / 1 / 5 / 10.
4. **Practice:** face (initials in the prototype), four names or two pronunciations, instant feedback, the timer, and the "Class complete!" card.
5. **Random cold call:** a setup page (no replacement or replacement, how many), then a picking page where the students float as face circles, tease, and the chosen one swells, pops, and drops its name into a list.

**Comparables, affordance by affordance:**

| Affordance | Quizlet | Duolingo | Anki | Guess hoo? |
|---|---|---|---|---|
| Start practicing fast | Pick a set, then a mode | One big "Start" button | Open a deck, tap Study Now | Class → Practice these names → Start |
| Short, bounded sessions | Untimed by default | Short lessons | A daily card limit, not a time limit | 1/5/10-minute rounds, or fit to "I have 4 minutes" |
| Focus on weak items | "Learn" mode repeats misses | Reviews weak words | Spaced repetition: a missed card comes back within minutes, a known one days later | Missed names return within two questions; Confident students drop out |
| Immediate feedback | Right/wrong per card | Right/wrong with sound | You flip the card and grade yourself | Right/wrong with the correct name and its pronunciation |
| Progress you can read | Mastery per set | Streaks and XP | Cards due and review statistics | Coverage per class, pace by week, a clear Complete |
| What to take | Practice modes, visible progress | One obvious next action, fast feedback | Spacing reviews by how well each item is known | All of these |
| What not to take | Building or browsing study sets first | Streak pressure that trivializes student identity | Grading yourself, and building your own deck first | (We avoid them) |
| Knows what's next | No | No | No | Not yet: the planned coach would use the calendar |

Anki replaced Google Calendar as the third comparable: Calendar shared only one affordance (knowing the next class), which the planned coach would get from the calendar itself (see C3), while Anki is the closest tool to what instructors who make their own flashcards use today.

### B3. Model entities

| Entity | Fields | Relationships | Stored? |
|---|---|---|---|
| **Section** (a class) | `label` ("Section D: Research Seminar"), `canvasSynced`, `lastSync`, optional `courseId` for imported courses | **has many** Students (`roster`) | Yes |
| **Student** | `id`, `first`, `last`, `fullName`, `pronunciation`, `mistakePronunciation`, `status` (new → learning → confident), `missedCount`, `rightInARow` (right answers since the last miss) | **belongs to** one Section | Yes |
| **Canvas course** (fake) | `id`, `name`, `size`, `offset` | **creates** a Section and its Students when imported | No (built into `data.js`) |
| **Practice round** | the current question and answer options, score, timer, the re-ask list, questions asked, whether it just completed the class | **is about** one Section | No (memory only) |
| **Cold call list** | per Section: students already called with no replacement | **belongs to** one Section | No (memory only) |
| **Settings** | active class, week, mode, timer length, names filter | | Yes |
| **Log event** (session log) | `timestamp`, `event` (round_start, first_face, answer, class_complete, round_end, cold_call, error), `round`, `section`, and per event: `student_id`, `student_name`, `result`, `ms`, `reason`, `score`, `message`, `where` | **is about** one Section and, for answers, one Student; many events **make up** one Practice round | Yes (separately, under `guess-hoo-log-v1`) |

Status words in the UI map to the stored values: Not practiced (New) = `new`, Shaky = `learning`, Confident = `confident`. Until 6 December the UI called Confident "Sure"; testers found "names sure" vague.

**How it's stored:** `storage.js` saves exactly these fields as one JSON entry in the browser's local storage, under `guess-hoo-progress-v1`: `sections`, `activeKey`, `week`, `mode`, `duration`, `namesFilter`. Everything else is rebuilt on load. Data stays on that device and that browser only. The session log is saved separately, under `guess-hoo-log-v1`: up to 5,000 timestamped events (round start, first face, answer, round end), which Reset all progress does not clear.

### B4. Big-hitter algorithms

**1. Choosing the next student** (`chooseStudent`; epic story and story 4)
- Main case: pick at random from students who aren't Confident yet.
- A missed student is put on a "re-ask" list, due two questions later. If someone is due, they come next.
- Edge cases handled: only one Shaky student left (asked straight away, even if just missed); everyone Confident (picks from the whole class); "often missed only" rounds (only those students).
- Tested: `tests/story4.test.js` (500 rounds: a missed name comes back within two questions every time).

**2. "Class complete"** (`isComplete`; the class-complete story)
- Main case: complete when every student in the class is Confident.
- Edge cases handled: 199 of 200 Confident is **not** complete (the rule checks the students directly; found in review on PR #1), and the coverage percentage rounds down, so it shows 99% rather than 100% (fixed after the course audit pointed out that the home and Progress screens could show 100% while the class wasn't complete); an empty class is never complete; a class that slips back stops showing Complete.
- Tested: `tests/unit/class-complete.test.js`, `tests/integration/class-complete.test.js`, `tests/system/class-complete.spec.js`.

**3. When a name counts as Confident** (`answer` and `rightInARow`; drives Class complete and the "missed names later correct" OEC)
- Main case: a name becomes Confident after **two right answers in a row**. Any miss makes it Shaky, adds one to its miss count, and starts the count again.

| Before | Answer | After |
|---|---|---|
| New | right | Shaky, 1 right in a row |
| Shaky, 1 right in a row | right | Confident |
| Shaky, just missed (0 in a row) | right | Shaky, 1 right in a row: **not** Confident yet |
| Any status | wrong | Shaky, 0 in a row, miss count +1 |

- Why: a four-option Easy Mode question is right 25% of the time by guessing. Until 6 December a missed name became Confident after one right answer, so one lucky guess could take it out of rotation and complete the class. The course audit (B4) asked about this; the "previously missed names later correct" OEC and the recall hypothesis only mean something if Confident means the professor really knows the name.
- Edge cases handled: progress saved before the count existed has no `rightInARow`, so a Shaky name never missed counts as right once and a missed one as zero; nobody's status changes on load. A Confident name answered right stays Confident. The roster shows a missed name that is halfway back as "Missed 5× · 1 right".
- Not yet tested with users: whether two in a row is the right bar (versus three, or spacing the second answer across days).
- Tested: `tests/unit/confident-rule.test.js` (each row of the table, a lucky guess not completing the class, and old saved progress).

**4. Fit my time** (`fitDuration`; story 2)
- Main case: the longest round (1, 5 or 10 minutes) that fits the minutes typed. "4" picks 1 minute and says 5 would run past the bell.
- Edge cases handled: less than a minute switches to Untimed with an explanation; more than 10 picks 10; "4.5", ".5" and "0,5" (comma decimals on some phone keyboards) are accepted; anything that isn't a number shows "Type your minutes as a number".

**5. Random cold call** (`coldCallList`, `coldCallPool`; cold call story)
- No replacement: shuffle the students in this class who haven't been called yet and take the number asked for, so nobody is called twice until everyone has been. Each class keeps its own list.
- Replacement: separate random picks from the whole class, so names can repeat.
- Edge cases handled: asking for more than are left (capped, with the reason shown); everyone called (Cold call and Pick again are disabled until Start over); one student left; leaving the picking page mid-round (only the names actually shown count as called); "reduce motion" phones skip the floating and popping; big classes show at most 20 circles, always including the students being picked.
- Tested: `tests/coldcall.test.js` (1,000-list checks for fairness and limits; generating never changes progress).

**6. Pace** (`isBehindPace`; progress story)
- Coverage is compared with how far through the 15-week term we are; more than 5 points behind shows "Behind pace".
- Edge case handled: a class nobody has practiced yet (no name answered) gets no pace verdict. Today shows no "Behind pace" for it, and its class page says "Not started" (`isStarted`). Before 10 December every untouched class showed "Behind pace" from the first load, which the course audit pointed out could teach people to ignore it.
- Tested: `tests/unit/navigation.test.js` (an untouched class is Not started even in week 10; one answered name starts it; a started class behind pace says so).
- Not handled yet: the week is set by hand in Moderator controls, not from a real calendar.

---

## C. Effectuating alternatives

### C1. Stack choices

**Choice:** plain HTML, CSS and JavaScript, with no framework and no build step, hosted on GitHub Pages.

| Criterion | Rationale |
|---|---|
| **Rapid experimentation** | No build step: edit, push, and the change is live in about a minute. Every teammate can open `index.html` and change it. It runs in any phone browser, so testers need only a link, with no app store or install. |
| **Cointegration with an existing portfolio** | Instructors already live in Canvas and a phone browser. A web app is the natural shape for a Canvas integration later (Canvas apps are web apps). |
| **Extension of existing UXs / MVC** | We are not extending an existing product, so there was no existing MVC to inherit. The app is one small MVC (see B1) that could later move into a framework if it grows. |

**Standard versus bespoke:** we use the browser's standard pieces (buttons, forms, local storage, the speech API, SVG). The screens and components are **bespoke**: the practice card, coverage ring, timer track, number stepper and the cold call's floating face circles (CSS animation) are all custom, because they are the experience we are testing.

### C2. Third-party packages and APIs

| Used | What for | Borrow or build, and why |
|---|---|---|
| **Google Fonts (Inter)** | The app's typeface | Borrow: free, quick, nothing to maintain. |
| **Web Speech API** (`speechSynthesis`, built into browsers) | "Hear how to say it" | Borrow: no cost or keys. Limitation: it's a computer voice guessing from the spelling, not the student's own pronunciation. |
| **GitHub Pages** | Hosting the live app | Borrow: free hosting that deploys on merge. |
| **GitHub Actions** | Running the tests on every push and pull request, and the daily live-site check | Borrow: free for this repository, no servers to run. |
| **Google Apps Script and Google Sheets** | Receiving the anonymous session log from testers' phones (`tools/apps-script/Code.gs`) | Borrow: free, no server to run, and the data stays in the team's own Google account. The script is limited to its one Sheet (`@OnlyCurrentDoc`). |
| **Claude API** (Anthropic, model `claude-opus-5-5`, low effort) | The "Ask about Guess hoo?" agent in Moderator controls: answers a question about the product, repo, design or stack in one to three plain sentences (`tools/apps-script/ask-agent.gs`) | Borrow: writing our own question answering is out of reach. The key lives only in the Apps Script's Script Properties. Costs about 2–5 cents a question, capped at 50 questions a day and 500 characters each. Refusal fallbacks are on, so a declined question is retried on Anthropic's recommended fallback model. |
| **Playwright** (tests only, version 1.64.1) | The browser system test | Borrow: the standard tool for scripted browser tests. It is never sent to users. |

We don't offer an API or package to others. Built ourselves: everything in the app.

### C3. Integration points

| Integration | How it happens | Status |
|---|---|---|
| **Canvas (LMS)** | Today: "Add a class" imports one of three **fake** Canvas courses from `data.js`, and "Re-sync" only updates the "last synced" time. Real version: the Canvas REST API (course list and roster with photos) with the instructor's permission (OAuth). | Simulated |
| **Browser storage** | `storage.js` reads and writes one JSON entry in local storage. | Built |
| **Speech** | The browser's `speechSynthesis` API, called by the speaker buttons. | Built |
| **CSV export** (answer log for usability sessions) | Export log in Moderator controls downloads a CSV file, one row per event, including any errors. | Built (PR #13, from #3) |
| **Error reporting** | The browser's `error` and `unhandledrejection` events, caught in `app.js` and saved through `logEvent()` in `storage.js`. | Built (PR #15) |
| **Usage to the team's Sheet** | `storage.js` sends batches of log events (at the end of each round, on Class complete and errors, after every 10 events, and when the page is hidden or closed) as an HTTP POST to a Google Apps Script web app, which adds them as rows to the "Guess hoo? session log" Sheet. Uses `sendBeacon`, with `fetch` as the fallback. | Built and on (PR #22) |
| **Ask about Guess hoo?** (moderator agent) | In Moderator controls, the moderator types a question someone asked them. `storage.js` posts only the question text to a separate Apps Script (`tools/apps-script/ask-agent.gs`), which asks Claude with the design notes and README loaded, and lets it list and read files in the public GitHub repo and read the totals on the session log's "OEC summary" tab. The answer comes back to the panel. Hidden until `ASK_AGENT_URL` is set, and in automated tests. | Built; on once the script is deployed |
| **Calendar** (for the planned coach: "my ten o'clock") | Would read the instructor's class schedule. | Not built (Wizard of Oz only) |

---

## D. Iteratively coding, testing, debugging

### D1. Demo and happy path

Open https://aidanporges-blip.github.io/NameParker/ on a phone (or at 375 × 812), then Moderator controls → Reset all progress. If the app can't be opened, the screenshots after this table show each step.

| Step | What you see (reward) | Where in the code | OEC it feeds |
|---|---|---|---|
| 1. Open **Research Seminar** | The class and its roster | View: `classScreen` in `views.js`. Controller: `pickSection` in `app.js`. Model: the Section in `data.js` | First rounds started on the intended section |
| 2. **Practice these names → Start practice** (or type minutes in "Minutes until class") | The first face within a second; the timer if timed | View: `sectionMenuScreen` in `views.js`. Controller: `launch`, `fitDuration`, `startPractice` in `app.js` | Rounds completed within the stated window |
| 3. Answer, and miss one on purpose | Right/wrong at once; the missed student comes back within two questions | Controller: `answer`, `chooseStudent` (re-ask list) in `app.js`. Model: the Student's `status` and `missedCount` | Faces answered within 10 seconds; previously missed names later correct |
| 4. Keep going until everyone is Confident | A full "Class complete!" card | Controller: `answer` sets `justCompleted`, rule `isComplete` in `app.js`. View: `practiceScreen` in `views.js` | Instructors who end practice within 30 seconds of "Class complete" |
| 5. **End practice** | A readback: score, names that became Confident, who's still shaky | Controller: `endPractice` in `app.js`. View: `recapView` in `views.js` | Professors who can name the still-shaky students |
| 6. **Back to roster → All classes** to Today | The class marked Complete with a green check | View: `homeScreen` in `views.js`. Saved by `saveProgress` in `storage.js` | (same as step 4) |
| 7. **Random cold call** in class | A face circle swells and pops, and the name drops into the list; nobody repeats until everyone's called | View: `coldCallScreen`, `coldCallPickScreen`, `ccBubble` in `views.js`. Controller: `coldCallGenerate`, `coldCallBubbles`, `coldCallRun` in `app.js` | Professors who generate a cold-call list in a week |

**Navigation (changed 6 December):** testers found that the Roster and Progress tabs opened whichever class they had used last, so they often landed in the wrong class. We removed the tab bar and the separate Progress page. Navigation now goes class first: Today lists the classes, and each class has one page with its progress at the top ("3 of 12 names confident", the week and the pace), then Practice and Random cold call, then the roster as one list (most missed first, then shaky, not practiced, confident), each name with a short status: "Missed 5×", "Shaky · 1 right", "Not practiced" or "Confident". A button practices just the missed names. Tapping a name pops up a card on the same page with the student's face, name, phonetic spelling and a "Hear it out loud" button. Every page has one way back up ("All classes" or "Back to roster"). A class that is behind pace says so on its row on Today, where the Progress tab's dot used to be. We also renamed the "Sure" status to "Confident", because testers found "names sure" vague. The screenshots below were taken before this change and still show the tab bar.

**Measuring the OECs:** every phone that runs the live app sends an anonymous copy of its session log to the team's "Guess hoo? session log" Sheet (C3), unless the tester turns sending off. So we see rounds, answers and errors from testers' own phones without sitting next to them or collecting an export. Export log in Moderator controls still downloads one device's log as a CSV. The Sheet's **OEC summary** tab works out the OECs from the log with live formulas, so the numbers change as new sessions arrive. `npm run oec -- <file.csv>` (`tools/oec-report.js`, plain Node, tested in CI on the made-up `tests/fixtures/session-log-example.csv`) gives the same numbers from an exported log or a CSV downloaded from the Sheet, except week-one activation, which is only on the tab for now.

**Real numbers on 10 December** (OEC summary tab): 17 devices, 44 rounds started (32 ended early, 9 with no end recorded), 215 answers, 48 cold call lists, no errors.

| OEC | Result |
| --- | --- |
| Faces answered within 10 seconds | 210 of 215 (98%) |
| First face within 10 seconds of tapping the class | 16 of 33 (48%); median 10.4 s |
| Previously missed names later answered correctly | 19 of 28 (68%) |
| Timed rounds that ran to the end of their time | 3 of 14 (21%); the other 30 rounds were untimed |
| Class complete, then practice ended within 30 seconds | 9 of 9 (100%) |
| Devices that generated a cold-call list | 9 of 17 (53%) |
| Week-one activation: devices that started three rounds within seven days of their first round (hypothesis 1) | 5 of 14 (36%); the line in the sand is 40% |

**How far these numbers go:** the 17 devices belong to the team and the testers we recruited, not a pilot cohort of instructors, so week-one activation shows the measurement works rather than testing hypothesis 1. A device stands in for an instructor, and setup isn't logged, so that row covers only the "three rounds" half. Most rounds are short and untimed, so the timed-round OEC rests on 14 rounds. Nothing alerts us when an error arrives; someone has to look at the Sheet.

Two OECs need a moderator watching, because the log can't show them: whether the professor started the section they meant to, and whether they can name the still-shaky students after the readback.

**Screens along the happy path** (phone size, 375 × 812, fake data only, captured from the current code on 30 November; files in `docs/screenshots/`):

| | | |
|---|---|---|
| <img src="screenshots/01-today.png" width="180" alt="Today screen with two classes and their coverage"><br>1. Today: pick a class | <img src="screenshots/02-class.png" width="180" alt="Research Seminar class screen with its roster"><br>Step 1: Research Seminar and its roster | <img src="screenshots/03-practice-setup.png" width="180" alt="Practice setup with mode and round length"><br>Step 2: practice setup |
| <img src="screenshots/04-practice-easy.png" width="180" alt="Easy Mode question: a face and four names"><br>Step 2: the first face (Easy Mode) | <img src="screenshots/05-practice-easy-missed.png" width="180" alt="A missed answer showing the correct name"><br>Step 3: a miss, with the correct name | <img src="screenshots/06-practice-hard-answered.png" width="180" alt="Hard Mode: two pronunciations and Hear how to say it"><br>Step 3: Hard Mode, answered |
| <img src="screenshots/07-class-complete.png" width="180" alt="Class complete card"><br>Step 4: Class complete! | <img src="screenshots/08-readback.png" width="180" alt="Session recap with score and coverage"><br>Step 5: the readback | <img src="screenshots/09-today-complete.png" width="180" alt="Today screen with Research Seminar marked Complete"><br>Step 6: Complete on Today |
| <img src="screenshots/10-cold-call.png" width="180" alt="Cold call wheel landed on a student (before the floating circles)"><br>Step 7: cold call (old wheel; screenshot to retake) | <img src="screenshots/11-cold-call-names.png" width="180" alt="Cold call list of three called students"><br>Step 7: the names called | |

In the two cold call screenshots the floating Moderator controls button is hidden so it doesn't cover the wheel.

### D2. Data

**What we create and keep:** for each class, the students' practice status and miss counts, plus a few settings, saved only in that browser on that device. All names are fake; there are no photos (initials stand in for faces). The one exception runs only on a team laptop: a "Coding With GPT: NameParker" demo class with our five teammates' real names and headshots, used with their consent after testers asked why there were no faces. It lives in a git-ignored local/ folder and loads only on localhost, so it is never committed or deployed; its student IDs carry no names, so usage sent to the Sheet never names them. Cold call history is kept in memory only and is cleared on refresh. The session log, for moderated usability sessions, keeps answer events with the fake student names on the device until a moderator exports or clears it, along with any error messages from the app. We don't create accounts or collect emails. The one thing that leaves the phone is an anonymous copy of the session log, sent to a Google Sheet the team owns: a random device ID (not tied to a person), a visit ID, and the events **without student names** (only student IDs), with error messages cut to 200 characters. Testers see a one-time notice on Today and can turn sending off in Moderator controls; automated tests never send. The "Ask about Guess hoo?" box sends only the typed question to Claude (through the team's Apps Script), with no device ID or log; the agent can read the public repo and the OEC totals, but not raw log rows or the local/ demo class. The box reminds moderators not to type student information.

**Richer sources we considered, and who would hold the data:**

| Source | What it would add | Who holds the data, and the trade-off |
|---|---|---|
| **Canvas roster** (names and photos) | Real students without typing anything | The university, through Canvas. Student photos are sensitive (they are student records), so the app should read them only with the instructor's permission and keep them on the device, not on our servers. |
| **Calendar** | Knowing "my next class" for the coach | The instructor's calendar provider. Only the class times are needed, not event details. |
| **Student-recorded pronunciations** | Correct pronunciation instead of a guess | The students, who must opt in. Until then the app should label guessed pronunciations as unverified. |
| **Email** (course announcements, class lists) | Rosters and class times without Canvas | The instructor's email provider. Reading a mailbox is far more access than the stories need, so we would ask for a file or a Canvas link instead. |
| **Existing accounts** (university sign-in) | One login, the instructor's own courses, progress on any device | The university's sign-in service, and then us: progress would move from the device to our server, so we would need a privacy review and a data-retention rule first. |

Today's choice (fake data, kept on the device) keeps the prototype clear of student privacy rules while we learn whether the practice loop works.

### D3. Change path and observability

**How a change reaches users:**
1. Work happens on a **branch**, and opens a **pull request** with a write-up (story, scenarios, results) in `docs/pull-requests/`.
2. **GitHub Actions** runs the tests on every push and pull request: unit and integration tests (`npm test`), then the browser system test (`npm run test:system`).
3. Both checks are **required**: GitHub blocks merging into `main` until they pass, for everyone, admins included. Teammates usually review too.
4. Merging into `main` **deploys automatically** to GitHub Pages in about a minute.
5. Rolling back is one `git revert`, deployed the same way.

**How we would know it broke:**
- **Before release:** the required tests, covering class complete, re-ask within two questions, and cold call fairness and limits. A deliberate break (PR #9) turned the check red on the exact failing test.
- **After release:** the Live site check workflow runs the same browser test against the deployed site every day at 12:00 UTC and right after each deploy, and GitHub emails the team if a class can no longer reach "Class complete". The session log from moderated sessions shows whether an OEC drops. If the app's code breaks on a phone, the error (its message, and which file and line) is saved in the session log as an `error` row, and Moderator controls shows the count on the Export button ("Export log (42 events, 1 error)"); repeats are logged once, and at most 20 errors per page load. Errors and usage from testers' own phones also reach the team's Google Sheet as they happen, with a random device ID instead of a name, unless the tester turns sending off. Not covered yet: an alert when errors arrive (someone has to look at the Sheet), and usage beyond our testers.

---

## Engineering notes

| Idea | How the code does it | Weak spots |
|---|---|---|
| **DRY** | One rule for each question: `needsPractice` (not yet Confident), `wasMissed` (missed at least once), `isComplete` (everyone Confident), used everywhere instead of repeating the checks. | Some screen text and markup are repeated across screens. |
| **Separation of concerns** | Model in `data.js`, saving in `storage.js`, views in `views.js` (about 610 lines), controller in `app.js` (about 810 lines). Views only return HTML and never change state; `render()` only draws; saving happens where data changes. Choosing the next student (`chooseStudent`) is separate from building the answer buttons (`buildOptions`). | Some screens still contain small decisions (for example, which recap lines to show). |
| **Dependency direction** | `app.js` depends on `data.js` and `storage.js`; neither depends back on the UI. Only `storage.js` touches browser storage (a team rule in `CLAUDE.md`). | Views read `state` and call a few rules in `app.js` (such as `coverageOf`, `isBehindPace`) directly, rather than being handed what they need. |
| **Readability** | Plain names and short comments that explain why. Screens and logic are in separate files. | `app.js` is still the longest file, with state, rules, the practice engine, cold call and all 25 actions together. |
| **Determinism** | Randomness is deliberate (which student comes next, cold call picks), so tests check behavior over many runs (500 or 1,000) or set up the state directly, instead of expecting one exact sequence. | Student IDs and picks use `Math.random()`, so two runs of the app differ; a seeded random source would make runs repeatable. |
