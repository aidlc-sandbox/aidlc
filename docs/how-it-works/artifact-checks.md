# Artifact checks: coverage, the Catalog consultation, Architecture, stories, designs and the Retrospective

These checks read the Artifacts of a Delivery repository and fail a pull request that silently
drops a rule of the specification, skips a Catalog entry, cites a Standards rule that does not
exist, proposes a Target that cannot be created, gives a Task an operation no Contract has or
leaves a state of a screen undrawn, and a Retrospective that leaves a recorded problem
unexplained
([ADR-0009](../adr/0009-a-stage-sees-only-the-reference-material-it-is-entitled-to.md),
[ADR-0010](../adr/0010-the-product-configuration-is-the-single-source.md),
[ADR-0018](../adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md)). Each
is a pure core over the parsed front matter, with a thin executor run from the root of the
Delivery repository. The Skills' self-checks call the same executors, so an Agent sees the
same verdict the Gate will.

```mermaid
flowchart LR
  index[/Specification index/] --> coverage[Coverage check]
  plan[/Plan: excludes/] --> coverage
  epics[/Epics: covers/] --> coverage
  stories[/Stories: epic, covers/] --> coverage
  catalog[/Catalog index and capabilities at the pinned tag/] --> consultation[Catalog consultation check]
  devkit[/Devkit index/] --> consultation
  decisions[/Architecture decisions: reuses, consultation/] --> consultation
  standards[/Standards at the pinned tag/] --> decisionsCheck[Decisions check]
  decisions --> decisionsCheck
  manifest[/Repository manifest/] --> manifestCheck[Manifest check]
  contracts[/Contracts/] --> manifestCheck
  devkit --> manifestCheck
  stories --> storiesCheck[Stories check]
  index --> storiesCheck
  manifest --> storiesCheck
  contracts --> storiesCheck
  stories --> designsCheck[Designs check]
  manifest --> designsCheck
  designs[/Design proposals: design.md, mocks, screens/] --> designsCheck
  retrospective[/Retrospective: findings/] --> retrospectiveCheck[Retrospective check]
  pack[/Evidence pack: events, applied Improvements/] --> retrospectiveCheck
```

## Coverage

`product/scripts/coverage.ts` has two levels. Only rules count: an example, a user function or
a section in `covers` is a citation for the reader, not an obligation.

- **`plan`**, for the Planning pull request. It reads the rules from the Rules table of the
  [Specification index](specification.md). Every rule must be in the `covers` of at least one
  epic, or listed in the Plan's `excludes` with its `rule` and a non-empty `reason`. "At least
  one", because a rule such as four-eyes touches several epics. An exclusion of a rule the
  specification does not have, a rule excluded twice and a rule both excluded and covered are
  errors too.
- **`epic <epic-id>`**, for that epic's Stories pull request. Every rule in the epic's
  `covers` must be in the `covers` of at least one story whose `epic` is the epic's `id`. An
  epic has no `excludes`: the Plan decides what is out of the Run.

Every uncovered rule is reported by its identifier, on the Plan or on the epic.

## The Catalog consultation

`product/scripts/catalog-consultation.ts` takes a checkout of the Reference repository at the
pinned tag, reads its Catalog index, each entry's `capabilities.md` and the Devkit index, and
checks the architecture decisions under `docs/adr/`:

- exactly one decision carries `consultation`; with none, or with two, the check fails and
  names them;
- its rows equal the Catalog entries, one row each, with outcome `reused`, `rejected` or
  `not-relevant`;
- a `reused` row cites at least one capability of its entry (`CAP-n`, as its `capabilities.md`
  defines it) and nothing else; a `rejected` row cites a reason, usually a "When not to use"
  bullet; a `not-relevant` row needs no citation, so it can be given from the index alone;
- the `reused` entries equal the union of the Catalog entries in the decisions' `reuses`. An
  identifier in `reuses` that is neither in the Catalog nor in the Devkit is an error; Devkit
  entries are not consulted.

The reuse rate of the [run report](measuring.md#the-five-criteria) is counted from the same rows.

## Architecture decisions and the manifest

`product/scripts/architecture.ts` takes the same checkout of the Reference repository and has
two commands.

- **`decisions`** reads every decision under `docs/adr/`:
  - `id` is `<code>-AD-nnn`, with the code of the Specification index, unique, and the file is
    named `<id>-<slug>.md`;
  - `status` is `accepted`, because approving the pull request accepts the decision as
    written, or `superseded` once an Amendment replaces it;
  - `standards` lists the Standards rules the decision applies and `deviates-from` those it
    cannot follow. Each is a rule heading of a Standards file at the pinned tag, none is in
    both lists, and each deviation is named in the body, where it is argued;
  - `reuses` and `targets` are lists, and `targets` names Targets of the manifest;
  - the body has the sections Context, Decision, Considered options and Consequences, in this
    order.
- **`manifest`** reads `docs/repositories.yaml` and the Contracts under `docs/contracts/`:
  - the manifest validates against its
    [schema](../../product/schemas/repository-manifest.schema.json), which admits no permission,
    team or ruleset;
  - Target identifiers and repository names are unique, each `scaffolder` is an identifier of
    the Devkit index, each `decision` is a decision under `docs/adr/`, and `consumes` names
    other Targets that have a Contract;
  - every `service` has a Contract, an `app` has none of its own, and every Contract folder is a
    Target's;
  - a Contract folder holds only `openapi.yaml`, OpenAPI 3.1, and `asyncapi.yaml`, AsyncAPI
    3.0. Every operation has an identifier, unique in its Target, because a Task names an
    operation as `<target>#<operationId>`.

The manifest check passes only when the Devkit index at the pinned tag lists every scaffolder
the manifest names. The Architecture Agent reports a missing scaffolder as a Gap. Provisioning runs the
same check again on `main` before it creates any Target repository
([The repositories of a Run](repositories.md#provisioning-the-target-repositories)).

## Stories and their Tasks

`product/scripts/stories.ts` reads the stories under `docs/stories/`, with the Specification
index, the epics, the decisions, the manifest and the Contracts of the same repository. It
needs no Reference material: Stories never see it. It has two forms.

- **`<epic-id>`**, for that epic's Stories pull request. The epic must exist and have at least
  one story, and the epic-level [coverage](#coverage) must pass.
- **`all`**, for any other pull request: every story, and the coverage of every epic that has
  stories. With no story yet it has nothing to check.

For each story:

- `id` is `<epic>-Smm`, unique, and the file is named `<id>-<slug>.md`. `epic` is the epic its
  identifier names, and an epic under `docs/epics/`;
- `covers` cites only identifiers of the Specification index, and `decisions` only architecture
  decisions;
- `tasks` lists at least one Task, numbered `<story>-T1`, `<story>-T2`, ... in order. A Task
  carries only `id`, `target` and `operations`. Its `target` is a Target of the manifest. Each
  operation is `<target>#<operationId>`, belongs to the Task's Target or to one it `consumes`,
  and is an operation of that Target's Contract, OpenAPI or AsyncAPI;
- the body has the sections Story, Acceptance criteria and Tasks, in this order. The acceptance
  criteria are written as Given, when, then, and each Task has its `### <task id>` heading;
- the body names no file of a Target: a path under `src/`, or a folder and a file with a source
  extension. A link to a Markdown Artifact of the Delivery repository is not a file of a Target.

An operation the story needs and no Contract has is a Gap on that Contract. The Agent leaves
it out of `operations`, so the check stays green while the Gap is open.

## Design proposals

`product/scripts/design.ts` reads the design proposals under `docs/designs/`, with the stories
and the manifest of the same repository. Its core is
[`core/design.ts`](../../product/scripts/core/design.ts). It has three forms.

- **`<epic-id>`**, the self-check of the Skill `design-proposal`, before the images exist. The
  epic must have a design proposal.
- **`<epic-id> --rendered`**, for that epic's Design pull request: the same, and `screens/`
  holds exactly one image per screen and state.
- **`all`**, for any other pull request: every design proposal, with its images. With no
  design yet it has nothing to check.

For each folder `docs/designs/<epic>/`:

- it is named after an epic with at least one story whose Task names an `app` Target; an epic
  without one skips Design;
- it holds only `design.md`, `mocks/<screen>.html` and `screens/<screen>--<state>.png`;
- the front matter of `design.md` has `id` and `epic` set to the epic, `stories` listing exactly
  the epic's stories with an `app` Task, `targets` exactly their `app` Targets, and `screens`
  the kebab-case name of every screen;
- the body opens with the section Screens and ends with Badge mapping and Open questions;
- it shows `screens/<screen>--<state>.png` for every declared state of every screen, and no
  other image of `screens/`;
- every Contract operation it cites, `<target>#<operationId>`, is an operation of an `app`
  Task of the epic;
- every screen has its mock, and every mock is a screen. A mock has no script or event handler,
  no `style` attribute or element, no URL with a scheme and no element but `ds-` tags and plain
  HTML for text; it declares its states in `<meta name="mock-states">`, and each declared state
  is used by a `data-when`, and each used one declared.

Which `ds-` tags exist is the static kit's knowledge: the
[renderer](agents-and-runtimes.md#design-the-rendered-images) fails on a tag the kit does not
draw.

## The Retrospective

`product/scripts/retrospective-check.ts` reads the front matter of `docs/retrospective.md` and
the [evidence pack](measuring.md#the-evidence-pack) committed next to it as
`docs/retrospective/evidence.json`. Its core is
[`core/retrospective-check.ts`](../../product/scripts/core/retrospective-check.ts). Without a
Retrospective it has nothing to check and passes. It never judges whether a cause is right:
that is the Gate's, where the [Product steward](ownership.md#the-product-steward) asks for
changes when a Finding is wrong.

It fails on:

- an event of the pack that no Finding cites in its `evidence`;
- a missing or malformed pack, which the Retrospective cannot explain;
- `findings` missing or not a list, a Finding that is not a mapping, and a duplicate `id`;
- an `id` of the Retrospective that is not `<code>-RETRO`, and a Finding's `id` or an
  `improvement` that is not `<code>-Fnn` or `<code>-Inn` with that code;
- an unknown `kind`, which is `friction` or `missed-by-gate`, and a `cause` that is not one of
  the core's `CAUSES`. Planning and Architecture are never a cause: inside a Run an Amendment
  already corrected them;
- a `friction` Finding with no `evidence`, and `evidence` that names an event the pack does not
  hold;
- a `missed-by-gate` Finding whose `breaks` does not name the approved `artifact` and the
  self-check item or Standards `rule` it breaks;
- a cause that lands on one file (`standards`, `catalog`, `devkit`, `agent-definition`, `skill`,
  `instruction-file`, `configuration`) with no `target`; a `target` that is not a `repository`
  and a `path`, or names a repository other than the Home and the Reference repository whose
  Improvements the pack read;
- an `improvement` on a Finding whose cause is `none`;
- Findings that share an `improvement` with a different `cause` or `target`;
- a `recurred-after` that names no applied Improvement of the pack, or one that did not change
  the Finding's `target` before its earliest event;
- a `friction` Finding with no `recurred-after` whose `target` an applied Improvement changed
  before the Finding's earliest event.

Dates compare as instants: a commit's date carries its offset, an event's is UTC. Every orphan
event is named with its kind and link, and every malformed Finding with each of its problems,
so the Revision knows all there is to fix.

## Where they run

The executors print one line per problem, as a GitHub annotation inside Actions, and exit
non-zero. They need the Product's dependencies installed, because they parse YAML. Which of
them a Delivery repository's ruleset requires is its baseline
([reference](reference.md#baseline-per-kind-of-repository)).

- The Plan's coverage is the check `plan-coverage` of every Delivery repository, run by
  its `checks` stub from the reusable workflow `delivery-checks` on every pull request and push
  to `main`. Until the Plan exists it has nothing to check and passes, except on a Planning
  pull request, which fails without one.
- The Skill `plan-and-epics` runs the same command in its self-check, so the Planning Agent
  finds an uncovered rule before its pull request opens.
- The Architecture checks are the checks `architecture-decisions`,
  `catalog-consultation` and `repository-manifest` of every Delivery repository, from the same
  workflow. Each first checks out the Reference repository at the tag the environment file of
  the organization pins. Before the decisions or the manifest exist they pass, except on an
  Architecture pull request, which fails without them.
- The Skills `architecture-decision` and `contract` run the same three commands in their
  self-checks, with the Agent's own copy of the Reference material.
- The stories check is the check `stories` of every Delivery repository, from the
  same workflow. It runs `all` on every pull request. On a Stories pull request,
  `aidlc/stories/<epic>`, it also runs the form for that epic, which fails until the epic has
  stories that cover it.
- The Skill `story-with-tasks` runs `stories.ts <epic>` in its self-check.
- The designs check is the check `designs` of every Delivery repository. It runs `all`
  on every pull request, and on a Design pull request, `aidlc/design/<epic>`, or an Amendment
  of a design proposal, `aidlc/amend/design/<epic>-<n>`, also `<epic> --rendered`.
- The Skill `design-proposal` runs `design.ts <epic>` in its self-check.
- The Retrospective check is the check `retrospective` of every Delivery repository,
  run on every pull request with no token. Without a Retrospective it passes, except on the
  Retrospective's own pull request, `aidlc/retrospective/<code>`, which fails without one. A
  Delivery repository created before the check existed runs it from the same reusable workflow,
  but its ruleset does not require it: nothing migrates a created repository
  ([Who approves what](ownership.md#the-product-steward)). It was added by hand to the ruleset
  of the Vertical slice's Delivery repository.

## Portability

The checks read files only, with no call to GitHub, so they run the same on GitHub Enterprise
Cloud. There the Reference repository is private, and the checkout of it in the Delivery
repository's checks needs a token that can read it. When Catalog entries move to their own repositories, only the executor changes: it
follows the Catalog index to each entry's `capabilities.md` wherever that lives, and the core
is untouched. The Retrospective check reads only the Delivery repository, so it needs no token
anywhere; on `gh-aw` the Retrospective and its pack are the same files.
