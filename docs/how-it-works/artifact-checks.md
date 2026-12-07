# Artifact checks: coverage and the Catalog consultation

Two checks read the Artifacts of a Delivery repository and fail a pull request that silently
drops a rule of the specification or skips a Catalog entry
([ADR-0009](../adr/0009-a-stage-sees-only-the-reference-material-it-is-entitled-to.md)). Each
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

The reuse rate of the run report is counted from the same rows.

## Where they run

The executors print one line per problem, as a GitHub annotation inside Actions, and exit
non-zero. They need the Product's dependencies installed, because they parse YAML.

- The Plan's coverage is the required check `plan-coverage` of every Delivery repository, run by
  its `checks` stub from the reusable workflow `delivery-checks` on every pull request and push
  to `main`. Until the Plan exists it has nothing to check and passes, except on a Planning
  pull request, which fails without one.
- The Skill `plan-and-epics` runs the same command in its self-check, so the Planning Agent
  finds an uncovered rule before its pull request opens.
- The epic-level coverage and the consultation become required checks with the Stages that
  propose their Artifacts: Stories and Architecture.

## Portability

Both checks read files only, with no call to GitHub, so they run the same on GitHub Enterprise
Cloud. When Catalog entries move to their own repositories, only the executor changes: it
follows the Catalog index to each entry's `capabilities.md` wherever that lives, and the core
is untouched.
