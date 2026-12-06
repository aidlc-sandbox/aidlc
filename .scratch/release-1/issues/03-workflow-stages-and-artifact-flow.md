# Workflow stages and artifact flow

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved

## Question

Which stages does the workflow have, in what order, and what goes in and out of each?

The brief names the artifacts (planning, epics, stories and tasks, architecture decisions,
microservice code) and who approves them, but not the sequence. Decide: the list and order of
stages; where architecture decisions sit relative to epics and stories; what "planning" is as
an artifact distinct from epics (the term is fuzzy and needs a glossary entry); what each stage
reads and writes; how many pull requests a stage opens (one per stage, per epic, per story);
and the unit of a code pull request.

## Answer

One run takes the functional specification of one bounded context through five stages:
Planning, Architecture, Stories, Design and Code. Release 1 exercises all five on a vertical
slice with one microservice and one frontend application. The shape is recorded in
[ADR-0005](../../../docs/adr/0005-a-run-takes-one-bounded-context-through-five-stages.md); the
terms (Bounded context, Run, Plan, Task, Target, Contract, Catalog, Devkit, Standards) are in
`GLOSSARY.md`.

**What reaches the product**

- Upstream, outside the product, the legacy system is mapped and decomposed into bounded
  contexts that people approve. Where a context begins and ends is an input.
- A run starts from the functional specification of one bounded context, as Markdown already
  in the repository. The upstream graph is never queried.
- Ingestion is not a stage: it proposes no artifact and has no gate.

**Stages**

| Stage | Reads | Writes | Pull requests | Gate |
| --- | --- | --- | --- | --- |
| Planning | the functional specification | the Plan and the epics | one per run | Product Manager |
| Architecture | specification, Plan, epics; catalog capabilities; the devkit's list of libraries; architecture standards | architecture decisions, including targets and reuse, and the contract of each microservice | one per run | Architect, Security, DevOps |
| Stories | one epic, the part of the specification it covers, architecture decisions, contracts | the epic's stories, each with its tasks | one per epic | Product Manager |
| Design | an epic's stories, architecture decisions, contracts, the devkit's design system, frontend standards | a design proposal | one per epic that has a user interface | UI/UX |
| Code | one story, architecture decisions, contracts, existing code; for its target: integration specifications of the reused catalog entries, devkit, coding standards; for a frontend target also the design proposal | code, tests, deployment descriptors | one per story and per target | Tech Lead |

A stage starts when the gate before it has passed. A run ends when its last code pull request
is approved.

**Rules**

- **The Plan** is the index of the run: the epics, their order, their dependencies and the
  parts of the specification each covers. No estimates or dates. It is proposed and approved
  with the epics.
- **Tasks live inside their story.** Each has an identifier and names one target. They are
  approved with the story and may be technical, because architecture decisions already exist.
- **Targets.** Architecture decides which microservices and frontend applications, new or
  existing, realise the bounded context. Reuse is preferred where it is sensible, and every
  architecture decision names the catalog and devkit entries it reuses. The Code stage does
  not care whether a target is new or existing.
- **Contract first.** Architecture proposes the contract of every microservice it creates or
  extends: the operations it exposes and the events it publishes. It is in the same pull
  request as the architecture decisions. Tasks may point at contract operations, and code must
  conform to the contract.
- **A stage writes only its own artifacts.** A code pull request never changes a story, a
  contract or an architecture decision. A stage that finds a gap upstream reports it in its
  pull request and does not fix it.
- **Code pull requests.** One per story and per target, implementing the story's tasks for
  that target. The pull requests of one story start together: the microservice implements the
  contract, the frontend uses it through mocks and waits only for the Design gate. The story
  is done when all of them are approved. The first code pull request on a new microservice
  carries its skeleton, generated from the devkit's archetype.
- **Order and parallelism.** Epics follow the Plan's order and the stories of an epic carry a
  declared order. Work is sequential only among pull requests on the same target; Stories pull
  requests of different epics, code pull requests on different targets and different runs may
  proceed in parallel.
- **Reference material by stage.** The Reads column is a starting value. Which stage reads
  which kind of material (capabilities or integration specifications, devkit, standards by
  area) belongs to the product configuration.

**What release 1 exercises**

All five stages, on a slice with two targets: one microservice and one frontend application
(Angular 19 on Node.js), with a design proposal approved by UI/UX. The developer first chose a
backend-only slice and widened it the same day, so that the frontend does not need a separate
later effort. With two targets the slice has at least one story whose two code pull requests
can start together; whether release 1 runs them in parallel is left to "Stage orchestration".

**Left to other tickets**

- Which bounded context is the slice and how many epics and stories it carries: "Synthetic
  pilot inputs and the vertical slice".
- Where artifacts live, identifiers, and the contract's format: "Artifact layout, ownership
  and traceability".
- What starts each stage and how much parallelism is turned on: "Stage orchestration".
- Contract conformance and the rest of the bar for code, on both targets: "Code stage quality
  bar".
- How a design proposal shows screens in a pull request: "Design proposal form".

**Known limits**

- An architecture decision may choose to extend a catalog microservice owned by another team.
  Its code is outside the repository, so the run cannot carry that out.
- What happens after a stage reports a gap is not decided; it is the "Consistency across
  artifacts" entry of the map.

**Portability:** the stage model does not depend on the environment. In the corporate
environment the roles are held by different people, so each gate is a real review and no
longer the developer acting in every role; catalog, devkit and standards are read from several
repositories and not from synthetic copies in the product's own; and the design system, the
frontend standards and the application scaffolder are Northwind Lending's real ones in place of the
invented ones.

## Comments

**2026-12-06, from the consistency review.** Later tickets changed parts of this answer:

- Superseded by [Gate with Jira approvals](30-gate-with-jira-approvals.md) (ADR-0014): the
  Gate of Planning is the Product Manager for the Plan, and the Product Manager and the
  Functional Expert together for the epics.
- Superseded by
  [Artifact layout, ownership and traceability](09-artifact-layout-ownership-and-traceability.md)
  (ADR-0008): a new target's skeleton is the first commit of provisioning. No code pull
  request carries it.
- Superseded by [Stage orchestration](11-stage-orchestration.md) (ADR-0011): a Run is over
  when nothing can start and nothing is open, and a story is done when its code pull requests
  are merged, not approved.
