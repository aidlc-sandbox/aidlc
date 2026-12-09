# 71: Run report

**What to build:** the `report` workflow computes the five success criteria from git and pull requests, regenerable at any time, with nothing stored. It runs in the home repository with the Delivery repository as input, dispatched by hand or by the evaluation that finds the Run over. Output: a job summary and an artifact with `report.md` and `metrics.json`; every rate shows its counts; no target values; Jira is not a source. Lead time (Delivery repository's first commit to the last code merge of the Run scope; per Work item, agent time from its Agent records and Gate wait). First-pass approval over six types (merged with no Revision, only App commits, one pull request on its branch; denominator merged plus stopped; mean Revisions and Open questions of first proposals; Amendments and Contract Code Work items in their own section). Coverage from a fresh build of each Target's `main` (JaCoCo or Jest whole-module lines). Reuse (Catalog rate from the consultation, realised reuse with the CI check's match, Devkit libraries among build dependencies). Traceability per `DEP-BR-nnn` covered by the slice epic, listing missing links. Extra sections: planted cases 1, 2 and 4 by script, 3 and 5 to check by hand; Agent usage per Stage with utilization deltas; Gaps, Amendments and Clarifications per kind of Artifact. See the spec, user stories 21, 109–115; section "Measuring: the `report` workflow"; "Testing Decisions" modules 7 and 9.

**Blocked by:** 53, 57

**Status:** resolved

- [x] Each criterion's definition and planted cases 1, 2 and 4 are tested at the core on fixtures (the planted cases' key under `.scratch/` is the reference)
- [x] The traceability check is a pure core, also listing the script-checked floor and the rule-test check
- [x] The Run-over evaluation dispatches `report`
- [x] A manual dispatch on a Run in progress produces a partial report without failing
- [x] Product documentation: the "measuring" page

## Comments

**2026-12-07, from ticket 53.** The `advance` job of `evaluate.yml` exposes `run_over`
(`true` or `false`), and its summary already says "The Run is over". Dispatch `report` from
there.

**2026-12-08, from the Retrospective spec.** Two things, neither of which changes what this
ticket builds.

- The [Retrospective](../../evaluation-stage/spec.md) builds its evidence pack on the same pull
  request history this report reads. Build the report on one **Run history snapshot** (for
  every pull request of the Run in the Delivery and Target repositories: body, reviews with
  line comments, comments, commits with their authors, check runs, state, Agent records), with
  its executor shared, so that the evidence pack is a second pure function over it. The
  Retrospective's seventh type of First-pass approval is added by its own ticket.
- `runOver` is true today on a Run whose Architecture is approved and whose Run scope is not
  chosen: "next work" called on such a snapshot (Plan, decisions and manifest on `main`, no
  `docs/run.yaml`, nothing open) answers `{"start":[],"stopped":[],"runOver":true}`. An
  evaluation there would dispatch `report`, which then writes a partial report. The
  Retrospective's first ticket narrows `runOver` to "the Run's code is approved" (ADR-0018); if
  that dispatch is unwanted before then, guard it here.

**2026-12-09, resolved by pull request #49.** Nothing new was configured: the `agent`
environment's App key is enough. The core is `core/run-report.ts` over the Run history snapshot
of `core/run-history.ts`; the executor `report.ts` is the one the evidence pack will share.

**Departures from the spec**, recorded in `docs/how-it-works/measuring.md`:
- A Work item's time starts at its first Agent record when that is earlier than its first pull
  request, since the Agent works before opening one.
- A Revision rewrites the body with its own Agent record, so the proposal's record is read from
  the body's earlier versions (GraphQL `userContentEdits`, whose `diff` is the whole body).
- Only a merge into `main` counts, as in the Jira mirror; "Run over" and the stopped Work items
  come from `nextWork` on the same snapshot (ticket 78 fixes its own merge reading).
- The evaluation dispatches `report` only once `docs/run.yaml` names the Run scope (the guard
  this ticket's earlier comment asked about).
- The planted cases the script checks are named in the environment file (`planted_cases`,
  null in `corporate`); the key stays here. Case 4 is "pending" while its epic is outside the
  Run scope.
- Check runs are read only when the token may: the agent App has no Checks permission, so they
  stay empty in the sandbox. The report does not use them; the evidence pack (evaluation stage,
  ticket 03) does.

**Verified live on `aidlc-sandbox/aidlc`, product at `main` after #49:**
- **A dispatch by hand on the Run in progress** (run 48366642259) succeeded in every job and
  uploaded `run-report` with `report.md` and `metrics.json`. The report says "Partial report"
  and shows every section:
  - lead time not complete, 2.1 days so far, 0 of 11 code Work items of DEP-E01 merged; nine
    Work items with agent time and Gate wait, the proposal's record of `aidlc/planning/DEP` read
    from the earlier body after its Revision;
  - First-pass approval Planning 0 of 1, Architecture 1 of 1, Stories 1 of 1, Design 0 of 1, both
    Code types 0 of 0 (the two code pull requests are open);
  - coverage from fresh builds: `depreciation-service` 25 of 25 lines (JaCoCo, the template
    only), `depreciation-app` 181 of 190 (Jest), both builds passed;
  - Catalog 3 of 6 reused over reused and rejected; realised 0 of 3 (no story's code on main);
    Devkit libraries `error-model` and `event-envelope` in the service, none in the app;
  - traceability 0 of 18 rules of DEP-E01 complete, each missing its `Implements:` commit and
    test; the script-checked floor holds;
  - planted cases 1 and 2 right, 4 pending (DEP-BR-097 is in DEP-E02, outside the Run scope),
    3 and 5 by hand; Agent usage for the six Agents; one Contract Amendment merged, one epic and
    one story Amendment closed.
- **The guard.** A `report` repository dispatch sent by the operator instead of the agent App
  (run 48367414642) skipped `read` and everything after it. A dispatch by hand naming the Target
  `depreciation-service` (run 48367407320) failed in `read`: "not a Delivery repository of
  aidlc-sandbox/aidlc".
- `depreciation`, `depreciation-service#2` and `depreciation-app#2` were not touched.
- **Not live:** the Run-over evaluation's dispatch, since the Run is not over; it is tested at
  the core (`dispatchesReport`) and its job copies the `aidlc` dispatch job. A build that fails
  its coverage gate, and a Run with no Target yet, are tested at the core only.

