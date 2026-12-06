# How the product itself is tested

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved

## Question

What does "tested" mean for the product's workflows, scripts, skills and agent definitions,
as opposed to the code the product generates?

Decide:

- **The deterministic parts:** "next work", the generators of CODEOWNERS, rulesets and
  `gh-aw` workflows, the path check, the reconciliations of the Jira mirror and of `review`,
  the run report. Which get tests, against what (snapshots, recorded API answers), and where
  the tests run.
- **The workflows themselves.** Whether anything short of a real run in the sandbox checks
  them.
- **Skills and agent definitions.** Whether the five planted cases are the only check of
  what Agents produce, and when they are run again after a skill changes.
- **What must be green** before a change to the product reaches `main`, given that Runs call
  the product at `@main`.
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

## Comments

**2026-12-06, graduated from the map's "Not yet specified".** Known so far:

- The five planted cases of the synthetic inputs each have a known right outcome (key in
  "Write the synthetic inputs"). Cases 1 and 2 can be read by a script from the catalog
  consultation, and case 4 from the `covers` of the stories.
- Case 4 also fails the rule and example test check on the code pull request when `EX-14`
  has no test ("Code stage quality bar").
- "Next work" is a function of a snapshot of the repositories, so it can be tested without
  GitHub (ADR-0011).
- The run report shows cases 1, 2 and 4 by script and lists the others for a check by hand
  ("Measuring the success criteria").
- The evaluation stage, with a judge and an improvement loop, is out of scope.

**2026-12-06, from "Jira approval path and trust".**

- The `record` job of `review` is eight checks over what Jira and GitHub return, so it can be
  tested against recorded answers. Its setup checklist already holds one live test, of
  Jira's error email.

**2026-12-06, from "Consistency across artifacts".**

- "Next work" gains rules to test: a Gap with no Amendment starts one; one open Amendment per
  Artifact; no new Work item on an Artifact under Amendment; a merged Amendment starts a
  Revision of each open pull request it answers that is older than the merge; an approved
  Contract that differs from a Target's copy starts a Code Work item (ADR-0016).
- Gaps are read from fixed headings of a pull request body written by an Agent, and a script
  lists the Artifacts that cite an amended one from front matter identifiers.

## Answer

The product is tested at its deterministic core, without GitHub, Jira or a model. Agents are
checked only by the five planted cases, and nothing short of the vertical slice in the sandbox
runs the workflows end to end. Decided with the developer on 2026-12-06; nothing here was run.
New [ADR-0017](../../../docs/adr/0017-the-product-is-tested-at-its-deterministic-core.md). The
glossary does not change.

**Language**

- Every script of the product is TypeScript, run by Node.js 24 with type stripping (stable
  since 24.12), with no build step. Only erasable syntax: no `enum`, `namespace` or parameter
  properties, and imports carry the `.ts` extension.
- Tests use `node:test`; `tsc --noEmit` type-checks scripts, tests and fixtures.
- Chosen over JavaScript, which would find a wrong field of an API answer only in the sandbox,
  and over Python, a second toolchain with no official GitHub SDK.

**The deterministic parts**

- Every script is a **pure core** and a **thin executor**. The core takes a snapshot (the
  objects GitHub and Jira returned, already read) and returns a list of intended actions:
  start this Work item, submit this review, move this issue to Done. The executor reads the
  snapshot and applies the actions.
- Tests run on the core only, with hand-written JSON fixtures shaped like the answers the
  prototypes saw, typed against the same types as the snapshot. No answers recorded live: they
  carry sandbox identifiers, age, and need recording again.
- One test case per rule named in a ticket or an ADR, for:
  - "next work" (ADR-0011), with the rules of Gaps and Amendments (ADR-0016) and the stop of
    a Work item ("When an agent cannot converge");
  - the path check;
  - the reconciliation of the Jira mirror;
  - `review`: the eight checks of `record` and bringing the Review issue in line (ADR-0015);
  - the run report, including planted cases 1, 2 and 4;
  - the specification index and the format check;
  - the list of Artifacts that cite an amended one;
  - the checks of the product's CI overlay: contract match, a test per covered rule and
    example, no catalog call outside `reuses`.
- Executors have no tests of their own; the Run in the sandbox covers them. The live test of
  Jira's error email stays in the setup checklist of `review`.

**Generators**

- CODEOWNERS and rulesets are compared against golden files committed with the tests,
  generated from the real `product/product.yaml` and the real Agent definitions. A change to
  the Approval matrix shows what it derives in the diff of its pull request. One command
  regenerates the golden files.
- `gh-aw` workflows keep the drift check of ADR-0013, plus `gh aw compile` in CI.

**The workflows**

- `actionlint` on every workflow of the home repository.
- A script of invariants turns the checklists of "Safe agent triggering in a public
  repository" and "Guardrails and audit" into checks: every job that runs an Agent uses the
  `agent` environment, carries the login guard and minimal `permissions`; no
  `pull_request_target`; actions pinned by SHA; stubs pass `secrets: inherit`.
- No `act`: it cannot reproduce environments, Apps, dispatches across repositories or
  rulesets.
- The only end-to-end test is the Run of the vertical slice. A broken workflow is fixed and
  re-run, as ADR-0011 recovers.

**Skills and Agent definitions**

- A schema check of the six Agent definitions: `model` in {opus, sonnet}, `effort` in {low,
  medium, high}, `tools` and `commands` from the abstract list, every listed Skill exists,
  `reads` and `writes` agree with the path check, `timeout` and `max_turns` present.
- A structure check of every Skill: steps, a template and a self-check.
- What Agents produce is checked only by the five planted cases, read in the run report. When
  a Skill changes, the developer runs the affected Stage again by hand on the slice (deleting
  its branch or dispatching) and reads that Stage's planted cases. Each re-run costs usage
  budget ("Model and effort per stage, and the usage budget"). No automatic re-run.

**What must be green before `main`**

- A workflow `test` in the home repository, with no secret and no environment, runs on
  `pull_request` and on `push` to `main`: tests, `tsc --noEmit`, golden files, `actionlint`,
  invariants, schema and structure checks, the drift check and `gh aw compile`.
- The ruleset of `main` requires it. Changes to `product/` and `.github/` go through a pull
  request; the admin bypass stays for `.scratch/` and `docs/`. For the developer, green before
  merge is a discipline, since the bypass also passes the check.

**Cut for speed** (also in the [register of cuts](../cuts.md))

| Cut | To take it up again |
| --- | --- |
| A security analyzer of workflows (`zizmor`) | One more step in the workflow `test`, with its findings triaged once. |
| A `replay` runtime that runs the workflows end to end at no usage cost | A `runtime: replay` in the environment file, whose adapter copies a prepared output from fixtures instead of calling `claude -p`. First remedy if the usage budget runs out during development. |
| A regression suite of Agents on fixed inputs | A dispatched workflow that runs each Stage's Agent on a frozen input and checks its planted cases and output structure; it needs the usage budget measured first. |

**Unverified**

- Type stripping on the Node.js that `actions/setup-node` installs for 24, and Octokit's types
  under `erasableSyntaxOnly`.
- Running `gh aw compile` in a workflow with no secret.

**Portability:** nothing here depends on the sandbox. In the corporate environment the
workflow `test` runs the same on GitHub Enterprise Cloud; the ruleset bypass goes to a named
release role, so the required check binds every change to `product/`. The golden files of
`gh-aw` workflows are regenerated with `engine: copilot` and the drift check still passes. The
planted cases stay the only check of Agents until the evaluation stage exists.
