# Design proposal form

Map: [Release 1 map](../map.md)
Type: prototype
Status: open
Blocked by: 04, 09, 20

## Question

What form does a design proposal take, so that an agent can produce it from an epic's stories
and the UI/UX role can approve it in a pull request?

Compare at least: a written description of screens and flows in Markdown; a static mock built
from the design system's components that the reviewer can open; rendered images attached to
the pull request. Judge each on what UI/UX can actually assess in a review, how the reviewer
asks for a change in a way the agent understands, what the frontend code agent can take from
it without guessing, how it traces to stories and contract operations, and what it costs in
agent runs. Build the cheapest candidates for one story of the vertical slice and react to
them.

Needs the synthetic design system and a story with a user interface from "Synthetic pilot
inputs and the vertical slice", and the place where design proposals live from "Artifact
layout, ownership and traceability".

**2026-11-30, from "Synthetic pilot inputs and the vertical slice".**

- The design system is invented: tokens (colour, spacing, typography) and five or six
  components (button, form field, table, page layout, status badge, dialog), thin wrappers over
  Angular Material. Its description is written by "Write the synthetic inputs", which now
  blocks this ticket; its code is built with release 1.
- The prototype may use throwaway components. For the story with a user interface, write one
  by hand from the Depreciation specification.

**2026-12-02, from "Artifact layout, ownership and traceability".**

- Design proposals live in the delivery repository under `docs/designs/<epic-id>/`, owned by
  `@aidlc-sandbox/ui-ux`. The design system ships inside `devkit/app-template/` of the
  reference repository.

**2026-12-03, from "Methodology source for stage skills".**

- The `design-proposal` skill is written from AI-DLC's `refined-mockups` (mockups per screen,
  interactions, mapping to the design system) and `component-spec-template` (states, inputs
  and outputs, responsive behaviour), reworded for Angular. This ticket decides only how the
  proposal shows screens in a pull request; the skill's template follows that form.
- Accessibility comes from the frontend Standards (`FAC-nnn`), not from the skill.
