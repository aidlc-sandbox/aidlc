# 73: `gh-aw` proof loop on `engine: claude`

**What to build:** the one proof that the generated workflows work: a real gate loop (start, one "Request changes", merge) on `runtime: gh-aw`, `engine: claude`, at the end of the build, on already-bought API credit. A new `ANTHROPIC_API_KEY` is made for it and placed in the environment only for this run, then removed. The runtime mapping table's states are updated with what the run proved. See the spec, user story 118; section "The `gh-aw` adapter" (Proof); ADR-0013.

**Blocked by:** 72

**Status:** ready-for-human

- [ ] The developer creates a new API key; it is added to the environment just for the run
- [ ] One gate loop completes on `gh-aw` with `engine: claude`: a proposal, a Revision from "Request changes", a merge
- [ ] Rows proven by the run move to "proven on `gh-aw` with `engine: claude`"; anything that failed is fixed in place or recorded as an accepted difference
- [ ] The key is removed from every environment afterwards; `runtime` is back to `claude-code`
