# 60: Design proposes screens with rendered states

**What to build:** when an epic's stories are on `main` and a Task names an `app` Target, the Design Agent proposes the epic's design under `docs/designs/<epic-id>/`: `design.md` (screens table; per screen its data by Contract operation, component tree, states table and interactions table, each with rendered images; badge mapping; Open questions), one HTML mock per screen in `mocks/` using only `ds-` tags with states declared in a meta tag and `data-when`, and no script or `style` attribute. After the Agent, the adapter renders every declared state of every mock to PNG in `screens/` with headless Chrome and the Devkit's static kit; the render fails on a script, a `style` attribute or an unused state. The body shows the first rendered state inline; a Revision shows as image diffs. A missing design-system component is an Open question naming the Standard and the use case. The Gate is UI/UX's. See the spec, user stories 15, 39, 77–79; sections "Artifacts, identifiers and formats" (Design proposal), "The Claude Code adapter" (After the Agent). Prior art: `prototype/design-proposal-form`.

**Blocked by:** 56, 59

**Status:** ready-for-agent

- [ ] `design` definition (`sonnet`, `medium`) and the `design-proposal` Skill; it reads the design system, its static kit and the frontend Standards
- [ ] Epics with no `app` Task skip Design
- [ ] The renderer produces one PNG per screen and state, and refuses each of the three violations with a message
- [ ] A Revision that changes a mock shows changed PNGs in the pull request diff
