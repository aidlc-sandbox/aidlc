# 03: The evidence pack of a Run

**What to build:** one command turns the history of a Run into its evidence pack, so that the friction of a Run can be read in one place before any Agent exists. A pure function over the Run history snapshot that the run report already reads (release 1, ticket 71) returns: the events a Finding must explain (a review that requests changes, a Gap, a stopped Work item, a red draft with its failed checks, an execution with permission denials, a commit by a person on a Work item's branch, a Work item pull request closed without a merge), each with an identifier that does not change when the history is read again; the context of each event and of each Work item (Revision replies, Amendments and Clarifications, Open questions, Agent records, counts); and the Improvements already applied, read from `Improvement:` trailers in the history of the Home repository and of the Reference repository up to its pin. Nothing about the planted cases, and no metric that needs a build or the code. A dispatch in the Home repository, with the Delivery repository as input, uploads the pack as an artifact and summarises its events per kind. See the spec, user stories 9–14 and 19; section "The Run history and the evidence pack".

**Blocked by:** release 1's tickets 62 (red drafts), 64 (the "Work item stopped" comment), 65 (the Gap headings) and 71 (the Run history snapshot).

**Status:** resolved

- [x] One test case per event kind, and one for each kind of context attached to it
- [x] Reading the same snapshot twice gives the same identifiers; a new review adds one event and changes no other identifier
- [x] Applied Improvements are read from trailers, with their date and files; a commit without the trailer is not one
- [x] The run report's counts from the shared snapshot do not change
- [x] Live on the slice's Delivery repository: the dispatch produces a pack, and its events are checked by hand against the pull requests of the slice
- [x] Product documentation: the evidence pack on the "measuring" page

## Comments

**2026-12-09, from release 1's ticket 71.** The Run history snapshot is `RunHistory` in
`product/scripts/core/run-history.ts`, read by `product/scripts/report.ts read`. Its check runs
are null in the sandbox: the agent App has no Checks permission, so `GET .../check-runs`
answers 403. Grant it Checks read, or read the red drafts from the agent App's failed-checks
comment (`CHECKS_MARKER`), which already names every failed check. The Agent records of a pull
request, the proposal's included, come from `recordsOf`.


**2026-12-11, resolved by PR #75.** The core is `product/scripts/core/evidence-pack.ts`
(`evidencePack`, `evidenceSummary`), over the shared `WorkSnapshot` and `workOfRun` of
`run-report.ts`; the executor is `report.ts pack`, the dispatch the home workflow `evidence`
(input `repository`), artifact `evidence-pack` with `evidence.json`. The snapshot gained comment
ids, and the read records gained `productSha` and `denials` (the Denied row). Red drafts come from
the failed-checks comment; check runs are still not read. A proposal stopped and then re-run
leaves no event, since nothing of it stays on a pull request.

Verified live on `aidlc-sandbox/depreciation`:
- the `evidence` dispatch from `main` (run 48671606425) succeeded and produced 21 events over 15
  Work items: 3 reviews requesting changes, 1 Gap, 3 red drafts, 14 executions refused a tool,
  no stopped Work item, no commit by a person, no pull request closed without a merge; no
  applied Improvement in `aidlc-sandbox/aidlc@main` or `aidlc-sandbox/reference@v0.6.0`;
- checked by hand against the 16 pull requests of the three repositories with independent
  `gh api` queries: the three `CHANGES_REQUESTED` reviews (service#1 twice, app#1 once), the three
  failed-checks comments, no non-App commit, every pull request merged, the one Gap heading
  (service#1, Contract `depreciation-service`) taken by Amendment depreciation#6, whose answers
  marker names service#1; the 14 denial events are the 11 current bodies with denials plus three
  executions surviving only in earlier body versions or Revision replies (app#1's proposal,
  service#1's proposal and first Revision);
- the live pack has the same identifiers as a local read of the same history 20 minutes earlier,
  and holds nothing about the planted cases;
- the run report of `main` and of the branch on the same snapshot gave identical `metrics.json`
  and `report.md`.
- The stub tree, probed from `aidlc-sandbox/probe-79` (`tree.yml` pointed at the branch), was
  `skipped`, not a `startup_failure`.
