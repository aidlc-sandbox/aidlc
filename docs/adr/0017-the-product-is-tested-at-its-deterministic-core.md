---
status: accepted
---

# The product is tested at its deterministic core; Agents only by the planted cases

> Amended by ADR-0018 (2026-12-08): the Retrospective's Agent is checked by a deterministic
> check that every event of its evidence pack is cited by a Finding, and by its Gate. The
> planted cases stay the only check of the other Agents.

Runs call the product at `@main`, so a broken `main` breaks a Run in progress, and every real
Run costs usage budget and waits for Gates. We decided to test only what can be tested without
GitHub, Jira or a model. Every script of the product is TypeScript, run by Node.js 24 with type
stripping, and is split in two: a pure core that turns a snapshot of what GitHub and Jira
returned into a list of intended actions, and a thin executor that reads the snapshot and
applies the actions. Tests run on the pure core only, with hand-written fixtures and one case
per rule. Generators are checked against committed golden files, workflows by static analysis,
and Agent definitions and Skills by their schema. Nothing short of the vertical slice in the
sandbox runs the workflows end to end, and the five planted cases are the only check of what
Agents produce.

A workflow `test` in the home repository runs all of it, with no secret and no environment, on
every pull request and push, and the ruleset of `main` requires it. Changes to `product/` and
`.github/` go through a pull request; the admin bypass stays for documents and the map.

## Considered options

- **JavaScript with no type check.** Rejected. Snapshots and actions are nested objects from
  two APIs, and a wrong field would show only in the sandbox, where each error costs budget.
  TypeScript adds one dev dependency and one CI step, and no build step at run time.
- **Python.** Rejected. A second toolchain next to Node, which `gh-aw`, the frontend Target and
  Actions scripts need anyway, and no official GitHub SDK.
- **Fixtures recorded from the live APIs.** Rejected. They carry identifiers of the sandbox,
  age, and need recording again. Hand-written fixtures follow the shapes the prototypes saw. One
  exception (amended on 2026-12-13): the files `gh-aw` writes of a run, which the sandbox cannot
  record again without paying for an engine, are kept as copied from two real runs, outside
  `product/`, for the core of the Agent record on `gh-aw`.
- **A `replay` runtime** that copies a prepared output instead of calling the model, so the
  workflows run end to end at no usage cost. Cut for speed; it is the first remedy if the
  budget runs out during development.
- **A regression suite of Agents on fixed inputs.** Cut for speed. A changed Skill is checked
  by running its Stage again by hand on the slice and reading its planted cases.
- **Running workflows locally with `act`.** Rejected. It cannot reproduce environments, Apps,
  dispatches across repositories or rulesets.

## Consequences

- An executor is never tested on its own. A fixture that drifts from the real shape of an API
  answer is found by the Run in the sandbox, and fixed there.
- A change to `product.yaml` shows the CODEOWNERS and rulesets it derives in the diff of its
  pull request, through the golden files.
- The safe-triggering checklist becomes a script of invariants over the workflows, so a new
  workflow cannot drop the login guard or the `agent` environment unnoticed.
- The developer can still push to `main` past the required check; for `product/` and
  `.github/` that is a discipline, not a rule.
