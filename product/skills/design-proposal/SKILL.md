---
name: design-proposal
description: Design the screens of one approved epic as HTML mocks written only with the design system's tags, every state of every screen declared, and a proposal that ties each screen to its Contract operations.
---

# Design proposal

A **design proposal** shows UI/UX every screen an epic's stories need, in every **state** a user
can meet: loading, empty, refused, waiting for a confirmation, done. A **screen** is one page or
one dialog flow a user reaches by a route. Each screen is a **mock**: an HTML page written like
an Angular template, only with the design system's `ds-` tags and their inputs, plus plain HTML
for text. The design system's static kit draws it; after you finish, the adapter renders every
state of every mock to an image, and the images are what the reviewer judges. The proposal
names components, inputs, data and behaviour, never code: the Code Agent builds the screens from
it.

In the commands below, `<product_scripts>` is `folders.product_scripts` of `work.json`, an
absolute path, and `<epic>` is its `subject`.

## Steps

1. **Read the epic and its stories.** Read `docs/specification.index.md`, the epic file under
   `docs/epics/` and every story of the epic under `docs/stories/`. Done when you have the
   stories with a Task on an `app` Target, and for each such Task the operations it names.
2. **Read the specification by its lines.** Read only these parts, each by the lines its index
   row gives, with your read tool's offset and limit:
   - the sections and user functions in those stories' `covers`, where the specification
     describes screens, fields, messages and who may act;
   - the rules those stories cover, and one hop more: every identifier in their "Cited by"
     column. Do not follow the citations of those.
   Done when you can list, for each screen, its fields, its actions, its messages and who sees
   what.
3. **Read the design system.** In your Reference material, find the Devkit entry
   `design-system` through `devkit/index.yaml` and read its description whole: the components
   with their inputs, the rules of use, the patterns, the request for a new component, and how a
   mock is written for the static kit. Read its example mock, and the frontend Standards through
   `standards/index.yaml`. Done when you know which component and pattern serves each part of
   each screen, and the rule identifier of each pattern you apply.
4. **Read the data.** For each operation of the `app` Tasks, read it in its Contract under
   `docs/contracts/`: what it returns, what it accepts, its refusals. Done when each field and
   each action of each screen has the operation that carries it.
5. **List the screens and their states.** Name each screen in kebab-case. For each, list every
   state worth showing: the main one first, then loading and load error, empty, each refusal the
   Contract or the rules give, each confirmation, the result of each action, and what a user
   without the right to act sees. Done when every acceptance criterion of the stories that a
   user sees on the screen is in a state.
6. **Fill the gaps of the design system.** Where no component or variant fits, use the nearest
   one, and keep an Open question naming the Standard rule on requesting a component, the use
   case, the screens and the states concerned. Use only the components the description lists;
   a component it does not list makes the render fail.
7. **Write the mocks.** One `mocks/<screen>.html` per screen, from
   [templates/mock.html](templates/mock.html), written as the description's section on mocks
   says: inputs as attributes with the components' input names, states declared in the
   `mock-states` meta tag, `data-when` on each element that shows only in some states. Every
   declared state is used by some `data-when`. Use realistic values from the specification's
   examples. The mock holds only `ds-` tags and plain HTML for text.
8. **Write the proposal.** Write `design.md` from [templates/design.md](templates/design.md):
   the screens table, then a section per screen with its data by operation, its component
   tree, its states table, its interactions table and the image of every state, then the badge
   mapping and the Open questions. An image is `screens/<screen>--<state>.png`; it does not
   exist yet, and the adapter renders it from your mock.
9. **Mark assumptions.** Wherever the stories, the specification or a Contract is silent and a
   screen depends on the answer, choose, mark the assumption on its line in `design.md`, and
   keep it for the body's Open questions (Product instructions).
10. **Self-check.** Walk the self-check below. Fix what fails and walk it again until all of it
    passes.
11. **Body.** Write the pull request body file from
    [templates/pull-request.md](templates/pull-request.md). Show each screen in its row by the
    image of its first declared state: the adapter renders it before the body is published.

## Self-check

- The design check passes. Run it as one command line, from the working tree:
  `node <product_scripts>/design.ts <epic>`. It prints `ok` when the front matter names the
  epic, its stories with an `app` Task and their Targets, every listed screen has its mock,
  every mock declares its states and uses each of them, no mock has a script, a `style`
  attribute or element, a URL or other HTML than text, `design.md` shows the image of every
  state of every screen and cites only operations of the `app` Tasks; it names each problem
  otherwise.
- Every tag of every mock is a component the design system's description lists, with inputs it
  lists.
- Every acceptance criterion a user sees is in a state of a screen.
- Each screen applies its pattern of the design system, and `design.md` names the rule.
- Every marked assumption has its Open question with the same number, and every Open question
  points at its marked line.
- You changed only `design.md` and the mocks of this epic.
