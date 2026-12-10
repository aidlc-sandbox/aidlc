# 74: Run the Vertical slice

**What to build:** the Product's only end-to-end test. The developer starts a Run on the depreciation specification on the Claude Code adapter and plays every Role: approves the Plan and epics on GitHub as Product Manager while "Functional Expert (sandbox)" approves the epics from Jira; chooses one epic with a user interface after the Planning Gate as the Run scope; after Planning and Architecture reads the utilization deltas and extrapolates Code before approving Architecture; drives every Gate to the merge of the slice's service and app code. Expect about 12 proposals and 24 executions over several five-hour windows. Every executor or fixture found wrong is fixed in place and recorded in the ticket that decided it. See the spec, "Further Notes" (Order of work, The Gate passed from Jira in the slice, One person plays every Role).

**Blocked by:** 63, 64, 66, 69, 70, 71

**Status:** ready-for-human

- [ ] Every Stage of the slice reaches `main` through native gestures; the Planning Gate is passed from Jira
- [ ] The Run-over evaluation dispatches `report`, and the report shows all five criteria with the planted cases' outcomes
- [ ] The traceability chain is complete for the slice epic, or the report lists every missing link
- [ ] Model, effort and limits are tuned once by hand from the report, and the change goes through a pull request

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
