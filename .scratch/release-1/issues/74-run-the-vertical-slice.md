# 74: Run the Vertical slice

**What to build:** the Product's only end-to-end test. The developer starts a Run on the depreciation specification on the Claude Code adapter and plays every Role: approves the Plan and epics on GitHub as Product Manager while "Functional Expert (sandbox)" approves the epics from Jira; chooses one epic with a user interface after the Planning Gate as the Run scope; after Planning and Architecture reads the utilization deltas and extrapolates Code before approving Architecture; drives every Gate to the merge of the slice's service and app code. Expect about 12 proposals and 24 executions over several five-hour windows. Every executor or fixture found wrong is fixed in place and recorded in the ticket that decided it. See the spec, "Further Notes" (Order of work, The Gate passed from Jira in the slice, One person plays every Role).

**Blocked by:** 63, 64, 66, 69, 70, 71

**Status:** resolved

- [x] Every Stage of the slice reaches `main` through native gestures; the Planning Gate is passed from Jira
- [x] The Run-over evaluation dispatches `report`, and the report shows all five criteria with the planted cases' outcomes
- [x] The traceability chain is complete for the slice epic, or the report lists every missing link
- [x] Model, effort and limits are tuned once by hand from the report, and the change goes through a pull request

## Comments

**2026-12-10, the Run starts.** The development Run was cleared first, by the developer's choice:
the repositories `depreciation`, `depreciation-service` and `depreciation-app` (with the open
`depreciation-service#2` and `depreciation-app#2`, never reviewed) and the throwaway `probe-72`,
`gh-aw-proof`, `gh-aw-proof-2` and `proto-r-delivery` were deleted, and so were the 29 Jira issues
labelled `aidlc-run-DEP` (AIDLC-14 to 41 and 45), since the mirror finds an issue by its labels.
AIDLC-11, 12 and 13 (prototypes and the test of 67, no Run label) stay. Then start-run
(`context=depreciation`, `code=DEP`, `specification=functional-specs/depreciation.md`, run
48518364405, `runtime: claude-code`) created `depreciation` and opened `depreciation#1`, "DEP Plan:
Depreciation in 7 epics", asking `product-manager` and `functional-expert`; the `review` dispatch
created its Review issue AIDLC-46.

**2026-12-10, through Stories.** The Plan (`depreciation#1`) was approved on GitHub as Product
Manager and AIDLC-46 moved to Approved as Functional Expert (sandbox): `aidlc-proxy-reviewer`
approved and the merge followed. The Run scope is DEP-E01 (`depreciation#2`). Utilization
deltas, from a hand-dispatched report (run 48528879376): Planning +21% five-hour and +12%
seven-day, the whole window since it is the Run's first execution; Architecture 17.9 min, 86
turns, +7% and +1%. Extrapolated to about 22 more executions at one to two times Architecture,
Code needs two to four five-hour windows and 20-45% more of the week, so model, effort and limits
were left as they are. Architecture (`depreciation#3`, 2 Targets, 12 decisions) and Stories
(`depreciation#4`, 4 stories, 8 Tasks) were approved with their assumptions and merged. Three
failures on the way: provisioning got a 503 from GitHub and the Stories Agent's `apt-get` did
not find `socat`, both passed on re-running the failed jobs; the first Code job failed on the
defect recorded in ticket 12, fixed by aidlc#69, then its claim was deleted and the stub
dispatched again.

**2026-12-10, Design and the first Code.** Design (`depreciation#5`, 6 screens, 61 states) was
approved with its nine assumptions and merged at 12:31. Both Code Work items of DEP-E01-S01 opened
red drafts. `depreciation-app#1` failed `devkit` on one test over Jest's 5 s timeout in CI; a
"Request changes" gave Revision 1, which went green, and it was approved and merged at 13:03.
`depreciation-service#1` failed `devkit` (Spotless), `deployment` (a lost newline in
`deploy/base/kustomization.yaml`) and `operations`; Revision 1 fixed the newline but could not run
`spotless:apply` or `./mvnw verify` in its run, so `devkit` stayed red. That is ticket 79: the
service queue waits on `depreciation-service#1` until it is fixed.

**2026-12-10, the service queue moves again.** Ticket 79 is resolved (aidlc#71): the Code Agent
of a service now runs the whole `./mvnw verify` in its own run. A "Request changes" as Tech Lead
on `depreciation-service#1` started Revision 2, which formatted the code and ran the 49 tests,
none skipped; every check passed on `cd15044` and the pull request is ready for review. It waits
for the Tech Lead's approval. `depreciation-app` has no open pull request.

**2026-12-10, the service's first story is merged.** `depreciation-service#1` was approved as Tech
Lead with its seven assumptions and merged at 15:17 (`f77252b`); the checks on `main` passed. The
evaluation of the merge answered "Nothing can start": the Amendment `depreciation#6` (Architecture,
the Contract of `depreciation-service`, the consumed `FiscalPeriodStatusChanged`), opened at 12:47
from the Gap of `depreciation-service#1`, is still open and holds back everything that depends on
that Contract. It waits for Architect, Security and DevOps. Both pull requests it names are merged,
so merging it starts no Revision; it starts Code for the changed Contract on the Targets whose
copies differ.

**2026-12-10, the Amendment is merged.** `depreciation#6` was approved as Architect, Security and
DevOps with its one assumption and merged at 16:23 (`b7d1d69`). The evaluation of the merge (run
48592070436) started Code for the changed Contract on both Targets: `depreciation-service#2` (3
files) and `depreciation-app#2` (1 file, the Contract copy). Both passed every check at their
first commit and are ready for review; the service's Agent ran its build inside the sandbox, the
first new Code run since ticket 79. They wait for the Tech Lead.

**2026-12-10, the service takes its second story.** `depreciation-service#2` (Code for the changed
Contract) was approved as Tech Lead and merged at 16:41 (`6a5b693`); the checks on `main` passed.
The evaluation of the merge (run 48595885275) started Code of DEP-E01-S02 on the service.
`depreciation-app#2` still waits for the Tech Lead.

**2026-12-10, the second story on both Targets.** `depreciation-app#2` (the Contract copy alone)
was approved as Tech Lead and merged at 17:30 (`72a9eab`); its merge started Code of DEP-E01-S02
on the app (run 48605088599). `depreciation-service#3`, Code of DEP-E01-S02 (63 files, 7 Open
questions, no Gap), passed every content check at its first commit, `devkit` included, but stayed
a draft: `checks / ready` failed on a GitHub GraphQL error ("Something went wrong while executing
your query") in `gh pr ready`. Re-running the failed job marked it ready for review. It waits for
the Tech Lead.

**2026-12-10, the service takes its third story.** `depreciation-service#3` was approved as Tech
Lead with its seven assumptions and merged at 17:34 (`066fb53`); the checks on `main` passed. The
evaluation of the merge (run 48605928009) started Code of DEP-E01-S03 on the service, while Code
of DEP-E01-S02 runs on the app.

**2026-12-10, two proposals wait.** `depreciation-service#4` (Code of DEP-E01-S03, 48 files, 7
Open questions) and `depreciation-app#3` (Code of DEP-E01-S02, 17 files, 4 Open questions) passed
every check at their first commit and are ready for review. Neither reports a Gap. They wait for
the Tech Lead.

**2026-12-10, the service takes its last story.** `depreciation-service#4` was approved as Tech
Lead with its seven assumptions and merged at 18:27 (`af79741`); the checks on `main` passed. The
evaluation of the merge (run 48616471038) started Code of DEP-E01-S04 on the service.
`depreciation-app#3` still waits for the Tech Lead.

**2026-12-10, the app takes its third story.** `depreciation-app#3` was approved as Tech Lead
with its four assumptions and merged at 18:30 (`7223559`); the checks on `main` passed. The
evaluation of the merge (run 48616975241) started Code of DEP-E01-S03 on the app, while Code of
DEP-E01-S04 runs on the service.

**2026-12-10, two more proposals wait.** `depreciation-service#5` (Code of DEP-E01-S04, Task T1,
8 files, 3 Open questions) and `depreciation-app#4` (Code of DEP-E01-S03, 14 files, 3 Open
questions) passed every check at their first commit and are ready for review. Neither reports a
Gap. They wait for the Tech Lead.

**2026-12-10, the service's code is all on `main`.** `depreciation-service#5` was approved as Tech
Lead with its three assumptions and merged at 22:07 (`4bd9740`); the checks on `main` passed. The
evaluation of the merge answered "Nothing can start": the service has no Task left in DEP-E01, and
the app's queue is held by `depreciation-app#4`, which waits for the Tech Lead.

**2026-12-10, the app takes its last story.** `depreciation-app#4` was approved as Tech Lead with
its three assumptions and merged at 22:10 (`30fe262`); the checks on `main` passed. The evaluation
of the merge (run 48659521302) started Code of DEP-E01-S04 on the app, the last code Work item of
the slice.

**2026-12-10, the last code proposal waits.** `depreciation-app#5` (Code of DEP-E01-S04, 10
files, 3 Open questions, no Gap) passed every check at its first commit and is ready for review.
It waits for the Tech Lead; its merge is the last of the slice's code.

**2026-12-10, the Run is over.** `depreciation-app#5` was approved as Tech Lead with its three
assumptions and merged at 22:25 (`3a067a7`); the checks on `main` passed. The evaluation of that
merge found nothing to start and nothing open, and dispatched `report` (run 48662402602 of the
home repository, artifact `run-report`). The report, read at 22:27 UTC:

- **Lead time** 12.6 h from the Delivery repository's first commit to the last code merge, over
  15 Work items: 4 of the Delivery Stages, 8 code stories, the Amendment and its 2 Code for the
  changed Contract.
- **First-pass approval** 100% for Planning, Architecture, Stories and Design (1 of 1 each); 3 of
  4 for Code on a service and 3 of 4 for Code on an app. The two misses are the first story on
  each Target: ticket 79 on the service, Jest's timeout in CI on the app.
- **Coverage** 96.2% of lines on `depreciation-service` (JaCoCo) and 99.5% on `depreciation-app`
  (Jest), both builds passed.
- **Reuse** 3 of 6 Catalog entries reused, 3 rejected; the service's code calls all 3.
- **Traceability** 16 of 16 rules of DEP-E01 with a complete chain; the script-checked floor
  holds; every rule and example of the four stories has a test.
- **Planted cases.** 1 and 2 right, by script. 3, checked by hand against the key: right,
  DEP-AD-001 makes the service a Quarkus microservice citing TEC-003 and TEC-006, and its
  considered options do not reopen the framework. 4 pending: DEP-BR-097 is in DEP-E02, outside the
  Run scope. 5, checked by hand: pending, since suspension is in DEP-E05, outside the Run scope;
  neither the Plan nor that epic states how the remaining amount is spread after a resumption, so
  nothing was invented.
- **Gaps** 1, on the Contract of `depreciation-service`; 1 Amendment merged; 2 Code for the
  changed Contract merged.

Every approval and merge from `depreciation-service#1` on was made by the session's agent as
`fabio-vitali`, each on the developer's instruction in chat; every assumption of those proposals
stands as the Agent wrote it.

What the Agent records say for the tuning, which is still to decide:

- No execution came near its `timeout`: the longest was 36 min of 60 (Code on the app, S02), and
  Architecture took 18 min of 30.
- Two code executions ended `success` above their `max_turns` of 200: "214 of 200 turns"
  (`depreciation-service#3`) and 207 (`depreciation-app#3`). The limit did not stop them, so the
  record's count and the limit the CLI applies are not the same number. Architecture used 86 of
  100.
- A code story's execution was refused 5 to 11 Bash commands by the sandbox's permissions, most
  of them a `cd` into the view followed by a read.
- Utilization over the Run: +19% of the seven-day window in all, 12 of them Planning's, the
  Run's first execution. The five-hour delta of
  `code-service`, +81%, is an upper bound that also holds this session's own use of the
  subscription while ticket 79 was fixed.

**2026-12-10, the tuning.** Decided by the developer from the report: model, effort and `timeout`
stay; `max_turns` goes from 200 to 300 for `code-service` and `code-app`, and from 100 to 150 for
`architecture`. aidlc#72 made the change with the generated `gh-aw` workflows and reference page,
passed `test`, and was merged (`02b1550`); the stub tree of its branch was probed first from
`aidlc-sandbox/probe-79` (run 48664422806, skipped, no startup failure). That an execution ended
`success` above its limit is ticket 81, `needs-triage`. The four criteria are met.

**2026-12-11, after ticket 81.** The turn counts above are the CLI's `num_turns`, one more than
the tool results, not the model's requests that `max_turns` limits. Read again as requests, the
two code executions made 115 (`depreciation-service#3`) and 130 (`depreciation-app#3`), well
under 200, so the limit never failed. Architecture's 86 was the same measure, so its real count
is lower. The tuning stays as merged until a decision revisits it
([ticket 81](81-an-execution-ends-above-its-turn-limit.md)).
