# 75: Correct the Product documentation after the slice

**What to build:** one correcting pass over `docs/how-it-works/` so it describes the Product as it actually ran. Every page and all eight Mermaid diagrams are checked against the code and the slice's evidence; anything the build changed is corrected; `reference.md` stays generated. See the spec, section "Documents for people" (Product documentation); user stories 126–128, 132.

**Blocked by:** 74

**Status:** ready-for-agent

- [ ] All pages listed in the spec exist: README index, overview, repositories, run and next work, gate, amendments, jira, agents and runtimes, guardrails and audit, measuring, testing, reference
- [ ] The eight diagrams are present and match the behaviour observed in the slice
- [ ] No hand-written page states a configured value; they link `reference.md`, the ADRs and the glossary
- [ ] Every page ends with Portability; nothing under `product/` names these pages (`test` green)
