# The Rest: Guess hoo?

Draft by Zander, December 1, 2026. Before we hand Guess hoo to an engineering team, this is our answer for everything around the code: who has access, how changes ship, what happens when something breaks, what data we hold, who else sees it, and what happens when something is down.

Today Guess hoo is a prototype: plain HTML, CSS and JavaScript, fake students only, no sign-in, no server. Most of this page is about what has to be true before a real instructor loads a real roster. Gaps are marked **MISSING**.

---

## 1. Access

**Status: MISSING**

- The app has no sign-in. Anyone who opens the page uses it, and progress belongs to whatever browser opened it.
- The code lives on GitHub in Aidan's account (`aidanporges-blip/NameParker`). Aidan, Zander and Ximena work on it. We have not written down who has write access or admin rights.
- The Canvas import is simulated (`CANVAS_COURSES` in `data.js`). A real version would need a Canvas access token, and we have not decided what that token is allowed to read.
- Nobody reviews the collaborator list on a schedule.

**Evidence:** a screenshot of the repo's collaborator list with each person's role, and a dated review note (none yet). Later: the sign-in method (school single sign-on or Canvas login) and the exact Canvas permissions we request.

**Ask engineering:**
- Show me who can push to `main` today, and when that list was last checked.
- When a professor leaves the school, how fast do they lose access to their rosters?
- Show me what the Canvas token can read. Is it only the roster for courses the professor teaches?

---

## 2. Change management

**Status: PROCESS / CODE (partial)**

- Our last two features went through pull requests (#1 class-complete moment, #2 untimed readback). Each has a write-up with scenarios and screenshots in `docs/pull-requests/`. PR #2 changed after review (commit `64c89e1`, "Address review").
- Earlier work, including the first prototype and a README edit, went straight to `main`. As far as we know, nothing stops that today.
- We have one automated test (`tests/story4.test.js`, for story 4). It runs by hand with `node tests/story4.test.js`. Nothing runs it on every push.

**Evidence:** PR #2 with its review comments and the commit that answered them. A screenshot of branch protection settings on `main` (we need to check whether they exist).

**Ask engineering:**
- Can anyone push straight to `main` right now? Show me the setting.
- Who approved the last change, and where is that recorded?
- Which tests run on their own before a change goes live?

---

## 3. Incident response

**Status: MISSING**

- No incident plan and no named owner.
- We do not track bugs anywhere. They come up in conversation and get fixed in a commit.
- Our most likely incident is someone committing a real roster or a real student photo to the repo by mistake. The `CLAUDE.md` rule and the "FAKE STUDENTS ONLY" note at the top of `data.js` try to prevent it, but nothing checks for it.

**Evidence:** a one-page plan with an owner, and a retro from the last incident (none yet).

**Ask engineering:**
- If a real class roster landed in the repo tonight, who would notice, and what would they do first? Remove it from history? Tell the registrar?
- Who gets called if the hosted app stops loading the morning before class?

---

## 4. Data handling

**Status: CODE / MISSING**

What we hold today:

- **Fake student names and pronunciations** in `data.js`. Students show as initials, not photos.
- **Practice progress** (which names were missed, confidence status, settings). This is saved only in the browser's `localStorage`, through `storage.js`, which is the one place the app saves or loads. Nothing leaves the device.
- **Readback is private.** Per the brief, the end-of-round readback shows on screen only, and the voice says just the count.
- **Reset.** "Reset all progress" clears everything saved through `clearProgress()`.

What a real version would hold, and the gaps:

- Real student names, photos and pronunciations from Canvas. At most US schools these count as education records under FERPA, so we have to treat them as **restricted**. We have not classified them.
- No rule for how long progress and rosters are kept after a term ends. MISSING.
- On a shared or lab computer, the next person on that browser can see the progress and names. MISSING.

**Evidence:** a list of every field we store with its classification (public, internal or restricted), the `storage.js` file showing where it goes, and a retention rule (none yet).

**Ask engineering:**
- Once we have a database, where do student photos live, including logs and backups?
- When the term ends, what gets deleted and when?
- Can one professor ever see another professor's roster? Show me the check that stops it.

---

## 5. Vendors

**Status: PROCESS / MISSING**

| Vendor | What it gets today | What it would get in a real version |
|---|---|---|
| GitHub | Our code and the fake data | Same, as long as real data never goes in the repo |
| Google Fonts | Every visitor's IP address, because `index.html` loads the Inter font from Google | Same, unless we host the font ourselves |
| Canvas (Instructure) | Nothing; the import is simulated | Roster requests on the professor's behalf; sends back names and photos |
| AI coding assistants (Claude, ChatGPT) | Our code and fake data while we build | Should stay code only, never real rosters |
| Hosting provider | Not chosen | The app files, and later the database of progress and rosters |

We have not read any of these vendors' terms against our data.

**Evidence:** this table kept up to date, plus the relevant section of each contract or terms page (for example, whether the AI provider trains on what we send).

**Ask engineering:**
- Which outside companies see student names or photos, and what does each contract allow them to do with them?
- Does the school already have an agreement with Canvas that covers us, or do we need our own?

---

## 6. Availability

**Status: CODE / MISSING**

- With no server, there is nothing of ours to go down. The app is static files, so it is up as long as the host is.
- If Canvas is down, the add-class screen points to "Upload a roster file instead", but that option does not work yet. MISSING.
- Progress lives in one browser on one device. If the professor clears browser data or changes phones, it is gone. There is no backup and no sync. MISSING.
- If Google Fonts is blocked, the app still works with a fallback font.

**Evidence:** a working roster upload, backup settings once there is a database, and a dated test restore with how long it took (none yet).

**Ask engineering:**
- If Canvas is down five minutes before class, can a professor still drill that section? Show me.
- When did you last restore progress from a backup, and how long did it take?

---

## Summary

| Area | Status |
|---|---|
| Access | MISSING |
| Change management | PROCESS / CODE (partial) |
| Incident response | MISSING |
| Data handling | CODE / MISSING |
| Vendors | PROCESS / MISSING |
| Availability | CODE / MISSING |

Every area has a gap. That is expected for a prototype that has never touched real student data. The two to close before any real roster goes in are **data handling** (classify student records and set a retention rule) and **access** (sign-in, plus a Canvas token limited to the professor's own courses).
