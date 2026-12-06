# Runs live outside the home repository

The home repository holds only the product and the tooling that builds it. Each run writes to
repositories of its own:

- a **delivery repository** per bounded context holds its functional specification and the
  run's artifacts: Plan, epics, architecture decisions, contracts, stories and design
  proposals;
- a **target repository** per microservice or frontend application holds that target's code.

Every stage is started by a stub workflow in the repository that holds the pull request, which
calls a reusable workflow of the home repository at `@main` and passes `secrets: inherit`.
Planning is the exception: the start-run workflow runs it itself, in the home repository's
`agent` environment (ADR-0011, amended on 2026-12-06).
Reviews and merges fire events only where the pull request is. The stub keeps the human as
`github.actor` and the gate loop native, without copying the workflow logic into every
repository ("Home repository and target repositories", verified by "Cross-repository gate
loop").

Target repositories are proposed like any other artifact. In the Architecture pull request a
repository manifest names each new target, its kind and the devkit scaffolder to create it
from. It never names permissions, teams or rulesets: those come from a baseline of the product.
DevOps owns the manifest. After the merge, a provisioning workflow in the home repository
creates the repositories under a provisioning App separate from the agent App. It pushes the
scaffolder's output, the approved contracts and the product's overlay as the first commit.

The delivery repository itself is created when a person starts a run with a dispatch in the
home repository.

## Considered options

- **One monorepo for product, artifacts and code, as the brief said.** Simplest, but every
  agent runs next to the dev tooling: `gh-aw` loads `.claude/` and `CLAUDE.md` as agent
  configuration ("gh-aw spike"). Product and pilot also stay entangled.
- **One delivery monorepo per bounded context, artifacts and all its code together.** All
  gates in one repository and the least provisioning. Rejected because Northwind Lending is
  likely to want one repository per microservice, and the developer chose to exercise that
  shape in release 1.
- **Run artifacts in the home repository, code elsewhere.** Planning to Design would still run
  next to the dev tooling.
- **Repositories created by a person with a checklist.** No privileged identity, but it stops
  the run between Architecture and Code, and repository creation would be the only step not
  proposed by an agent and approved by a role.
- **The agent App creates repositories.** Rejected. The agent App would need Administration on
  the organization, a power one step away from the agent.
- **Provisioning called from each delivery repository.** A reusable workflow uses the caller's
  secrets, so every delivery repository would hold the provisioning App's key, the Claude token
  and the agent App's key. Rejected for a workflow that runs only in the home repository.
- **Whole workflows copied into each repository.** They also keep the human as actor, but every
  product change must then be pushed to every repository. It was the fallback in case `gh-aw`
  did not work as a reusable workflow across repositories. It does, compiled with
  `inlined-imports: true`, so the fallback is not needed.

## Consequences

- A synthetic delivery standard rule states the topology: one repository per microservice and
  per frontend application, and a run's artifacts in its bounded context's delivery
  repository. Architecture applies it.
- The contract lives in the delivery repository, under `docs/contracts/<target>/`. Provisioning
  copies it to the target's `src/main/contracts/`, the place the integration standard requires,
  and to every target that consumes it. A required CI check in each target verifies that the
  copies match; the three roles do not approve them a second time. A later change passes the
  Architecture gate again, as an Amendment. The adapter brings a target's copies in line at
  the start of every Code job, and a target with no open code pull request gets a Work item
  of Code (ADR-0016, amended on 2026-12-06; it used to reach the targets as a pull request
  opened by the automation).
- A target's skeleton is never reviewed by the Tech Lead. It follows from the approved manifest
  without any choice in between. This changes the rule "the first code pull request carries the
  skeleton" of "Workflow stages and artifact flow".
- The provisioning App's key lives only in the home repository, in a `provisioning` environment
  that admits only `main`. The same environment holds the Claude token and the agent App's key,
  because provisioning writes them to each new repository's `agent` environment. No agent job
  uses it.
- A merge that changes the manifest reaches provisioning as a `repository_dispatch` from the
  delivery repository. The payload is not trusted: provisioning reads the manifest again from
  the delivery repository's protected `main`, and only creates.
- Both Apps are installed on all repositories of the organization. GitHub gives a new
  repository only to the App that created it.
- The callee runs in the caller's `agent` environment. Its secrets arrive only through
  `secrets: inherit`: without it the environment resolves with empty secrets. No repository or
  organization secret exists, so `inherit` passes nothing else.
- The callee reads its own prompts at `job.workflow_sha`, the home repository's commit it runs
  from. A pull request opened before a product change runs the new product, because the stub's
  `@main` is resolved on every run.
- A `gh-aw` callee must be compiled with `inlined-imports: true`. By default it skips its
  `.github` checkout across repositories and fails to find its prompt. Its agent works in the
  caller's checkout and loads the caller's agent files, so delivery and target repositories
  carry no `CLAUDE.md`, `AGENTS.md`, `.claude/` or `.agents/`. A `gh-aw` stub grants the union
  of the compiled jobs' permissions, write included, because a caller caps its callee's token.
- The provisioning App has Repository creation, Administration, Contents, Workflows and
  Environments write, and Members read. Team access needs Administration and Members together.
  Creating an environment needs Administration. Environment secrets need Environments, never
  Secrets.
- No App can add a repository to another App's installation, so "All repositories" is the only
  way for the agent App to reach the repositories provisioning creates. Installed that way, it
  reaches a new repository within seconds.
- On GitHub Free there are no organization rulesets, so provisioning applies rulesets, team
  access, environments and secrets to every new repository through the API.
- Traceability spans repositories:
  - commit footers in target repositories name stories and tasks of the delivery repository;
  - artifacts link to target repositories by full URL, because autolinks do not work inside
    files;
  - the checker clones the delivery repository and the target repositories its manifest lists.
- Standards, catalog and devkit leave the home repository as well, into a reference repository
  read at a pinned tag.
