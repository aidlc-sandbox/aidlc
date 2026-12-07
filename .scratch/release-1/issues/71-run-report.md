# 71: Run report

**What to build:** the `report` workflow computes the five success criteria from git and pull requests, regenerable at any time, with nothing stored. It runs in the home repository with the Delivery repository as input, dispatched by hand or by the evaluation that finds the Run over. Output: a job summary and an artifact with `report.md` and `metrics.json`; every rate shows its counts; no target values; Jira is not a source. Lead time (Delivery repository's first commit to the last code merge of the Run scope; per Work item, agent time from its Agent records and Gate wait). First-pass approval over six types (merged with no Revision, only App commits, one pull request on its branch; denominator merged plus stopped; mean Revisions and Open questions of first proposals; Amendments and Contract Code Work items in their own section). Coverage from a fresh build of each Target's `main` (JaCoCo or Jest whole-module lines). Reuse (Catalog rate from the consultation, realised reuse with the CI check's match, Devkit libraries among build dependencies). Traceability per `DEP-BR-nnn` covered by the slice epic, listing missing links. Extra sections: planted cases 1, 2 and 4 by script, 3 and 5 to check by hand; Agent usage per Stage with utilization deltas; Gaps, Amendments and Clarifications per kind of Artifact. See the spec, user stories 21, 109–115; section "Measuring: the `report` workflow"; "Testing Decisions" modules 7 and 9.

**Blocked by:** 53, 57

**Status:** ready-for-agent

- [ ] Each criterion's definition and planted cases 1, 2 and 4 are tested at the core on fixtures (the planted cases' key under `.scratch/` is the reference)
- [ ] The traceability check is a pure core, also listing the script-checked floor and the rule-test check
- [ ] The Run-over evaluation dispatches `report`
- [ ] A manual dispatch on a Run in progress produces a partial report without failing
- [ ] Product documentation: the "measuring" page

## Comments

**2026-12-07, from ticket 53.** The `advance` job of `evaluate.yml` exposes `run_over`
(`true` or `false`), and its summary already says "The Run is over". Dispatch `report` from
there.
