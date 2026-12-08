# 01: A Run is over when its code is approved, and the Retrospective is claimed

**What to build:** the end of a Run starts the Retrospective with no gesture. "Next work" calls a Run over only when its code is approved (the Run scope names at least one epic, every story of those epics has its code merged in every Target it names, no Contract copy is behind, nothing is open), so a Run that only waits for its Run scope is no longer over. On a Run that is over, "next work" returns one more Work item, `retrospective`, on `aidlc/retrospective/<code>`, once: never again after its merge, even if the Run scope grows. The evaluation claims it like any other branch, still says "The Run is over" and still dispatches `report`, but only when a push or a dispatch with no inputs woke it, never as a follow-up. A dispatch `retrospective` in the Home repository, with the Delivery repository as input, claims the branch on a stopped or unfinished Run and refuses when the Retrospective has started; the "Work item stopped" ways on name it. The Retrospective's Agent arrives in ticket 05: until then the adapter refuses the Work item and the claim stays, as Architecture's did in release 1's ticket 53. See the spec, user stories 1–8; section "'Next work' and the end of a Run"; ADR-0018.

**Blocked by:** release 1's tickets 64 and 66 (the last ones that change "next work" and the stopped states it reads). By the order of work in the spec, after release 1's ticket 74.

**Status:** ready-for-agent

- [ ] One test case per condition of "the Run's code is approved", including the empty Run scope that is over today
- [ ] The Retrospective is returned once on a Run that is over; not after its merge with a wider Run scope; `runOver` stays true while it is claimed, open or merged
- [ ] A follow-up evaluation dispatches no `report`; the evaluation woken by the Retrospective's merge does
- [ ] The `retrospective` dispatch claims on a stopped Run and refuses when the branch exists or its pull request was merged; the invariants script passes on its jobs
- [ ] Live on the slice's Delivery repository: a dispatch with no inputs claims `aidlc/retrospective/DEP`, the adapter refuses it, and the claim is listed
- [ ] Product documentation: the "run and next work" page and its Work item diagrams
