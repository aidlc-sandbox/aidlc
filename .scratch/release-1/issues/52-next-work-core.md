# 52: "Next work" core

**What to build:** the pure function at the heart of orchestration (ADR-0011): given a snapshot of the Run's repositories (branches, pull requests with their reviews and bodies, Artifacts on `main`, `docs/run.yaml`, the manifest, Target repositories), it returns every Work item that can start and has not started, plus the Run-over verdict and the stopped Work items. No GitHub call, no state of its own. See the spec, section "Orchestration (ADR-0011, ADR-0016)" ("Next work", Work items and branches, Stopped Work items) and "Testing Decisions" module 1.

**Blocked by:** 44

**Status:** resolved

- [x] A Work item has started when its branch exists or its Artifact is on `main`; branch names follow the Work items table exactly
- [x] Planning never; Architecture when the Plan is on `main`; Stories of an epic when it is in the Run scope and the manifest and decisions are on `main`; Design when stories are on `main` and a Task names an `app` Target
- [x] Code of a story on a Target: repository exists, no open `aidlc/code/*` branch there, next story in order (epics in the Plan's order, then stories by number, epics strictly ordered), and for an `app` the epic's Design on `main`; the frontend queue stops at the first story whose epic has no approved Design; backend and frontend of one story start together when both can
- [x] An Amendment when an open pull request reports a Gap with no Amendment; at most one open Amendment per Artifact, taking every open Gap
- [x] A Revision of each pull request a merged Amendment answers, when still open and its last commit is older than the merge
- [x] Code for a changed Contract when the approved Contract differs from the Target's copy on `main` once the queue is free, before the next story
- [x] Nothing that depends on an Artifact under an open Amendment
- [x] Removing an epic from the scope closes nothing already open
- [x] Run over when nothing can start and nothing is open
- [x] Stopped states: claimed branch with no pull request; "Work item stopped" comment newer than the last review; App replies equal to `revision_limit`
- [x] One test per rule above, on typed hand-written snapshot fixtures

## Comments

**2026-12-07, built in PR #24, merged as a6addb1.** Verified live:

- The workflow `test` ran green on the pull request and again on the push of the merge to
  `main` (run 47873279790): 306 `node:test` tests passed, 34 of them in
  `product/scripts/core/next-work.test.ts`, and `checks/run.ts` reported `ok` for all seven
  checks.
- Nothing else could be verified live: the core has no executor yet. Ticket 53 wires it into
  `advance`, and the Run in the sandbox is its first real test.

Decisions made while building (the module header of `product/scripts/core/next-work.ts` has
them all):

- The snapshot:
  - It is typed in `next-work.ts`. Targets are keyed by their manifest identifier and are
    absent until their repository exists. A Contract is a digest of its files, on the delivery
    repository's `main` and in each Target's copies.
  - A missing `docs/run.yaml` means an empty Run scope. Ticket 58 has to write the file as
    `"all"` or a list of epic identifiers.
- Gaps and the pull requests an Amendment answers arrive already parsed, as
  `gaps: [{ stage, artifact }]` and `answers: [{ repository, number }]`. Ticket 65 parses them
  from the bodies.
- The Artifact each Work item has on `main`:
  - for Architecture, the manifest;
  - for Stories, any story of the epic;
  - for Design, the design proposal;
  - for Code of a story, a merged pull request from `aidlc/code/<story>`, since a merged
    branch may be deleted.
- When a branch is open: a closed pull request ends only a numbered Work item (an Amendment,
  or Code for a changed Contract), whose next claim takes the next number. Any other branch
  that exists with no open pull request is a claim, either made again after "close, delete,
  dispatch" or kept after a close. It counts as open and stopped. The spec review found this
  bug in the first version: the Run was reported over while a new claim was running.
- What depends on an Artifact under an open Amendment:
  - Architecture depends on every planning Artifact.
  - Stories depend on their epic, the Plan and every architecture Artifact.
  - Design depends on its epic, the Plan, its stories and every architecture Artifact.
  - Code depends on its story, its epic, the Plan, the decisions the story cites, the
    Contracts its Target holds, and the Design for an app.
  - Code for a changed Contract depends on that Contract.
  - A Revision depends on every Artifact its pull request reports a Gap on.
  - An Amendment depends only on its own Artifact.
- A Gap stays answered once an Amendment of its Artifact lists its pull request, merged or
  closed. A later Gap on the same Artifact from the same pull request therefore starts nothing.
  Ticket 65 can revisit this.
- Revisions after an Amendment:
  - A Revision started by a merged Amendment claims nothing.
  - A stopped pull request gets no such Revision, so that a failing one does not start again
    at every evaluation.
  - Its job (ticket 65) must check again that the last commit is still older than the merge,
    and must always commit.
- The Run scope also holds back Design and Code of an epic that was left out.
- "Nothing is open" counts every open pull request and every claim on an `aidlc/` branch, the
  Run scope's pull request included.
- For later tickets:
  - Ticket 64 must put `WORK_ITEM_STOPPED_MARKER` (`<!-- aidlc:work-item-stopped -->`) in the
    "Work item stopped" comment.
  - `branchOf` in `next-work.ts` repeats the Planning-only `WorkItem` of `agent-work.ts`.
    Ticket 53 should merge the two.
