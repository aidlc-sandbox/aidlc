# Artifact layout, ownership and traceability

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
Blocked by: 03, 24

## Question

Where does each artifact live in the repository, which role owns each path, and what
identifiers make the chain from spec to code checkable?

Decide: the directory layout for the product and for the pilot's artifacts in the monorepo,
including where generated microservices go; the file format of each artifact, including the
ADR format; the mapping from the approval matrix to CODEOWNERS paths and teams, and how a gate
that needs three roles (architecture decisions) is expressed when one person holds every role
in the sandbox; and the identifier scheme and link mechanism that make spec, epic, story or
task, architecture decision and code traceable by a script.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- Artifacts to place: the Plan, epics, architecture decisions, one contract per microservice,
  stories (tasks inside, each with an identifier and a target), design proposals (one per epic
  with a user interface) and code per target, for a microservice and a frontend application.
- Each stage writes only its own artifacts, so a path can map to exactly one group of owning
  roles.
- Links already decided: architecture decisions name the targets and the catalog and devkit
  entries they reuse; tasks name a target and may point at contract operations.
- Artifacts belong to a run on one bounded context; the layout must let several runs coexist.
- The contract's format is open: OpenAPI for operations is assumed, the format for events is
  not chosen.

**2026-11-30, from "Synthetic pilot inputs and the vertical slice".**

- The synthetic inputs are written to a provisional folder, `synthetic-inputs/`. Decide their
  final place here: functional specification, standards (one file per area), catalog (two
  files per microservice), devkit (two backend libraries, a model Quarkus project, a model
  Angular application holding the design system).
- The functional specification has numbered sections and identified rules; standards have
  numbered rules such as `INT-004`. The identifier scheme can build on both.
- The key of the planted cases stays under `.scratch/`. The product's agents must not read
  that folder.

**2026-12-01, from the developer.**

- A meeting the same day suggested a different shape: a home repository that holds the
  product, and generated code in other repositories shaped per implementation (a project
  monorepo or one repository per microservice or frontend application), created from
  scaffolders such as Maven archetypes or GitHub template repositories. This reopens the
  monorepo of the brief. The mechanics and the established approaches are researched in
  [Home repository and target repositories](24-home-repository-and-target-repositories.md).
- Found while reading the synthetic inputs: INT-001 stores contracts as OpenAPI 3.1 and
  AsyncAPI 3.0 under `src/main/contracts/` of the microservice; DEL-003 requires Conventional
  Commits with the ticket identifier in a `Refs:` footer; every standard's exceptions clause
  records architecture decisions in the repository's `docs/adr/`, which in this repository
  already holds the product's own ADRs. The specification identifies rules `BR-nnn`, examples
  `EX-nn` and user functions `UF-nn`.

**2026-12-01, settled so far in the grilling (not yet the answer).**

- The home repository holds only the product and its dev tooling; no run writes to it. A
  run's artifacts and code live in other repositories (term **Home repository** added to
  `GLOSSARY.md`).
- Who chooses between a project monorepo and one repository per target: a rule of the
  standards (a new delivery rule in the synthetic inputs), applied by Architecture when it
  names targets. Which topology release 1 exercises waits on the research.
- Every sandbox repository is public, as GitHub Free enforces CODEOWNERS and rulesets only
  there. The "Fixed while charting" note changes from one public repository to public
  repositories.
- Repositories a run needs are created automatically from a scaffolder when the gate that
  names the targets is merged, if the App permission it requires is acceptable; otherwise a
  separate provisioning App, never a manual step.
- Identifiers are hierarchical and qualified by a bounded context code declared in the
  specification: `DEP-BR-045`, `DEP-E01`, `DEP-E01-S03`, `DEP-E01-S03-T2`, `DEP-AD-001`,
  `DEP-PLAN`; contract operations as target plus `operationId`; targets by kebab-case name.
- Every Markdown artifact carries its script-readable links in YAML front matter (`id`,
  `covers`, `epic`, `decisions`, `targets`, tasks with `id`, `target`, `operations`); the
  traceability script reads only the front matter.
- Architecture decisions: front matter (`id`, `status`, `targets`, `reuses`, `standards`,
  `deviates-from`, `covers`) and sections Context, Decision, Considered options,
  Consequences. No per-role sections (cut for speed).
- The three-role gate: CODEOWNERS requests the teams, a `required_reviewers` ruleset rule per
  team requires all three. In the sandbox one approval satisfies them all.
- Code links: the adapter writes Conventional Commits footers `Refs: <story>` and
  `Implements: <tasks>`, branches `feat/<story>-<target>`; business-rule tests carry the rule
  identifier in their name.
- Suspended until the research: where the contract lives.

## Answer

Runs live outside the home repository, which holds only the product and its dev tooling.

- Each run has a **delivery repository** for its bounded context, holding the functional
  specification and every artifact.
- Each target has a **target repository** for its code, created from a repository manifest
  that DevOps approves at the Architecture gate.

Identifiers are hierarchical, qualified by the bounded context's code, and carried in YAML front
matter and commit footers, so a script can check the chain across repositories. Recorded as
[ADR-0008](../../../docs/adr/0008-runs-live-outside-the-home-repository.md). The glossary gains
**Home repository**, **Delivery repository** and **Target repository**.

The shape follows a meeting on 2026-12-01 that suggested a home repository with code in other
repositories made by scaffolders. The mechanics come from
[Home repository and target repositories](24-home-repository-and-target-repositories.md). The
developer chose one repository per target from the start, over one delivery monorepo per
bounded context.

**Repositories** (all public in the sandbox, because GitHub Free enforces CODEOWNERS and
rulesets only there)

| Repository | Holds | Created by |
| --- | --- | --- |
| Home (`aidlc-sandbox/aidlc`) | the product: agent definitions, skills, reusable workflows, delivery skeleton, configuration; the dev tooling | exists |
| Reference (`aidlc-sandbox/reference`) | `standards/`, `catalog/`, `devkit/` (`service-template/`, `app-template/` with the design system, the two backend libraries), `PROVENANCE.md` | moved from `synthetic-inputs/` during the release 1 build |
| Delivery, one per bounded context (`aidlc-sandbox/depreciation`) | the functional specification and the run's artifacts | the start-run dispatch |
| Target, one per microservice or frontend application | that target's code | provisioning, from the approved manifest |

- A synthetic delivery standard rule states this topology, and Architecture applies it.
- The key of the planted cases stays in `.scratch/` of the home repository. Agents check out
  only the product's paths from the home repository.

**Delivery repository layout**

    .github/CODEOWNERS
    .github/workflows/          caller stubs into the home repository's reusable workflows
    docs/specification.md       input, committed by the start-run dispatch
    docs/plan.md                DEP-PLAN
    docs/epics/DEP-E01-<slug>.md
    docs/adr/DEP-AD-001-<slug>.md
    docs/contracts/<target>/openapi.yaml, asyncapi.yaml
    docs/repositories.yaml      the repository manifest
    docs/stories/DEP-E01-S01-<slug>.md
    docs/designs/DEP-E01/       form decided by "Design proposal form"

- Architecture decisions go in `docs/adr/`, where every synthetic standard's exceptions clause
  already puts them.
- The skeleton of the delivery repository (CODEOWNERS, stubs, empty folders) is a folder of
  the home repository, versioned with the product, and is pushed as the first commit. There is
  no template repository, and no agent files are pushed.

**Target repositories**

- The first commit comes from provisioning, never from a pull request:
  - the scaffolder's output;
  - the approved contract, copied to `src/main/contracts/` as INT-001 requires;
  - the product's overlay: CODEOWNERS, stubs, CI.
- The Tech Lead never reviews a skeleton: it follows from the approved manifest without any
  choice in between. This changes the rule "the first code pull request carries the skeleton" of "Workflow stages and artifact flow".
- CI checks that `src/main/contracts/` matches the approved version in the delivery
  repository. A later contract change passes the Architecture gate again and reaches the
  target as a pull request opened by the automation.
- The devkit's libraries are built from source and installed in the local Maven repository by
  a workflow step before the agent runs and before CI. No package token reaches the agent.

**Repository manifest** (`docs/repositories.yaml`, in the Architecture pull request)

- Per new target: target identifier, kind (`service` or `app`), repository name, scaffolder
  from the devkit's list and its version, and the architecture decision that motivates it.
- It names no permissions, teams or rulesets. Those come from a product baseline per kind:
  - public visibility;
  - team access;
  - a ruleset requiring code owners, with the three-role `required_reviewers` rules on contract
    paths, merge commits only and no bypass;
  - the `agent` environment admitting `main` and `refs/pull/*/merge`;
  - the agent App's access.
- Provisioning validates the file against a schema and refuses anything outside the lists.

**Provisioning**

- **Starting a run** is a `workflow_dispatch` in the home repository by the developer. It
  creates the delivery repository, applies the baseline, commits the specification and
  dispatches Planning.
- **Creating targets** runs on `push` to `main` in the delivery repository when the merge
  changes `docs/repositories.yaml`. The developer is the actor, and the event is evaluated
  against `refs/heads/main`. A stub calls the home repository's provisioning workflow.
- Both use a provisioning App separate from `aidlc-sandbox-agent`, with "Repository
  creation", Administration, Environments and Workflows write.
  - Its key lives in a `provisioning` environment that admits only `main`, in the home
    repository and in each delivery repository. On Free an organization secret cannot be tied
    to an environment.
  - No agent job runs in that environment.
- Creating the App, and the organization owner approving its permissions, is a one-time setup
  in the release 1 build.

**Ownership**

Delivery repository CODEOWNERS (last match wins):

    *                                   @fabio-vitali
    /docs/plan.md /docs/epics/ /docs/stories/   @aidlc-sandbox/product-manager
    /docs/adr/ /docs/contracts/         @aidlc-sandbox/architect @aidlc-sandbox/security @aidlc-sandbox/devops
    /docs/repositories.yaml             @aidlc-sandbox/devops
    /docs/designs/                      @aidlc-sandbox/ui-ux
    /.github/ /docs/specification.md    @fabio-vitali

Target repository CODEOWNERS:

    *                                   @aidlc-sandbox/tech-lead
    /src/main/contracts/                @aidlc-sandbox/architect @aidlc-sandbox/security @aidlc-sandbox/devops
    /.github/                           @fabio-vitali

- **The three-role gate.** A CODEOWNERS line with several teams needs only one of them, so a
  `required_reviewers` ruleset rule per team (`architect`, `security`, `devops`) covers
  `docs/adr/**` and `docs/contracts/**` in the delivery repository and `src/main/contracts/**`
  in targets. One more rule gives `docs/repositories.yaml` to `devops`.
- **In the sandbox** one approval by the developer satisfies them all. Separate accounts per
  role are not an option: GitHub's terms allow one free account per person.
- **Specification and `.github/`** stay with the developer: they are input and security, not
  artifacts.

**Formats**

- **One Markdown file per artifact.** Script-readable links live in YAML front matter. The body
  is prose for the reviewer and cites the same identifiers. The traceability script reads only
  the front matter.
  - Stories carry their tasks in front matter, each with `id`, `target` and `operations`.
  - Other fields: `id`, `covers` (specification identifiers), `epic`, `decisions`, `targets`.
- **Architecture decisions.**
  - Front matter: `id`, `status`, `targets`, `reuses` (catalog and devkit entries, the source
    of the reuse rate), `standards` (rules applied), `deviates-from` (rules waived, as the
    standards' exceptions clauses require) and `covers`.
  - Sections: Context, Decision, Considered options, Consequences.
  - No per-role sections: cut for speed. They return through "Reviewer experience" if needed.
- **Contracts.** OpenAPI 3.1 for operations and AsyncAPI 3.0 for events, as INT-001 requires.

**Identifiers**

- **Bounded context code.** The specification's document control declares a short code, for
  example `DEP` for Depreciation.
- **The specification's own identifiers**, qualified when cited outside it: `DEP-BR-045`,
  `DEP-EX-07`, `DEP-UF-03`, sections `DEP-§5.4`.
- **Artifacts:**
  - Plan `DEP-PLAN`;
  - epic `DEP-E01`, story `DEP-E01-S03`, task `DEP-E01-S03-T2`;
  - architecture decision `DEP-AD-001`;
  - a design proposal takes its epic's identifier.
- **Targets and contract operations.** A target is named by its kebab-case identifier. A
  contract operation is the target plus `operationId` (`depreciation-service#startRun`).
- **Stability.** Identifiers are assigned when proposed and stable after merge. They are the
  Jira mirror's upsert key.

**Links from code**

- **Commits.** The adapter writes Conventional Commits footers on its commits (DEL-003):
  `Refs: DEP-E01-S03` and `Implements: DEP-E01-S03-T1, DEP-E01-S03-T2`.
- **Branches.** `feat/DEP-E01-S03-<target>` (DEL-001).
- **Merges.** The baseline allows only merge commits, so the footers survive.
- **Tests.** Business-rule tests carry the rule's identifier in their name
  (`@DisplayName("DEP-BR-045 …")`, the Jest test name), which links code directly to the
  specification.
- **Across repositories.** Artifacts link to target repositories by full URL, because autolinks
  do not work inside files. The checker clones the delivery repository and every target
  repository its manifest lists.

**Cut for speed or left open**

- Only new targets are exercised. An architecture decision that extends an existing target
  repository is not carried out in release 1.
- Repository naming rules beyond kebab-case, the manifest's schema, the baseline's exact
  settings and the location of the delivery skeleton inside the home repository belong to the
  spec and to "Product configuration".
- Whether `gh-aw` callees work across repositories is unverified. It is noted on "Copilot
  adapter in release 1".

**Portability**

- **Repositories.** In the corporate environment they are private or internal, and the home
  repository's Access setting lets them call its reusable workflows.
- **Rulesets.** An organization ruleset targeted by a custom property replaces the rulesets
  provisioning applies to each repository.
- **Repository creation.** It follows Northwind Lending's own process. The provisioning App and
  its manifest are either accepted by that process or replaced by a call to it.
- **Topology.** Northwind Lending's real delivery standard replaces the synthetic topology rule.
- **Reference material.** It comes from the company's real repositories, through the
  mechanism chosen in "Spec ingestion and catalog consultation".
- **Devkit.** Its libraries come from the company's artifact registry instead of a source
  build.
- **Roles.** Different people hold the roles, so the `required_reviewers` rules really separate
  them.
