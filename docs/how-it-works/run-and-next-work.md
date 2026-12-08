# The Run and "next work"

The workflow keeps no state of its own
([ADR-0011](../adr/0011-the-workflow-derives-what-to-start-from-repository-state.md)). An
event only wakes an **evaluation** of the [Run](../../GLOSSARY.md#workflow), which reads what
GitHub already holds in every repository of the Run and starts every
[Work item](../../GLOSSARY.md#workflow) that can start and has not started. A lost event
therefore never leaves the Run stuck: the next event, or a dispatch by hand, finds the same
work. Gaps add Amendments to this
([ADR-0016](../adr/0016-a-gap-found-downstream-is-corrected-upstream-by-an-amendment.md)).

## What wakes an evaluation

| Event | Where |
| --- | --- |
| push to `main`, which a merge makes | the Delivery repository or a Target repository |
| dispatch of the `aidlc` stub with no inputs, on `main` | the same |
| the end of a run whose evaluation started Agents, or whose Revision published | the run's own repository |
| the end of start-run, after Planning opened the Plan pull request | the home repository |

Every evaluation covers the whole Run, whichever repository woke it, so every event is also a
recovery. A pull request closed, a review or a comment wakes none: they start a
[Revision](gate.md#a-revision) or nothing. The run that publishes evaluates once more before it
ends so that what it published, a [Gap](../../GLOSSARY.md#workflow) for instance, starts its
work at once. It does so only once: what that last evaluation starts waits for the next event.

## What starts each Work item

"Next work" is one pure function,
[`next-work.ts`](../../product/scripts/core/next-work.ts), of a snapshot of the Run's
repositories: the approved Artifacts on `main` of the Delivery repository, the Run scope in
`docs/run.yaml`, and the `aidlc/` branches and pull requests of the Delivery repository and of
every Target repository that exists. Its module header holds every rule; the flowchart shows
the Stages.

```mermaid
flowchart TB
  startrun([start-run dispatch]) --> planning["Planning<br>aidlc/planning/CODE"]
  planning -- "Plan merged" --> architecture["Architecture<br>aidlc/architecture/CODE"]
  architecture -- "decisions and manifest merged,<br>epic in the Run scope" --> stories["Stories of an epic<br>aidlc/stories/EPIC"]
  architecture -. "manifest merged" .-> provisioning[["provisioning creates the Targets"]]
  stories -- "stories merged,<br>a Task names an app" --> design["Design of an epic<br>aidlc/design/EPIC"]
  stories -- "stories merged, Target exists,<br>its queue free, next story in order" --> service["Code of a story on a service<br>aidlc/code/STORY"]
  design -- "Design merged, and the same" --> app["Code of a story on an app<br>aidlc/code/STORY"]
  service --> over([Run over: nothing can start, nothing is open])
  app --> over
  gap[/"an open pull request reports a Gap"/] --> amendment["Amendment of the Artifact<br>aidlc/amend/STAGE/ID-N"]
  amendment -- merged --> revision["Revision of each pull request it answers"]
  contract[/"an approved Contract differs from a Target's copy"/] --> contractcode["Code for the changed Contract<br>aidlc/code/TARGET/CONTRACT-N"]
```

- **Planning** is never started by an evaluation: start-run runs it, because it follows no
  Gate ([The repositories of a Run](repositories.md#starting-a-run)).
- **One queue per Target**: Code waits while any `aidlc/code/*` branch is open there; epics go
  in the Plan's order and stories by number, and a frontend queue stops at the first story
  whose epic has no approved Design. The backend and frontend of one story start together when
  both can. A changed Contract goes before the next story.
- **Nothing that depends on an Artifact under an open Amendment** starts.
- **Removing an epic from the Run scope** closes nothing: it only keeps new work from starting.

The Run is over when nothing can start and nothing is open. Nothing is started by that
verdict: the evaluation that reaches it says so in its summary.

## Choosing the Run scope

The [Run scope](../../GLOSSARY.md#workflow) is `docs/run.yaml` on `main` of the Delivery
repository: `all` of the Plan's epics, or a list of epic identifiers. Absent, the Run takes no
epic yet, so a Run stops after Architecture until the operator chooses. The operator chooses
with one dispatch of the home repository's `scope` workflow, naming the Bounded context and
`all` or the epics, separated by commas or spaces
([`scope.ts`](../../product/scripts/scope.ts), core
[`core/scope.ts`](../../product/scripts/core/scope.ts)).

The dispatch opens a pull request on `aidlc/scope/<code>` in the Delivery repository, authored
by the agent App, that changes only `docs/run.yaml`. The operator owns that path
([Who approves what](ownership.md)), approves and merges it like any other, and the merge wakes
the evaluation that starts Stories of each epic now in the Run scope. It is no Work item: no
Agent runs and nothing claims the branch. The file is a protected path, so no Agent writes it
either ([Guardrails and audit](guardrails-and-audit.md)).

**`validate`** holds no secret, and refuses, opening nothing, when:

- the dispatch does not come from the operator, as actor and as triggering actor, or not from
  `main`;
- the Bounded context does not name a Delivery repository of this Product (its `aidlc` stub
  does not call the home repository);
- the Plan is not on `main` yet, or an identifier named is not an epic on `main`;
- a pull request of the Run scope is still open: merge or close it first;
- the scope asked for is the one on `main` already. `all` equals only `all`, because it also
  takes an epic that a later Amendment of the Plan adds, and naming every epic does not.

**`open`** runs only for the operator, in the `agent` environment. It reads again with an agent
App token for that one repository, writes one commit on the `main` commit it read, moves the
branch there (a branch left by an earlier pull request of the Run scope is reused) and opens the
pull request. Its body says what comes into the Run scope and what leaves it. An epic that
leaves keeps everything already open: the scope only ever starts work. An open pull request of
the Run scope keeps the Run from being over.

## Branches are identities and claims

A Work item's branch name is its identity, and creating the branch is its claim:

| Work item | Branch | Repository |
| --- | --- | --- |
| Planning | `aidlc/planning/<code>` | Delivery |
| Architecture | `aidlc/architecture/<code>` | Delivery |
| Stories of an epic | `aidlc/stories/<epic>` | Delivery |
| Design of an epic | `aidlc/design/<epic>` | Delivery |
| Code of a story on a Target | `aidlc/code/<story>` | that Target |
| Amendment of an Artifact | `aidlc/amend/<owning stage>/<id>-<n>` | Delivery |
| Code for a changed Contract | `aidlc/code/<target>/<contract>-<n>` | that Target |

A Work item has started when its branch exists or its Artifact is on `main`. GitHub creates a
branch once: of two evaluations that compute the same Work item, the second finds the branch
there and leaves the Work item to the first. Evaluations of one Run also queue in each
repository, so the claim is the only guard between evaluations in different repositories.

## The evaluation's jobs

The reusable workflow `aidlc` decides in its `guard` job, which holds no secret, whether the
event wakes an evaluation, and calls the reusable workflow `evaluate`
([`advance.ts`](../../product/scripts/advance.ts), core
[`core/advance.ts`](../../product/scripts/core/advance.ts)):

1. **`guard`** holds no secret and names the logins admitted: the operator only, as actor and
   as triggering actor. A merge by anyone else wakes no evaluation; the operator's dispatch
   then does what it would have done.
2. **`advance`** runs no Agent, in the `agent` environment, one at a time per Run in each
   repository. It mints the agent App's read-only token for the organization, reads the
   snapshot ([`run-snapshot.ts`](../../product/scripts/core/run-snapshot.ts) says which files of
   `main`), calls "next work", then mints a token that may write only to the repositories it
   claims in and creates each claim's branch at the `main` commit it read. It hands the Work
   items it claimed, and the Revisions after a merged Amendment, to the next job, and writes its
   summary: what started, what another evaluation claimed first, what could not be claimed
   (left to the next evaluation), every stopped Work item, and whether the Run is over. A Target
   repository with no `main` yet counts as not existing.
3. **`agent`** runs the Claude Code adapter once per Work item
   ([Agents and Runtimes](agents-and-runtimes.md)). The Agent's commit goes onto the claimed
   branch. A Stage whose Agent the adapter does not have yet fails in the adapter's `guard`,
   and its claim stays.

The adapter mints its own token only after its Agent has finished, as for Planning.

## Stopped Work items and the ways on

A Work item is stopped when its Agent will not start again until a person acts outside the
review. That is read from state and never stored:

- a claimed branch with no pull request: its proposal failed (or its Agent is still running);
- a "Work item stopped" comment newer than the last review: its last Revision failed;
- as many Revision replies of the App as `revision_limit` ([reference](reference.md)).

Every evaluation lists them in its summary. The ways on are native gestures:

- **re-run the failed job.** Only the failed `agent` job runs again, with the same inputs; the
  claim is already there, so `advance` does not run and nothing is claimed twice;
- **push by hand and approve**, for a pull request at its limit;
- **close the pull request, delete the branch and dispatch the stub with no inputs.** The Work
  item can start again, and the dispatch starts whatever is missing. An Amendment or Code for a
  changed Contract takes its next number instead.

## Not built yet

- Gaps and the pull requests an Amendment answers are not read from the bodies yet, so no
  Amendment starts.
- The Run-over evaluation does not dispatch `report` yet.
- The adapter runs the Planning, Architecture and Stories Agents only: a claimed Work item of
  a later Stage keeps its claim until its Agent exists.

## Portability

`guard`, `advance` and "next work" are shared by both Runtime adapters: on `gh-aw` only the
`agent` job changes, to the compiled workflow of the Agent
([ADR-0013](../adr/0013-release-1-builds-both-runtime-adapters.md)). In the
corporate environment the repositories are private: the read-only token for the organization
reads them as it reads public ones, but the adapter's checkout of a Target repository from a
run of another repository needs a token that can read it. The `scope` dispatch has no Agent and
is the same on both Runtimes; its `validate` reads the Delivery repository with the home
repository's own token, which cannot read a private repository, so in the corporate
environment it needs a read-only App token, as `open` already has.
