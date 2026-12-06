# 58: Scope dispatch

**What to build:** the operator chooses the Run scope (all epics, or named ones) with a `scope` dispatch in the home repository. It opens a pull request on `aidlc/scope/<code>` changing only `docs/run.yaml`, reviewed and merged like any other; no Work item and no Agent. It refuses an identifier that is not an epic on `main`. See the spec, user stories 7–9; section "Orchestration" (Events).

**Blocked by:** 50

**Status:** ready-for-agent

- [ ] With the epics on `main`, a `scope` dispatch naming one epic opens a pull request changing only `docs/run.yaml`, owned by the operator
- [ ] An identifier that is not an epic on `main` is refused with a message, and nothing is opened
- [ ] The dispatch admits only the operator
