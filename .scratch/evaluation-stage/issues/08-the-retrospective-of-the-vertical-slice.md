# 08: The Retrospective of the Vertical slice

**What to build:** the only end-to-end test of the Retrospective, and the first turn of the improvement loop. On the finished Run of the Vertical slice the developer lets the rule start the Retrospective (or re-runs its claim), reads it as Product steward against the planted cases' key under `.scratch/`, in both directions, drives its Gate to the merge, and carries one Improvement into the Home or Reference repository by hand with its trailer. The slice's Delivery repository was created before the Product steward existed: its Retrospective falls to the operator, which is accepted, and only the required check `checks / retrospective` is added to its ruleset by hand. Everything found wrong in an executor, a fixture or the Skill is fixed in place and recorded in the ticket that decided it. See the spec, user stories 49 and 51; sections "The Product steward and the Gate" and "Further Notes".

**Blocked by:** 05, 06, 07, and release 1's ticket 74.

**Status:** ready-for-human

- [ ] `checks / retrospective` is required on the slice's Delivery repository, and how it was added is recorded here
- [ ] Every failed planted case appears as a Finding with a cause the developer accepts; no planted case that passed produces a Finding
- [ ] Every event of the pack is explained, and the Findings with no actionable cause are few enough to read
- [ ] At least one "Request changes" on a Finding produces a Revision that corrects it
- [ ] The Retrospective is merged; the report dispatched by its merge shows the seventh type
- [ ] One Improvement is applied with `git apply` and merged with its trailer; a new evidence pack of the same Run lists it as applied
- [ ] The usage of the Retrospective and of its Revisions is recorded here
