# 01: A Run is over when its code is approved, and the Retrospective is claimed

**What to build:** the end of a Run starts the Retrospective with no gesture. "Next work" calls a Run over only when its code is approved (the Run scope names at least one epic, every story of those epics has its code merged in every Target it names, no Contract copy is behind, nothing is open), so a Run that only waits for its Run scope is no longer over. On a Run that is over, "next work" returns one more Work item, `retrospective`, on `aidlc/retrospective/<code>`, once: never again after its merge, even if the Run scope grows. The evaluation claims it like any other branch, still says "The Run is over" and still dispatches `report`, but only when a push or a dispatch with no inputs woke it, never as a follow-up. A dispatch `retrospective` in the Home repository, with the Delivery repository as input, claims the branch on a stopped or unfinished Run and refuses when the Retrospective has started; the "Work item stopped" ways on name it. The Retrospective's Agent arrives in ticket 05: until then the adapter refuses the Work item and the claim stays, as Architecture's did in release 1's ticket 53. See the spec, user stories 1–8; section "'Next work' and the end of a Run"; ADR-0018.

**Blocked by:** release 1's tickets 64 and 66 (the last ones that change "next work" and the stopped states it reads). By the order of work in the spec, after release 1's ticket 74.

**Status:** resolved

- [x] One test case per condition of "the Run's code is approved", including the empty Run scope that is over today
- [x] The Retrospective is returned once on a Run that is over; not after its merge with a wider Run scope; `runOver` stays true while it is claimed, open or merged
- [x] A follow-up evaluation dispatches no `report`; the evaluation woken by the Retrospective's merge does
- [x] The `retrospective` dispatch claims on a stopped Run and refuses when the branch exists or its pull request was merged; the invariants script passes on its jobs
- [x] Live on the slice's Delivery repository: a dispatch with no inputs claims `aidlc/retrospective/DEP`, the adapter refuses it, and the claim is listed
- [x] Product documentation: the "run and next work" page and its Work item diagrams

## Comments

**2026-12-11, resolved in pull request #73 (merged as `b071733`).**

- An evaluation woken by a push or by an Amendment closed without a merge may dispatch `report`
  too, not only a push or a dispatch with no inputs: the rule implemented is "never a
  follow-up". `evaluate.yml` takes an input `follow_up`, which `evaluate-again` of `aidlc` and
  start-run's evaluation set. The Amendment's close is a first evaluation that can find the Run
  over, so it reports as the spec intends.
- A Target of the manifest whose repository does not exist counts as having its Contract copy
  behind when it holds or consumes an approved Contract: it has no copy at all.
- The `retrospective` dispatch shares its first step with `scope` (`operatorDispatch` in
  `core/scope.ts`).

**Verified live on 2026-12-10 (UTC), product at `b071733`:**

- Before the dispatch, "next work" on the real snapshot of `aidlc-sandbox/depreciation`, computed
  locally with `advance.ts evaluate`: `runOver: true`, one start, `aidlc/retrospective/DEP`,
  `report: true`.
- The `aidlc` stub of `depreciation` dispatched with no inputs (run 48667384321): `advance`
  claimed `aidlc/retrospective/DEP` at `b7d1d69`; the adapter's `guard` refused it ("the Stage
  "retrospective" has no Work item in the adapter yet"), and the branch stayed. `report` sent
  one dispatch (home run 48667562498, success). `evaluate-again` ran with `follow_up: true`:
  its `report` job was skipped, and no second report run started.
- "Next work" after it: `start: []`, `runOver: true`, the claim listed as
  `claimed-without-pull-request`.
- The home repository's `retrospective` dispatch for `depreciation` (run 48667786417) started
  with no startup failure and was refused in `validate`: "the Retrospective of DEP has started:
  aidlc/retrospective/DEP exists in aidlc-sandbox/depreciation".
- Before the merge, the stub tree was probed from `aidlc-sandbox/probe-79` against the branch:
  `skipped`, no startup failure.
- The claim `aidlc/retrospective/DEP` is left in place, stopped. Once ticket 05's Agent exists,
  deleting the branch and dispatching the stub starts it.
