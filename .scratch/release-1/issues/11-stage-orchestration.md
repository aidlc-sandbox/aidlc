# Stage orchestration

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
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

**2026-12-06, from the consistency review.**

- **The run file.** "The developer adds the chosen epic with a commit to `main`, directly or
  through a pull request" cannot be done: the delivery repository's ruleset has no bypass, and
  the author of a pull request cannot approve it ("Artifact layout, ownership and
  traceability", ADR-0016). Decided with the developer in the review, and ADR-0011 amended:
  - a dispatch `scope` in the home repository takes the bounded context code and `epics`
    (`all` or epic identifiers);
  - its job runs no Agent, in the home repository's `agent` environment. It refuses an
    identifier that is not an epic on `main`, and the agent App opens a pull request that
    changes only `docs/run.yaml`, on the branch `aidlc/scope/<code>`, which is no Work item;
  - the owner of that path in CODEOWNERS, the developer in the sandbox, approves and merges
    it, and the push evaluates "next work".
- **Portability:** the corporate CODEOWNERS names who owns `docs/run.yaml`, and so who chooses
  the Run scope. Nothing else changes.

**2026-12-06, from the consistency review, on later changes.**

- Superseded by [Consistency across artifacts](37-consistency-across-artifacts.md) (ADR-0016):
  - a merged Amendment also starts a Revision, not only a "Request changes" review;
  - the run that publishes a pull request evaluates "next work" once more before it ends,
    which the Events table lacks;
  - an Amendment (`aidlc/amend/<stage>/<id>-<n>`) and the Code Work item of a changed Contract
    are further Work items, and the limits gain one open Amendment per Artifact.
- Superseded by [Measuring the success criteria](17-measuring-the-success-criteria.md): the
  evaluation that finds the run is over dispatches the `report` workflow. "Nothing else
  starts" no longer holds.
- Superseded by [Reviewer experience on GitHub](35-reviewer-experience-on-github.md): when the
  adapter leaves a draft red, the App requests the owning team's review. "Gets nothing
  automatic" no longer holds, though no Revision starts by itself.

## Answer

The workflow keeps no state of its own. An event only wakes it, and one function, "next
work", reads the run's repositories and returns every work item that can start and has not
started. Recorded as
[ADR-0011](../../../docs/adr/0011-the-workflow-derives-what-to-start-from-repository-state.md),
with two points of ADR-0007 amended. The glossary gains **Work item**, **Revision** and
**Run scope**.

Decided with the developer on 2026-12-05. Nothing here was run: the mechanics marked
"unverified" below are for the build to confirm.

**Events**

| Event | Where | Starts |
| --- | --- | --- |
| Start-run dispatch | home repository | creates the delivery repository, then runs Planning as its last job |
| `push` to `main` | delivery repository, target repository | an evaluation of "next work" |
| Manual dispatch of the stub, no inputs | delivery repository, target repository | the same evaluation |
| "Request changes" review | the pull request's repository | a revision of that work item |

- A merge is a `push` with the person who merged as actor. It replaces `pull_request: closed`
  of the walking skeleton. The push runs the stub on `main`, not the one frozen in the pull
  request's merge ref.
- Comments and approvals start nothing.
- A person merges by hand. There is no auto-merge.
- The same push still sends the dispatches already decided: the manifest to provisioning and
  the Jira mirror.

**State**

- Approved artifacts on `main` of the delivery repository.
- The run scope in `docs/run.yaml` of the delivery repository.
- Work in flight: branches `aidlc/<stage>/<id>` and their pull requests, in the delivery
  repository and in every target repository of the manifest.
- No status label, no state file, no marker in the pull request body.

**The run file**

- `docs/run.yaml` is written by the start-run dispatch. It holds the bounded context code and
  `epics`, which is `all` or a list of epic identifiers.
- In release 1 the list starts empty. After the Planning gate the developer adds the chosen
  epic with a commit to `main`, directly or through a pull request.
- The run scope only starts work. Removing an epic whose Stories pull request is open closes
  nothing.

**Identity and claim**

| Work item | Branch | Repository |
| --- | --- | --- |
| Planning | `aidlc/planning/DEP` | delivery |
| Architecture | `aidlc/architecture/DEP` | delivery |
| Stories of an epic | `aidlc/stories/DEP-E01` | delivery |
| Design of an epic | `aidlc/design/DEP-E01` | delivery |
| Code of a story on a target | `aidlc/code/DEP-E01-S03` | that target |

- The branch name tells the stage and the subject from any pull request event, without an
  API call.
- Creating the branch is the claim. Whoever creates it first has the work item; an evaluation
  that finds the branch does nothing.
- A work item has started when its branch exists or its artifact is on `main`.

**Next work**

A work item can start when its row holds and it has not started.

| Work item | Can start when |
| --- | --- |
| Planning | run by the start-run workflow, never by an evaluation |
| Architecture | the Plan is on `main` |
| Stories of an epic | the epic is in the run scope; the manifest and the architecture decisions are on `main` |
| Design of an epic | its stories are on `main` and at least one task names a target of kind `app` |
| Code of a story on a target | the target repository exists; no `aidlc/code/*` branch is open there; it is the next story in order with tasks on that target; for an `app`, the epic's Design is on `main` |

- **Order.** Epics in the Plan's order, then stories by number.
- **Code is done** on a target when a pull request with the story's branch is merged there.
- **The agent** for Code follows the target's kind in the manifest: `service` runs
  `code-service`, `app` runs `code-app`.
- **A frontend target waits.** Its queue stops at the first story whose epic has no approved
  Design. It does not skip to a later epic.
- **Epics are strictly ordered in Code.** Code for a later epic starts on a target only when
  the earlier epic's stories on that target are merged, whatever the Plan says about
  dependencies.
- **Every evaluation covers the whole run**, from whichever repository the push was in.
- **The run is over** when nothing can start and nothing is open. The job summary says so.
  Nothing else starts.

**Fan-out and join**

- Fan-out is the list that "next work" returns: one agent job per work item, as a matrix.
- Nothing waits on a join. A story is done when its code pull requests in every target are
  merged. That is read from the state by the Jira mirror and the metrics and starts nothing.

**The workflow**

One stub per repository, with three triggers (`push` to `main`, `pull_request_review`,
`workflow_dispatch`), calls one reusable workflow of the home repository.

1. `guard` holds no secrets. It checks the actor and reads the event.
2. `advance`, on a push or a dispatch, computes "next work", creates the claims and returns a
   matrix. It mints the App token and runs no agent.
3. `agent` runs once per work item: the agent, then publication.
4. `revise`, on a review, is the same agent job with the revision's inputs.

- The start-run workflow calls the same agent job for Planning. The actor is the developer,
  the environment is the home repository's `agent`, and the pull request opens in the delivery
  repository.
- The stub holds triggers, `uses: ...@main`, `secrets: inherit` and, in a target, the delivery
  repository's name. It holds no logic: routing reads `github.event` in the callee.

**Revisions**

- Only a "Request changes" review starts one.
- Revisions queue per pull request (`cancel-in-progress: false`). GitHub keeps one pending
  run per group, so reviews that arrive close together merge into one revision.
- A revision that finds no review newer than the agent's last commit ends without running the
  agent.
- A code pull request that stays red as a draft gets nothing automatic.
  - The adapter runs the product's checks in the job before it opens the pull request, so a
    red draft is rare.
  - A "Request changes" review on the draft starts an ordinary revision, which also receives
    the output of the failed checks.
  - The last job of the target's CI marks the pull request ready when every check is green.

**Parallelism and limits**

- Release 1 turns on everything ADR-0005 allows.
- The limits are structural: one open code pull request per target, one Stories and one
  Design pull request per epic. On the slice that is at most three agents at once (Design,
  `code-service`, `code-app`) plus revisions.
- Evaluations queue per repository (`cancel-in-progress: false`). A pending evaluation that
  GitHub drops is harmless, because the last one sees all the state.
- Concurrency groups do not span repositories. Between repositories the branch claim is the
  only guard.
- A job that hits the usage limit fails and is re-run after the reset.

**Recovery**

| Gesture | Use |
| --- | --- |
| "Re-run failed jobs" on the failed run | The agent publishes only at the end, so a failed job leaves nothing half done. The re-run finds its claim and uses it. Publication can be repeated: push, then the pull request if none exists, then the comment. |
| Dispatch the stub by hand | Starts whatever is missing. Its summary lists the claimed branches that have no pull request. |
| Close the pull request, delete the branch, dispatch | Starts the work item again from nothing. |

Only GitHub's own notification tells the person who caused the event. Nothing else is sent.

**Workflow changes and pull requests in flight**

- A callee change reaches every pull request at once, because `@main` is resolved on every
  run.
- Only the stub can go stale, and only for revisions. If a stub must change, a script pushes
  it to `main` of every repository and "Update branch" is pressed on the open pull requests.

**Inputs and the product SHA**

- The agent's inputs sit outside the working tree, in `$RUNNER_TEMP/agent-input/`:
  `work.json` (stage, epic or story, target, product SHA), `review.md` and `checks.md`.
- Reference material is at `$RUNNER_TEMP/reference` and the product at `$RUNNER_TEMP/product`.
  All three are read-only.
- The first step reads `job.workflow_sha` and passes it on as an output. It goes into the
  footer of the pull request body, the reply comment of every revision and the metrics. A
  revision can run on a later SHA than its proposal.

**Unverified**

- An agent job started by `push` to `main`. "Cross-repository gate loop" ran a push-triggered
  job in the `agent` environment, but only to send a dispatch.
- The start-run workflow running Planning in the home repository against a delivery
  repository it has just created.
- Two evaluations in different repositories racing for the same branch.
- `head.ref` in the payload of a review event (reported from knowledge, not read in GitHub's
  documentation).

**Cut for speed** (also in the [register of cuts](../cuts.md))

| Cut | To take it up again |
| --- | --- |
| An event when provisioning finishes | A dispatch at the end of provisioning and a guard exception for the provisioning App. "Next work" does not change. |
| Automatic correction of a red draft | A `workflow_run` trigger on the target's CI that calls `revise` with `checks.md`. It needs the round limit first. |
| A global limit on agents at once | A lock outside GitHub. There is no native form across repositories. |
| Auto-merge | A guard that accepts a merge made by the App and checks the approval instead of the actor. |
| Migration of stubs | A script that pushes them to `main` and updates the branches of open pull requests. |
| Epics ordered by declared dependencies in Code | A change inside "next work". |

**Left to other tickets**

- The round limit, who is told beyond GitHub's notification and the timeout of an agent job:
  [When an agent cannot converge](26-when-an-agent-cannot-converge.md).
- Passing the Architecture gate again after a contract change: "Consistency across artifacts"
  on the map. "Next work" has no rule for a second work item on the same subject.
- What the guard and the tokens allow: "Guardrails and audit".

**Portability:**

- The guard checks membership of the role teams instead of one login, and the person who
  merges is whoever the repository lets merge.
- With several people in a gate, auto-merge and the event after provisioning are likely
  wanted; both are in the table of cuts.
- `guard` and `advance` are plain Actions jobs and move unchanged. Under `gh-aw` each agent
  definition is its own compiled workflow, chosen by an `if:` per job, because `uses:` cannot
  be computed.
- `gh-aw` lets the agent name the branch. The prompt dictates the name, with
  `preserve-branch-name: true` and `allowed-branches` on the pattern, so a wrong name is
  refused rather than misrouted.
