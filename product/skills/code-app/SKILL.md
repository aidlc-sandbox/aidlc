---
name: code-app
description: Implement one story's Tasks on an app Target, test-first, as the epic's approved Design draws its screens, inside the skeleton provisioning committed, then review the change against the Standards, the Design and the story before writing the pull request body.
---

# Code on an app

The story says **what** the user can do, the Design **how the screens look and behave**, and the
Standards and the Devkit **how** code is written here. You add the story's screens to an
application that already builds: provisioning created it from the Devkit's template, and
earlier stories may have added to it. Its Contract copies are already in line with the approved
Contracts, its dependencies are installed, and you never change either. A rule of a Standard is
never weakened to make the build pass: if the build fails, the code is wrong.

In the commands below, `<product_scripts>` is `folders.product_scripts` of `work.json`, an
absolute path, `<work.json>` is the absolute path of `work.json` itself (in `input/` of your
view), and `<delivery>` is `delivery.folder`. Every path under `docs/` below is in `<delivery>`.

## Steps

1. **Read the story.** Read `work.json`, then the story file under `docs/stories/` whose `id` is
   its `subject`. Note its `covers`, its `decisions`, its acceptance criteria and its Tasks
   listed in `tasks`, with the operations each one names. Done when you can list, for each
   Task, the operations its screens call.
2. **Read the Design.** Read `docs/designs/<epic>/design.md`, then the mock in `mocks/` of every
   screen whose Stories column names this story. For each screen note its route, its pattern,
   its component tree with each component's inputs, every state with its condition and what the
   user sees, every interaction with its operation and outcome, and the badge mapping. Read the
   decisions its Open questions record. Done when you can list, for each screen of the story,
   its states and the operation behind each interaction.
3. **Read the specification by its lines.** Read `docs/specification.index.md`, then only
   these parts of `docs/specification.md`, each by the lines its index row gives, with your
   read tool's offset and limit:
   - every section, rule, example and user function in the story's `covers`;
   - one hop more: for each rule in `covers`, every identifier in its "Cited by" column. Do not
     follow the citations of those.
   Done when you know what the user sees when each rule holds and when it is broken.
4. **Read the decisions and the Standards.** Read the decisions the story names in `docs/adr/`,
   then `standards/index.yaml` and every frontend Standard of your Reference material. Keep the
   rule identifiers the decisions cite. Done when you know which rules govern the pages,
   components, texts, amounts, client, errors, accessibility and tests you will touch.
5. **Read the Contract copies and the Devkit.** In the working tree, read the operations of the
   Tasks in `contracts/<provider>/openapi.yaml`, with their schemas, parameters and response
   codes; `npm run client` generates their types into `src/app/api/`, which is never committed.
   Then read the Devkit: `devkit/index.yaml`, the application template's `README.md`, its
   `example` feature (routes, pages, client, and the spec next to each) and the design system's
   `design-system/README.md`, with the inputs of each `ds-` component in
   `src/app/design-system/` of the working tree. Done when you know which files of which folder
   each screen needs, following the example.
6. **Read the application.** Search the working tree for what earlier stories built that this
   story extends: features, routes, the navigation in `src/app/app.config.ts`, shared code.
   Reuse it; change it only where this story changes its behaviour.
7. **Write test-first.** Follow your Skill `test-first`, one state or one interaction of one
   screen at a time, until every screen of the story is built in every state the Design draws.
   As the Devkit's example does it:
   - each feature in `src/app/features/<feature>/`, with its routes file, `pages/`,
     `components/` and `data-access/`, loaded from `src/app/app.routes.ts`, and its pages in the
     navigation when the Design puts them there;
   - every call through a typed client in `data-access/`, typed from `src/app/api/`, never
     `HttpClient` in a component; a problem response through `core/problem.ts`;
   - the interface only from the `ds-` components exported by `src/app/design-system`, the
     application's own components composed of them, and plain HTML for text. Where the Design
     needs a component or variant the design system does not have, use the nearest one and
     report a Gap on the Design (FDS-006); never build one, restyle one or reach Angular
     Material;
   - every user-visible text marked for translation, every amount and date shown with the
     locale-aware pipes, never recalculated in the browser;
   - styles only in a component's stylesheet, with the `--ds-` tokens.
   Never install, remove or update a dependency, and never change the lint, test, build or
   design system configuration: the path check refuses the whole change.
8. **Build.** Run `npm run build`, then `npm run lint`, then `npm test`, each as one command
   line from the working tree. Fix and run them again until all three pass. When only the
   format check of `npm run lint` fails, run `npm run format` and lint again. `npm test` fails
   below the template's coverage threshold: add a test for a behaviour the slices left untested, never one that
   only reaches the figure. To run one spec while you work, run
   `npm test -- --coverage=false <path of the spec>`.
9. **Mark assumptions.** Wherever the story, the Design, the specification or a Contract is
   silent or ambiguous and the code depends on the answer, choose, mark the assumption in a
   comment on the line it concerns as `Assumption Q<n>: <what, and why>`, and keep it for the
   body's Open questions (Product instructions).
10. **Self-check.** Walk the self-check below. Fix what fails and walk it again until all of it
    passes.
11. **Self-review.** Read your whole change once more, on two axes, and fix what you find:
    - **Standards:** each rule of the frontend Standards that your change touches holds, the
      ones no check runs above all: the page layout and its one primary action, the list and
      detail and form patterns, button variants and labels, confirmation of irreversible
      actions, status badges, feedback after an action, keyboard operation, focus in dialogs
      and after navigation, labels, live regions, texts for translation, locale-aware amounts
      and dates, the typed client, and a change under the size a Standard sets for a pull
      request;
    - **Design and Spec:** every screen of the story matches its mock in every state, every
      interaction calls the operation the Design names, every acceptance criterion of the story
      is met and proved by a test, and nothing beyond the story was built.
    Keep what you could not fix as an Open question.
12. **Body.** Write the pull request body file from
    [templates/pull-request.md](templates/pull-request.md).

## Self-check

- `npm run build`, `npm run lint` and `npm test` pass in your run, the coverage threshold
  included.
- The Contract and design-system checks pass. Run them as one command line, from the working
  tree: `node <product_scripts>/target-checks.ts self-check <work.json>`. It prints a line
  starting with `ok` for each check when the Contract copies equal the approved Contracts and
  every template outside `src/app/design-system/` uses only `ds-` components, the
  application's own components and plain HTML for text; it names each problem otherwise.
- Every state the Design draws for the story's screens is rendered by a test, and each such
  test runs `axe` on it and expects no violation.
- Every OpenAPI operation of the Tasks is called through a typed client, and a test answers it
  with `HttpTestingController` from the Contract's schema, an error response included.
- Every rule or example in `covers` that a screen decides or shows itself, such as a validation
  or a displayed figure, has a test whose name carries its qualified identifier, such as
  `DEP-BR-036`.
- Every component you wrote has the application's prefix and is composed of `ds-` components;
  you changed no file of `src/app/design-system/`.
- Every marked assumption has its Open question with the same number, and every Open question
  points at its marked line.
- You changed only paths of `writes`: no Contract copy, no dependency, no configuration, no
  workflow and no agent configuration.
