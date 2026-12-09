# 70: Jira mirror

**What to build:** approved epics, stories and Tasks are mirrored into Jira as Epic, Story and Sub-task issues so that sprints can be planned there. The mirror runs only in the home repository, in `jira`, woken by the stubs' dispatches (every push to `main` of a delivery repository, every merged code pull request). It checks that the named repository is a Delivery repository and reconciles its whole Run, reading `main` of it and of its Targets. Issues are keyed by the label `aidlc-<id>` plus `aidlc-run-<code>`; the entity property `aidlc` is a guard, not a key; Jira keys are never written back. It writes only the summary `<id> <title>`, a minimal description, the parent, its own labels, required-field defaults and moves to Done; remote links with `globalId` `aidlc:<repo>:<id>:<kind>[:<target>]` to the Artifact on `main` and the approving pull request (a Story also its code pull requests and decisions, an Epic its design proposal). A Sub-task goes to Done when its story's code pull request is merged on its Target, a Story when all its Sub-tasks are Done, an Epic when all its stories are; transitions by status category; never back. See the spec, user stories 60–66; section "Jira mirror"; "Testing Decisions" module 5.

**Blocked by:** 47, 50

**Status:** resolved

- [x] The pure core is tested for issue mapping, labels, remote links, Done propagation, never moving back, `aidlc-removed` for an identifier that left `main`, and Review issues excluded from the run query
- [x] Sprints, assignees, story points and comments are never touched
- [x] A dry-run input prints the calls and writes nothing
- [x] Retries with backoff honouring `Retry-After`; one run at a time per Delivery repository; nobody notified on failure
- [x] After the Plan pull request merges, the epics appear in Jira as Epics with their remote links
- [x] Product documentation: the mirror section of the "jira" page

## Comments

Resolved by pull request #48 (merged 2026-12-09). Nothing new was configured: the `agent`
environment's App key and the `jira` environment's token were enough, and the token's
`write:jira-work` scope covers remote links and entity properties.

**Departures from the spec**, recorded in `docs/how-it-works/jira.md`:
- The approval link is never marked resolved, because Jira strikes a resolved link through.
  Only a merged code pull request is marked resolved.
- A code pull request counts only when it was merged into `main` of its Target.
- A second issue for one identifier, which a run can create when Jira's search has not yet
  caught up with another run's writes, gets `aidlc-removed` like an identifier that left `main`.
- A Sub-task moved under another issue by hand stays there, with a note, because Jira moves a
  Sub-task only through its Move screen. A Story's parent is written back.
- A dry run waits in a queue of its own, so it never replaces a writing run that is waiting.

**Verified live on `aidlc-sandbox/depreciation`, product at `main` after #48:**
- **The dry run** (run 48360460470) read `main` at `aa0ef42`: 8 epics, 6 stories, 11 Tasks and
  no merged code pull request. It printed 25 creations and 76 links, and wrote nothing.
- **The epics appear as Epics** (run 48360798658). AIDLC-17 to AIDLC-24 are the Epics, AIDLC-25
  to AIDLC-30 the Stories under DEP-E01's Epic, and AIDLC-31 to AIDLC-41 the Sub-tasks under
  their Stories. Each has the summary `<id> <title>`, the one-line description, its two labels,
  Delivery Team Asset Accounting and the property `aidlc` with its blob SHA.
  - The Epics link their epic, `depreciation#1` (the Plan) and DEP-E01's design proposal.
  - The Stories link their story, `depreciation#4`, their decisions, and their open code pull
    requests `depreciation-service#2` and `depreciation-app#2`, not resolved.
  - The summary names each issue's key.
- **One run at a time.** Two writing runs and a dry run were started within ten seconds.
  - The second writing run (48360820803) waited for the first, then found 25 issues and wrote
    nothing. That is the second run over what the first wrote, with Jira's search caught up.
  - The dry run (48360842625) ran beside them and saw 3 issues halfway through the first run's
    writes. It did not replace the waiting writing run.
- **Planning in Jira is never touched** (run 48361736949). By hand, AIDLC-25 got an assignee,
  priority High, a comment, the label `pm-planning`, a new summary, and a move under
  DEP-E02's Epic. The run wrote back only the summary and the parent; the rest stayed.
- **`aidlc-removed`, the guard and the second issue**, in the same run.
  - An Epic made by hand for `DEP-E09`, an identifier not on `main`, with a matching property,
    got `aidlc-removed`.
  - A second Epic for `DEP-E02` with a matching property got `aidlc-removed`, with a note
    naming AIDLC-18 as the one kept in line.
  - An Epic carrying `aidlc-DEP-E03` without the property was left alone, with a note.
  - The three Review issues that carry `aidlc-run-DEP` (AIDLC-14 to AIDLC-16) were not read:
    28 issues were found, not 31.
- **The wake's guards.** A `jira-mirror` dispatch sent by the operator instead of the agent App
  (48361764210) skipped `read` and `mirror`. A run by hand naming the Target
  `depreciation-service` (48361759109) failed in `read`: "not a Delivery repository of
  aidlc-sandbox/aidlc".
- **Cleaned up.** The three probe Epics (AIDLC-42 to AIDLC-44) were deleted, and AIDLC-25 lost
  its assignee, comment and label. A last run (48362230420) wrote nothing.
  `depreciation-service#2` and `depreciation-app#2` were not touched, nor was `depreciation`.
- **Not live:**
  - Done, because no code pull request is merged and the two open ones wait for the Tech Lead.
  - A stub's own dispatch on a push to `main`, which would have needed a push to
    `depreciation`. The App's `[bot]` login is the one `review` already admits live.
  - A label removed when its identifier comes back, retries on 429 or 5xx, and an issue deleted
    after the search saw it. These are tested at the core only, or need Jira to misbehave.

**Fable review of PR #48 (what Opus had missed).** I ran it on Fable 5.2 before the merge. It
found three serious defects and four lesser ones, all fixed in the second commit of #48.
1. **Invisible duplicates.** A run that starts a few seconds after another, such as a re-run of
   the `mirror` job alone, can miss the issues just created, because Jira's search lags, and
   create them again. The second issue was "left alone" with a note in a summary nobody reads,
   so in Jira it looked as valid as the first, and the Product Manager could plan on an issue
   that would never move to Done. It now gets `aidlc-removed`.
2. **A dry run could drop a real run.** Dry runs and writing runs shared one concurrency group,
   so a dry run started while a dispatch waited replaced it, and that event's writes were lost
   until the next event.
3. **No summary on failure.** The summary was written only at the end, so a run that failed
   midway left what it had written only in the log, though the page promised the summary.
   It is now written in a `finally`, with the keys created and the write the run stopped at.
4. **A code pull request merged into any branch** counted as merged. A branch
   `aidlc/code/<story>` retargeted to an unprotected branch and merged there would have moved
   Sub-tasks to Done for good, with no Gate.
5. **A typed name with spaces** was trimmed by the core but not by the queue's key, so two runs
   could write side by side.
6. **An issue deleted after the search saw it** made the whole run fail on its 404.
7. **The creation time compared as text** with Jira's offsets could pick the wrong issue as the
   older one across a change of daylight saving time.

I had seen none of these. Defect 4 also exists outside this ticket: `next-work.ts` counts a
code pull request as merged whatever its base, and there it starts the next work. That needs a
ticket of its own.

