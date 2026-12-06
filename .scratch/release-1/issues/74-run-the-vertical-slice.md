# 74: Run the Vertical slice

**What to build:** the Product's only end-to-end test. The developer starts a Run on the depreciation specification on the Claude Code adapter and plays every Role: approves the Plan and epics on GitHub as Product Manager while "Functional Expert (sandbox)" approves the epics from Jira; chooses one epic with a user interface after the Planning Gate as the Run scope; after Planning and Architecture reads the utilization deltas and extrapolates Code before approving Architecture; drives every Gate to the merge of the slice's service and app code. Expect about 12 proposals and 24 executions over several five-hour windows. Every executor or fixture found wrong is fixed in place and recorded in the ticket that decided it. See the spec, "Further Notes" (Order of work, The Gate passed from Jira in the slice, One person plays every Role).

**Blocked by:** 63, 64, 66, 69, 70, 71

**Status:** ready-for-human

- [ ] Every Stage of the slice reaches `main` through native gestures; the Planning Gate is passed from Jira
- [ ] The Run-over evaluation dispatches `report`, and the report shows all five criteria with the planted cases' outcomes
- [ ] The traceability chain is complete for the slice epic, or the report lists every missing link
- [ ] Model, effort and limits are tuned once by hand from the report, and the change goes through a pull request
