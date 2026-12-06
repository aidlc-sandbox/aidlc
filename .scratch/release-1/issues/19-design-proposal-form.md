# Design proposal form

Map: [Release 1 map](../map.md)
Type: prototype
Status: resolved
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

## Answer

A design proposal is a **Markdown file with screens rendered as images**. The agent writes the
Markdown and, for each screen, a static mock in HTML made of the design system's own `ds-`
tags. A product script renders every state of every mock to PNG, and the Markdown embeds the
images. UI/UX reviews the images inside the pull request. The code agent reads the Markdown and
the mocks. The developer chose this form from three candidates built for one hand-written story.

**What was compared**

The prototype is archived, never merged, on the branch `prototype/design-proposal-form`, under
`prototype/design-proposal-form/`:

    git show prototype/design-proposal-form:prototype/design-proposal-form/README.md

The story is DEP-E03-S04 "Release a submitted run", written by hand from sections 3 and 9 of
the specification. It covers four-eyes, exceptions to acknowledge, an outdated run, a
confirmation dialog and a return dialog, in nine states.

| | A: Markdown only | B: Markdown plus openable HTML mock | C: B with rendered PNGs inline (chosen) |
| --- | --- | --- | --- |
| What UI/UX can judge | Structure, states, wording, component choice; not hierarchy, density or spacing | Everything, interactively, but outside GitHub: a checkout or a preview deployment that does not exist | Everything visible, inside the pull request; a revision shows as an image diff (2-up, swipe, onion skin) |
| How the reviewer asks for a change | A line comment on the state's row: precise | Comments on HTML source lines, unfriendly to UI/UX | A line comment on the state's row or on the image line; an image region cannot take a comment |
| What the code agent gets | Component tree with inputs and operations: enough | `ds-` tags with their inputs read like an Angular template; the mock's simplifications must not be copied | Same as B |
| Cost | One run, about 1,000 words | Plus about 3,000 tokens of HTML per screen, plus a static kit to keep in step with the design system | B plus about 2 seconds of headless Chrome per state, about 100 KB per PNG |

**The form**

- **Layout in the delivery repository**, under `docs/designs/<epic-id>/`:
  - `design.md`: the artifact. Front matter `id` (the epic's identifier), `epic`, `stories`,
    `targets`, `operations`, `screens`. Body: a table of screens and dialogs (route, pattern of
    the design system, stories), then one section per screen with the data it shows by contract
    operation and field, the component tree, a table of states (condition, what changes), a
    table of interactions (action, operation, outcome), and under each the rendered images.
    It ends with the badge mapping of the epic's workflow states (pattern 5.5) and the Open
    questions.
  - `mocks/<screen>.html`: one mock per screen, dialogs included as states of the screen that
    opens them.
  - `screens/<screen>--<state>.png`: generated, never edited by hand.
- **How a mock is written.** It uses only `ds-` tags with the inputs the design system
  documents, plus plain HTML for text structure, as FDS-001 requires of the real application.
  It declares its states in `<meta name="mock-states">` and shows an element only in some
  states with `data-when`. It has no script and no `style` attribute. Data are invented but
  plausible and taken from the specification's examples where there are any.
- **The static kit.** A stylesheet and a small script that draw the `ds-` tags from their
  attributes with the design system's tokens and switch states by URL hash. It is written once
  by hand and ships next to the design system in `devkit/app-template/`. The design agent reads
  it through `devkit.design-system` ("Product configuration"). **Cut for speed:** only the
  light theme and one width (1280 pixels). Responsive behaviour is described in words, not
  rendered.
- **Rendering is the workflow's job, never the agent's.** After the design agent ends, on a
  proposal and on every revision, the adapter runs `product/scripts/render-mocks`, which
  renders each declared state with the Chrome preinstalled on `ubuntu-latest`, before it
  commits. The agent needs no browser, MCP or tool beyond file editing (ADR-0006), and the
  images always match the mocks. The script fails when a mock has a script or `style`
  attribute of its own, or a state that no element uses.
- **Revision.** The reviewer comments on the line of the state or of its image in `design.md`
  and asks for changes. The agent edits `design.md` and the mock, and the re-rendered PNGs show
  as image diffs on the next push.
- **Code stage.** `code-app` reads `design.md` and the mocks, not the PNGs. The images are for
  people, and runtimes that take no images lose nothing.
- **Traceability.** The traceability script checks that every story with a task on a frontend
  target appears in the `stories` of its epic's design proposal, and that every operation in
  the proposal is in the target's contract.
- **Missing component.** When no component of the design system fits, the mock uses the
  nearest one, and the proposal records a gap report naming FDS-006 and the use case. The
  agent never invents a tag.
- **The `design-proposal` skill** follows this form: its template is the skeleton of
  `design.md` plus an example mock, and its self-check walks the states of every story's
  acceptance criteria against the states table.

**Cut for speed**

- No preview deployment of the mocks (GitHub Pages per pull request). A reviewer who wants
  the interactive mock opens it from a checkout.
- No dark or high-contrast theme, no second width, no Figma.

**Portability**

The form, the mocks and the render script carry over unchanged. Chrome is on GitHub-hosted
runners of GitHub Enterprise Cloud too, and images in private repositories render in pull
requests for members. Rendering is a workflow step, so it does not depend on the runtime, and
a Copilot agent writes the same HTML. What changes is the static kit. It must be rewritten
over Northwind Lending's real design system and kept in step with it, by hand or generated from
its component library. If the corporate UI/UX team works in Figma, a link to a Figma frame
cannot replace the rendered images in a review, and that would need its own decision.

## Comments

**2026-12-06, from the consistency review.** Superseded by
[Consistency across artifacts](37-consistency-across-artifacts.md): a missing component of the
design system is an Open question that names FDS-006 and the use case, not a "gap report". It
is no Gap: the Devkit belongs to no Stage, so there is nothing to amend.
