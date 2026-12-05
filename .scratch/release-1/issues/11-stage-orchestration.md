# Stage orchestration

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 03, 08, 25

## Question

How does the workflow move: what starts a stage, what starts a revision, and what makes a
re-run safe?

Decide: how a merged pull request starts the next stage; how review comments and "changes
requested" start a revision; where workflow state lives (labels, files, pull request
metadata); how stages that fan out (one epic, many stories) are started and joined; idempotent
re-runs and recovery after a failed or limit-stopped run; and concurrency limits that keep CI
from exhausting the subscription allowance.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- Transitions: the Planning gate starts Architecture; the Architecture gate starts Stories for
  the epics; an epic's Stories gate starts Code for its stories and, if the epic has a user
  interface, Design. A frontend code pull request waits for the Design gate; a microservice
  one does not. A run ends when its last code pull request is approved.
- Work is sequential only among pull requests on the same target. Stories pull requests of
  different epics, code pull requests on different targets and different runs may proceed in
  parallel. The slice has two targets, so one story can have two code pull requests that start
  together. Decide here how much parallelism release 1 turns on, and make no choice that
  prevents the rest. The developer stressed that lead time matters at the scale of the real
  programme.
- Epics follow the Plan's order; the stories of an epic carry a declared order.
- A stage that finds a gap upstream reports it in its pull request and does not fix it.

**2026-11-30, from "Synthetic pilot inputs and the vertical slice".**

- In release 1 only one epic goes beyond Planning: the developer chooses it after the Planning
  gate, among the epics with a user interface, and it goes through Stories, Design and Code
  with all its stories. Decide here how a run is told which epics go on.
- Expect about six to ten code pull requests on two targets.

**2026-11-30, from "Agent runtime portability".**

- One job runs one agent, with no subagents in release 1. If a stage needs delegation, it returns only through the portable `Task` tool (aliased `agent` in Copilot) with a mapping-table row.
- A revision is a fresh run from the pull request branch, review comments and artifact; the workflow, not the agent, commits and opens pull requests.

**2026-11-30, from "Gate loop walking skeleton".**

- Triggers are settled by ADR-0007. A dispatch starts a stage, a "Request changes" review starts a revision, and `pull_request: closed` with `merged` starts the next stage. Decide here how a merge tells which stage and which epic or story it closes when several are in flight.
- A pull request keeps the workflow file of its merge ref until its branch is updated. Decide how in-flight pull requests are handled when the workflow changes.
- Events made by the App start runs that the actor guard skips. Expect them in the run list.
- A dummy stage job takes about one minute, of which about 30 seconds is the agent. Concurrency per pull request with `cancel-in-progress: false` worked.

**2026-12-01, from "Home repository and target repositories".**

- If runs live outside the home repository, every stage starts from a caller stub in the
  delivery repository calling a reusable workflow of the home repository: the actor stays the
  human and secrets live in the caller. `repository_dispatch`, `workflow_dispatch` and ruleset
  required workflows do not work as gate-loop triggers.

**2026-12-02, from "Artifact layout, ownership and traceability".**

- A run starts with a `workflow_dispatch` in the home repository that creates the delivery
  repository and dispatches Planning. Stages are then started by stubs in the delivery or
  target repository that call the home repository's reusable workflows.
- Target repositories are created by a provisioning workflow of the home repository. A stub
  in the delivery repository, on `push` to `main` when `docs/repositories.yaml` changes, sends
  it a `repository_dispatch`. Code stage work on a target can start only after its repository
  exists.
- The Code stage works across repositories: the Stories merge in the delivery repository
  opens pull requests in several target repositories; a merge in a target must find the next
  story in the delivery repository (each target's stub carries its delivery repository's
  name); a story is done when its pull requests in different repositories are all approved.
- A contract change after code exists passes the Architecture gate again and reaches the
  target as a pull request opened by the automation.

**2026-12-02, from "Spec ingestion and catalog consultation".**

- The start-run dispatch runs the specification index script before it commits anything: the
  script validates the specification's format and a failure stops the dispatch. Specification
  and `docs/specification.index.md` are committed together.
- Every agent job has a step before the agent starts: a sparse checkout of the reference
  repository at the pinned tag, limited to the paths the stage is entitled to, into a folder
  outside the working tree. For Code the paths depend on the `reuses` of the architecture
  decisions that name the target, read from the delivery repository (ADR-0009).
- New required checks: coverage of the specification's rules by the Plan and by each epic's
  stories, the catalog consultation on the Architecture pull request, and the index being in
  step with the specification.

**2026-12-03, from "Product configuration".**

- The reusable workflows are called at `@main` and the adapter writes the product's commit SHA
  into every pull request body and the run metrics. Decide here how the SHA is captured when
  the job starts and how it reaches the body.
- The agent's working tree is the delivery or target repository; `product/` is checked out at
  `$RUNNER_TEMP/product`. Decide where the agent's inputs sit outside the working tree (stage,
  epic or story, target, review comments, the resolved reference material). The walking
  skeleton used `.agent-input/` inside the tree.
- There are six agent definitions: `planning`, `architecture`, `stories`, `design`,
  `code-service` and `code-app`. A revision uses the proposal's definition with different
  inputs. Which one a code pull request starts follows the target's kind in
  `docs/repositories.yaml`.
- The start-run dispatch generates the delivery repository's CODEOWNERS and
  `required_reviewers` rules from the approval matrix, as provisioning does for targets
  (ADR-0010).

**2026-12-04, from "Code stage quality bar".**

- A code pull request is opened by the adapter as a draft, only after the agent's own build
  and tests are green, and marked ready for review when every required check passes. Decide
  here what starts when a required check fails on the draft (another run of the agent with the
  failure as input, or nothing), and hand the round limit to "When an agent cannot converge".

**2026-12-05, from "Jira mirror".**

- The stubs also start the Jira mirror: the delivery repository's stub sends a
  `repository_dispatch` to the home repository on every push to `main`, and each target
  repository's stub sends one when a code pull request is merged. The payload names only the
  delivery repository. Nothing in the gate loop waits for the mirror.
- The product never polls (standing preference added to the map's Notes). No scheduled
  reconciliation: recovery after a failed or limit-stopped run is the next event or a manual
  re-run.

**2026-12-05, from "Cross-repository gate loop".**

- The gate loop runs across repositories: stubs in the delivery and target repositories call
  reusable workflows of the home repository at `@main` with `secrets: inherit`, and the
  developer stays `github.actor` on dispatches, reviews and merges.
- A run in the delivery repository can open a pull request in a target repository, and a merge
  in a target finds its delivery repository through an input of its stub.
- A merge that changes the manifest reaches provisioning as a `repository_dispatch` whose actor
  is the agent App. Nothing yet starts the Code stage when provisioning finishes: in the spike
  the target already existed.
- The callee reads prompts at `job.workflow_sha`; a pull request opened before a product change
  runs the new product.
