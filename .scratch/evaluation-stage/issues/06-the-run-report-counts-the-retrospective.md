# 06: The run report counts the Retrospective

**What to build:** the run report measures the judge like every other Agent. First-pass approval gains a seventh type, Retrospective, with the same definition as the other six and its mean Revisions; "Agent usage per Stage" gains the Retrospective's agent time and usage. Lead time still ends at the last code merge, so the Retrospective never lengthens a Run. The report dispatched when the Retrospective is merged is the first to show the type. See the spec, user stories 4–5 and 47–48; section "The run report".

**Blocked by:** 01, and release 1's ticket 71.

**Status:** ready-for-agent

- [ ] A fixture with a Retrospective merged after one Revision gives the seventh type without First-pass approval, and one merged as proposed gives it
- [ ] Lead time is the same with and without a Retrospective in the fixture
- [ ] A Run with no Retrospective yet shows the type with zero Work items and does not fail
- [ ] Product documentation: the "measuring" page
