# Code stage quality bar

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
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

**2026-12-06, from the consistency review.**

- Superseded by [Stage orchestration](11-stage-orchestration.md): the last job of the target's
  CI marks a draft ready when every check is green, not the adapter.
- Superseded by [Reviewer experience on GitHub](35-reviewer-experience-on-github.md): "The
  Tech Lead only ever sees green pull requests" no longer holds. When a draft stays red the
  App requests the owning team's review, and a "Request changes" review has the Agent fix it.

## Answer

The bar is the Standards, minus three checks cut in the sandbox, plus three checks of the
product. Quarkus was already settled by `TEC-003` and `TEC-004`. Most of what the question
asked (coverage threshold, test stack, mocks of other microservices, deployment descriptors,
design system lint, accessibility checks) is already a rule of the synthetic Standards. What
is decided here is who enforces each rule, which ones a script runs in the sandbox, and what
the product adds on top.

**Where the checks live**

- **Checks the Standards require live in the Devkit's templates.** `service-template` carries
  `./mvnw verify` with the formatter check (`COD-001`), the ArchUnit layer test (`COD-002`),
  the tests and the JaCoCo threshold. `app-template` carries `npm run lint` and `npm test`,
  with ESLint and Stylelint holding the design system rules (`FDS-004`), Prettier (`FCO-013`),
  Jest with its coverage threshold (`FCO-012`) and `jest-axe` (`FAC-013`). They reach a target
  through provisioning's renamed copy, which is how they would reach it in the company.
- **Checks of the product live in the product's CI overlay**: contract match, rule and
  example tests, catalog reuse and deployment descriptor validation (below). They hold
  nothing that a Standard says, so they do not change when the Standards are replaced.

**Cut in the sandbox, for speed.** Each cut is a declared deviation of the synthetic Devkit.
The rules still apply and fall to the self-review and the Tech Lead.

- The static analysis gate (`DEL-008`, including the complexity limits of `COD-013`): it
  would need SonarCloud or a similar service.
- Dependency and image vulnerability scanning (`SEC-012`).
- Building the container image (`DEL-009`).
- Coverage of new and changed code only (`DEL-007`). The threshold is 80 % line coverage of
  the **whole module**: `jacoco:check` in `verify`, `coverageThreshold` in Jest. Every module
  starts empty in release 1, so the two measures differ little. The same reports feed the
  "Test coverage" success criterion.

**Tests**

- Business rules are tested by unit tests without the framework. REST operations, topics and
  repositories are tested by `@QuarkusTest` integration tests (`DEL-006`, `TEC-012`).
- Kafka and PostgreSQL come from Quarkus Dev Services, as containers on the runner, both in
  the agent's own run (`test-first` runs the tests) and in CI.
- Catalog microservices are replaced by WireMock stubs, and their events by in-memory
  connectors, built from the payload examples of their `integration.md` (`INT-017`).
- **Unverified risk:** Docker under the adapter's subprocess scrub (`bubblewrap`) in the agent's
  run. The first Code run verifies it.
- The frontend never meets the real microservice in release 1. Its typed client is generated
  from the contract copy under `contracts/<provider>/` and tested with `HttpTestingController`.
  The two sides are held together only by the contract match check that each target runs. No
  end-to-end test is written: cut for speed.

**Checks of the product (required on every code pull request)**

| Check | Target | What fails it |
| --- | --- | --- |
| Contract copies | both | Contracts under `src/main/contracts/` or `contracts/<provider>/` differ from the approved versions in the delivery repository (decided in "Artifact layout, ownership and traceability"). |
| OpenAPI match | microservice | The document served at `/q/openapi` differs from `src/main/contracts/openapi.yaml` (`INT-001`). A test in `service-template` runs it. AsyncAPI conformance is not checked by a script: cut for speed, left to the self-review and the Tech Lead. |
| Rule and example tests | microservice | A `DEP-BR-nnn` in the story's `covers` has no test carrying its identifier in the name or `@DisplayName`, or an `EX-nn` of a covered section has no test carrying its identifier (`COD-015`). This also checks planted case 4 (`EX-14`). |
| Catalog reuse | microservice | A REST client or topic configured in `application.properties` matches the `integration.md` of a catalog entry outside the `reuses` of the target's architecture decisions. The script reads every catalog entry's `integration.md`, which the agent itself never sees. |
| Deployment descriptors | microservice | `kustomize build` of each overlay or `kubeconform` on its output fails. `service-template` carries the `deploy/` base and the `dev`, `test` and `prod` overlays (`DEL-010`, `DEL-011`), renamed by provisioning. A story changes them only when its configuration changes. No cluster is touched. |

"Every entry in `reuses` is called" cannot hold for one pull request, because a story usually
needs only some of them. It is measured once on the approved epic, by "Measuring the success
criteria".

**When a pull request is ready**

- The agent has `./mvnw verify`, or `npm run build`, `lint` and `test`, green in its own run
  before the adapter opens the pull request.
- The adapter opens the pull request as a **draft** and marks it ready for review when every
  required check passes. The Tech Lead only ever sees green pull requests.
- What happens when CI stays red (another run, how many rounds, who is told) belongs to
  "Stage orchestration" and to the fog "When an agent cannot converge".

**Self-review.** Whatever no script checks is left to the Standards and Spec self-review of
`test-first`: amounts and rounding (`COD-006`, `COD-007`), the injected `Clock` (`COD-008`),
immutability (`COD-004`), the complexity limits, observability, security, i18n and pull
requests under 400 lines (`DEL-002`). How the self-review reaches the Tech Lead belongs to the
fog "Reviewer experience". No subagent is needed to reach the bar.

**Portability:** the Devkit templates are replaced by Northwind Lending's real
`service-template` and `app-template`, which bring the real pipeline, including the static
analysis gate, vulnerability scanning, image build and coverage of changed code that the
sandbox cuts. The product's overlay checks carry over unchanged. Under `gh-aw` the agent
needs Docker for Dev Services inside its sandbox, and `pom.xml` needs the protected-files
exclusion already noted (both untested).
