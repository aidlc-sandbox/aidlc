# 52: "Next work" core

**What to build:** the pure function at the heart of orchestration (ADR-0011): given a snapshot of the Run's repositories (branches, pull requests with their reviews and bodies, Artifacts on `main`, `docs/run.yaml`, the manifest, Target repositories), it returns every Work item that can start and has not started, plus the Run-over verdict and the stopped Work items. No GitHub call, no state of its own. See the spec, section "Orchestration (ADR-0011, ADR-0016)" ("Next work", Work items and branches, Stopped Work items) and "Testing Decisions" module 1.

**Blocked by:** 44

**Status:** ready-for-agent

- [ ] A Work item has started when its branch exists or its Artifact is on `main`; branch names follow the Work items table exactly
- [ ] Planning never; Architecture when the Plan is on `main`; Stories of an epic when it is in the Run scope and the manifest and decisions are on `main`; Design when stories are on `main` and a Task names an `app` Target
- [ ] Code of a story on a Target: repository exists, no open `aidlc/code/*` branch there, next story in order (epics in the Plan's order, then stories by number, epics strictly ordered), and for an `app` the epic's Design on `main`; the frontend queue stops at the first story whose epic has no approved Design; backend and frontend of one story start together when both can
- [ ] An Amendment when an open pull request reports a Gap with no Amendment; at most one open Amendment per Artifact, taking every open Gap
- [ ] A Revision of each pull request a merged Amendment answers, when still open and its last commit is older than the merge
- [ ] Code for a changed Contract when the approved Contract differs from the Target's copy on `main` once the queue is free, before the next story
- [ ] Nothing that depends on an Artifact under an open Amendment
- [ ] Removing an epic from the scope closes nothing already open
- [ ] Run over when nothing can start and nothing is open
- [ ] Stopped states: claimed branch with no pull request; "Work item stopped" comment newer than the last review; App replies equal to `revision_limit`
- [ ] One test per rule above, on typed hand-written snapshot fixtures
