# Code stage quality bar

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 03, 04

## Question

What must the code stage produce and prove before it asks the Tech Lead for review?

Decide: Quarkus or Open Liberty for the vertical slice; the project skeleton a microservice
starts from; the test approach and the coverage threshold; which checks run in CI before the
pull request is marked ready (build, tests, coverage, catalog reuse, standards); how Kafka and
PostgreSQL dependencies are handled in tests; and which deployment descriptors are generated
given that nothing is deployed to EKS.

The vertical slice also has a frontend target (Angular 19 on Node.js). Decide the same things
for it: the skeleton it starts from, the test approach and coverage threshold, the checks
before review, and when the frontend is checked against the real microservice instead of
mocks of its contract.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- The unit is one code pull request per story and per target, holding code, tests and
  deployment descriptors, approved by the Tech Lead alone.
- Code must conform to the contract approved in Architecture; conformance can be an automated
  check.
- The first code pull request on a new target carries its skeleton: from the devkit's
  archetype for a microservice, from the devkit's application scaffolder for a frontend
  application.
- A frontend code pull request also reads the approved design proposal.
- Code reads the integration specification only of the catalog entries that the architecture
  decisions name.

**2026-11-30, from "Synthetic pilot inputs and the vertical slice".**

- **Quarkus is chosen**, by the synthetic standards. That part of the question is settled.
- The microservice skeleton is a model Quarkus project that is copied and renamed; the
  frontend skeleton is a model Angular 19 application holding the design system. Both are
  built with release 1.
- The devkit has two backend libraries the code must use: uniform error responses and the
  standard envelope of Kafka events.
- Frontend code uses only design system components, never Angular Material directly and never
  hand-written colours. A lint rule can check it.
- Catalog microservices do not run. Tests replace them with mocks built from `integration.md`.
- The specification's worked examples are computed by script and are meant to become tests.
- The slice is one whole epic, so the code is assessed against the sections of the
  specification that the Plan assigns to that epic.

**2026-11-30, from "Agent runtime portability".**

- No subagents in release 1. If the Code stage needs delegation to reach the bar, say so here; it would return only through the portable `Task` tool.
- Agents never edit `.github/`, `.claude/`, `AGENTS.md` or `CODEOWNERS`. In `gh-aw`, `pom.xml` is protected by default, so the corporate Code stage needs an exclusion (untested).

**2026-11-30, from "Gate loop walking skeleton".**

- With the CLI adapter, a revision run on an App-authored pull request can run shell commands allowed by its tool allowlist. `claude-code-action` would have denied test runners there, which is one reason it was dropped (ADR-0007).
- The runner needs `bubblewrap` and `socat` for the subprocess scrub. Claude Code's full Bash sandbox does not work on hosted runners, so network limits during tests must come from elsewhere.

**2026-12-02, from "Artifact layout, ownership and traceability".**

- Each target is its own repository with CI from the product's overlay. A required CI check
  verifies that `src/main/contracts/` and the consumed contracts under `contracts/<provider>/`
  match the approved versions in the delivery repository. That check, not code ownership, stops
  a code pull request from changing a contract.
- The skeleton is the first commit, made by provisioning with the devkit's rename script; no
  code pull request carries it.
- The devkit's libraries are built from source and installed in the local Maven repository
  before the agent runs and before CI, so no package token reaches the agent.
- Business-rule tests carry the rule identifier in their name (`DEP-BR-045`).

**2026-12-02, from "Spec ingestion and catalog consultation".**

- A Code agent sees the `integration.md` of only those catalog entries named in the `reuses`
  of the architecture decisions for its target (ADR-0009). "Catalog reuse" as a check on code
  can therefore mean two things, to be decided here: code calls every entry in `reuses` for
  its target, and code calls no catalog microservice outside it.
- A Code agent that needs an entry outside `reuses` reports the gap in its pull request and
  does not integrate or rebuild it.

**2026-12-03, from "Methodology source for stage skills".**

- Code agents load `test-first` (Pocock's `tdd` without the user: the seams are the contract
  operations and the story's acceptance criteria) and walk a self-review on two axes,
  Standards and Spec, before writing the pull request body. The bar decided here should say
  which of its checks a script runs and which stay in that self-review.
- `code-service` and `code-app` hold no stack rules. Anything the bar needs about Quarkus,
  JUnit or Angular must come from the Standards or the Devkit, not from a skill.
