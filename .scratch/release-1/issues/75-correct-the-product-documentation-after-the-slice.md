# 75: Correct the Product documentation after the slice

**What to build:** one correcting pass over `docs/how-it-works/` so it describes the Product as it actually ran. Every page and all eight Mermaid diagrams are checked against the code and the slice's evidence; anything the build changed is corrected; `reference.md` stays generated. See the spec, section "Documents for people" (Product documentation); user stories 126–128, 132.

**Blocked by:** 74

**Status:** ready-for-agent

- [ ] All pages listed in the spec exist: README index, overview, repositories, run and next work, gate, amendments, jira, agents and runtimes, guardrails and audit, measuring, testing, reference
- [ ] The eight diagrams are present and match the behaviour observed in the slice
- [ ] No hand-written page states a configured value; they link `reference.md`, the ADRs and the glossary
- [ ] Every page ends with Portability; nothing under `product/` names these pages (`test` green)

## Comments

**2026-12-08, from the Retrospective spec.** This ticket is best run after the tickets of the
[Retrospective](../../evaluation-stage/spec.md), and is not blocked by them. If they are
resolved, the pass also covers the Retrospective page, and the Improvements that the slice's
Retrospective proposed for the Product documentation's sources (Skills, Agent definitions,
Product configuration) are checked here against what was applied.

**2026-12-08, from ticket 64.** The Work item state diagram (diagram 7) on
`run-and-next-work.md` was never seen rendered: `npm run check` does not parse Mermaid. Look at
it on GitHub in this pass. If the slice reaches a real usage-limit stop, check that its "Work
item stopped" cause matches what the page says.
