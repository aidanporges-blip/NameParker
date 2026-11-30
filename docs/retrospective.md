# Guess hoo? Retrospective

Team NameParker. This covers the stretch from the course auditor review to the Final Submission plan. The live board, with the final backlog, is the [GitHub project](https://github.com/users/aidanporges-blip/projects/2); the same retro is in its README.

## What we set out to do, and what got done

After the auditor review we set out to close four gaps: measure the OECs (D1), know when the live app breaks (D3), update the write-ups, and, optionally, clean up app.js. By our definition of done (merged through a PR with both checks green, live check green, and the notes and Google Doc updated) all four are done, plus error reporting and branch cleanup.

Not done: the seeded random source, which we chose to leave for the final backlog.

## Why the gap

The gap is small and was a choice: seeded random was the lowest-value item, so it waited. The bigger gaps are by design. Real Canvas, TA access and usage at scale need a server and accounts, which a fake-data prototype can't have.

What blocked us again and again was tooling, not scope: npm and gh path problems on Windows, Playwright installs, the auditor needing a Google Doc instead of a GitHub link, and an auditor 401 error on the course's side.

## What went well

- The required checks paid off. The cold call test caught a bug that merging the answer log brought in (1,500 storage writes), before it reached users.
- Small PRs, each with one job and a write-up, were easy to check and merge.
- The design notes and the Google Doc stayed in step with the code, and the auditor's link never changed.
- The live-site check passed after every deploy.

## What could have gone better

- Ashby's answer log (PR #3) sat open for three weeks and drifted from main, so it needed a catch-up PR.
- Keeping a markdown file and a Google Doc in step doubles every docs change.
- Admins could merge past failing checks until we turned that off.
- Deleting merged branches broke the "How to check it" steps in five old write-ups.
- We haven't run a second round of sessions with professors, so the OECs are measurable but not yet measured.

## Our definition of done

- **Merged:** Through a pull request into main, never pushed straight to main.
- **Checks green:** "Unit and integration tests" and "System test (browser)" both pass.
- **Live:** The live-site check passes after the deploy.
- **Written up:** Design notes and the shared Google Doc match; stories get a PR write-up with GWT results.
- **Fake data only:** No real student names or photos anywhere.
