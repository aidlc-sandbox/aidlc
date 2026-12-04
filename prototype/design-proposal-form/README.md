# PROTOTYPE: design proposal form

Throwaway. Answers the question of the ticket "Design proposal form": what form does a design
proposal take, so that an agent can produce it from an epic's stories and UI/UX can approve it
in a pull request?

Three candidates for one hand-written story of the vertical slice,
[DEP-E03-S04 Release a submitted run](docs/stories/DEP-E03/DEP-E03-S04.md):

| Variant | Form | Files |
| --- | --- | --- |
| A | Markdown only: screens as component trees, states, interactions, low-fidelity text wireframes | [docs/designs/DEP-E03-a-markdown/](docs/designs/DEP-E03-a-markdown/design.md) |
| B | Markdown plus a static HTML mock written with the design system's own `ds-` tags and inputs, styled by a mock stylesheet | [docs/designs/DEP-E03-b-mock/](docs/designs/DEP-E03-b-mock/design.md) |
| C | B, with each screen state rendered to PNG by a script and embedded in the Markdown | [docs/designs/DEP-E03-c-images/](docs/designs/DEP-E03-c-images/design.md) |

`ds-mock/ds-mock.css` stands in for a static kit of the design system: it styles the `ds-`
tags by their attributes so that a mock reads like an Angular template. Written once by hand;
in the product it would ship in `devkit/app-template/`.

Render the images of C:

    ./render.sh

The story, the epic identifier `DEP-E03` and the contract operation names are invented for the
prototype.
