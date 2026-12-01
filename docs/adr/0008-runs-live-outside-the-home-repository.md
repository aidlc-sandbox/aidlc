# Runs live outside the home repository

The home repository holds only the product and the tooling that builds it. Each run writes to
repositories of its own:

- a **delivery repository** per bounded context holds its functional specification and the
  run's artifacts: Plan, epics, architecture decisions, contracts, stories and design
  proposals;
- a **target repository** per microservice or frontend application holds that target's code.

Every stage is started by a stub workflow in the repository that holds the pull request, which
calls a reusable workflow of the home repository. Reviews and merges fire events only where the
pull request is. This is the only mechanism found that keeps the human as `github.actor` and the
gate loop native ("Home repository and target repositories").

Target repositories are proposed like any other artifact. In the Architecture pull request a
repository manifest names each new target, its kind and the devkit scaffolder to create it
from. It never names permissions, teams or rulesets: those come from a baseline of the product.
DevOps owns the manifest. After the merge, a provisioning workflow creates the repositories
under a provisioning App separate from the agent App. It pushes the scaffolder's output, the
approved contract and the product's overlay as the first commit.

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

## Consequences

- A synthetic delivery standard rule states the topology: one repository per microservice and
  per frontend application, and a run's artifacts in its bounded context's delivery
  repository. Architecture applies it.
- The contract lives in the delivery repository, under `docs/contracts/<target>/`. Provisioning
  copies it to the target's `src/main/contracts/`, the place the integration standard requires.
  The target's CI checks that the copy matches. A later change passes the Architecture gate
  again and reaches the target as a pull request opened by the automation.
- A target's skeleton is never reviewed by the Tech Lead. It follows from the approved manifest
  without any choice in between. This changes the rule "the first code pull request carries the
  skeleton" of "Workflow stages and artifact flow".
- The provisioning App's key lives in a `provisioning` environment that admits only `main`, in
  the home repository and in each delivery repository. Provisioning runs on `push` to `main`, so
  that environment never needs the pull request merge refs. No agent job uses it.
- On GitHub Free there are no organization rulesets, so provisioning applies rulesets, team
  access, environments and secrets to every new repository through the API.
- Traceability spans repositories:
  - commit footers in target repositories name stories and tasks of the delivery repository;
  - artifacts link to target repositories by full URL, because autolinks do not work inside
    files;
  - the checker clones the delivery repository and the target repositories its manifest lists.
- Standards, catalog and devkit leave the home repository as well, into a reference repository
  read at a pinned tag.
