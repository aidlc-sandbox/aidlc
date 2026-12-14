# The Run and "next work"

The workflow keeps no state of its own
([ADR-0011](../adr/0011-the-workflow-derives-what-to-start-from-repository-state.md)). An
event only wakes an **evaluation** of the [Run](../../GLOSSARY.md#workflow), which reads what
GitHub already holds in every repository of the Run and starts every
[Work item](../../GLOSSARY.md#workflow) that can start and has not started. A lost event
therefore never leaves the Run stuck: the next event, or a dispatch by hand, finds the same
work. Gaps add Amendments to this
([ADR-0016](../adr/0016-a-gap-found-downstream-is-corrected-upstream-by-an-amendment.md);
[Gaps and Amendments](amendments.md)), and the end of a Run adds its Retrospective
([ADR-0018](../adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md)).

## What wakes an evaluation

| Event | Where |
| --- | --- |
| push to `main`, which a merge makes | the Delivery repository or a Target repository |
| dispatch of the `aidlc` stub with no inputs, on `main` | the same |
| an Amendment's pull request closed without a merge | the Delivery repository |
| the end of a run whose evaluation started Agents, or whose Revision published | the run's own repository |
| the end of start-run, after Planning opened the Plan pull request | the home repository |

The last two are **follow-up** evaluations: they start work like any other, but never dispatch
the run report ([The end of a Run](#the-end-of-a-run-and-the-retrospective)).

Every evaluation covers the whole Run, whichever repository woke it, so every event is also a
recovery. Any other pull request closed, a review or a comment wakes none: they start a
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
  service --> over([Run over: its code is approved])
  app --> over
  over --> retrospective["Retrospective<br>aidlc/retrospective/CODE"]
  dispatch([retrospective dispatch,<br>Run stopped or unfinished]) --> retrospective
  gap[/"an open pull request reports a Gap"/] --> amendment["Amendment of the Artifact<br>aidlc/amend/STAGE/ID-N"]
  amendment -- merged --> revision["Revision of each pull request it answers"]
  contract[/"an approved Contract differs from a Target's copy"/] --> contractcode["Code for the changed Contract<br>aidlc/code/TARGET/CONTRACT-N"]
```

- **Planning** is never started by an evaluation: start-run runs it, because it follows no
  Gate ([The repositories of a Run](repositories.md#starting-a-run)).
- **One queue per Target**: Code waits while any `aidlc/code/*` branch is open there; epics go
  in the Plan's order and stories by number, and a frontend queue stops at the first story
  whose epic has no approved Design. The backend and frontend of one story start together when
  both can. A changed Contract goes before the next story: Code for it brings the Target's
  code in line with the copies ([Agents and Runtimes](agents-and-runtimes.md#code-for-a-changed-contract)).
- **An Amendment** starts for an approved Artifact that an open pull request reports a Gap on,
  one open per Artifact; **nothing that depends on an Artifact under an open Amendment** starts
  ([Gaps and Amendments](amendments.md#what-starts-an-amendment)).
- **Removing an epic from the Run scope** closes nothing: it only keeps new work from starting.
- **Only a merge into `main` counts.** A Work item's pull request retargeted by hand to another
  base and merged there passed no Gate: the story's code is not on `main`, so its Target's
  queue waits; an Amendment merged there starts no Revision, and its Artifact stays under it.
  While its branch exists the Work item reads as a claim with no pull request, stopped until a
  person deletes the branch; then it starts again, or for an Amendment ends unmerged. The
  Jira mirror ([Jira](jira.md)) and the run report ([Measuring a Run](measuring.md)) count a
  merge the same way.

## The end of a Run and the Retrospective

The Run is over when **its code is approved**
([ADR-0018](../adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md)):

- the Run scope names at least one epic of the Plan;
- every epic of the scope has stories on `main`;
- every such story has its code pull request merged into `main` in every Target its Tasks name;
- no Target's Contract copy differs from the approved Contracts it holds or consumes;
- nothing is open: no open pull request and no claim on an `aidlc/` branch in any repository of
  the Run, the Retrospective's own apart. A stopped Work item, an open Amendment and an open pull
  request of the Run scope all keep the Run going.

A Run whose Architecture is approved and whose Run scope is not chosen yet has nothing to start
and nothing open, but it is not over: it waits for the operator. The Run, and its lead time, end
here, before the Retrospective ([Measuring a Run](measuring.md)).

On a Run that is over, "next work" returns one more Work item, the **Retrospective**, on
`aidlc/retrospective/<code>` in the Delivery repository, owned at its Gate by the
[Product steward](ownership.md#the-product-steward). It is the one Work item that a join
starts, and it starts once: when its branch does not exist and no pull request from it was
merged. A merged Retrospective never starts again, even when the Run scope grows afterwards and
its new epics are delivered. Closing its pull request and deleting its branch makes it startable
again, as for every Work item of fixed name. The Run stays over while the Retrospective is
claimed, open or merged.

The evaluation that finds the Run over says so in its summary, claims the Retrospective and
dispatches the run report ([Measuring a Run](measuring.md)) in the same pass. Only an evaluation
that an event of a Run repository woke dispatches the report; a follow-up evaluation does not,
so starting the Retrospective's Agent does not build it twice. The merge of the Retrospective is
a push to `main`: the evaluation it wakes finds the Run over again, starts nothing, and
dispatches the last report.

The claim starts the Retrospective's Agent, which opens its pull request in the Delivery
repository ([The Retrospective](retrospective.md)).

### Starting a Retrospective by dispatch

A Run that is stopped or unfinished never has its code approved, so "next work" never starts its
Retrospective. The operator starts it with a dispatch of the home repository's `retrospective`
workflow, naming the Bounded context, as for the Run scope
([`retrospective.ts`](../../product/scripts/retrospective.ts), core
[`core/retrospective-dispatch.ts`](../../product/scripts/core/retrospective-dispatch.ts)). A Run
repository's stub takes no inputs and is never migrated, so the dispatch lives in the home
repository.

- **`validate`** writes nothing: it reads the Delivery repository with the agent App's read-only
  token for it alone, so a Bounded context that names no repository fails there. It refuses,
  claiming nothing, when the dispatch does not come
  from the operator on `main`, when the Bounded context does not name a Delivery repository of
  this Product, or when the Retrospective has started: its branch exists, or a pull request from
  it was merged.
- **`claim`** runs only for the operator, in the `agent` environment. It reads again with an
  agent App token for that one repository and creates `aidlc/retrospective/<code>` at the `main`
  commit it read, whatever "next work" would say. A branch that an evaluation created first is a
  refusal: that evaluation runs the Agent.
- **`retrospective`** runs the adapter on the claim, as an evaluation does.

## Choosing the Run scope

The [Run scope](../../GLOSSARY.md#workflow) is `docs/run.yaml` on `main` of the Delivery
repository: `all` of the Plan's epics, or a list of epic identifiers. Absent, the Run takes no
epic yet, so a Run stops after Architecture until the operator chooses. The operator chooses
with one dispatch of the home repository's `scope` workflow, naming the Bounded context and
`all` or the epics, separated by commas or spaces
([`scope.ts`](../../product/scripts/scope.ts), core
[`core/scope.ts`](../../product/scripts/core/scope.ts)).

The dispatch opens a pull request on `aidlc/scope/<code>` in the Delivery repository, authored
by the agent App, that changes only `docs/run.yaml`. The Roles the Approval matrix names for
that path ([reference](reference.md#approval-matrix), [Who approves what](ownership.md))
approve it and merge it like any other, and the merge wakes the evaluation that starts Stories
of each epic now in the Run scope. It is no Work item: no Agent runs and nothing claims the
branch. The file is among the protected paths ([reference](reference.md#protected-paths)), so
no Agent writes it either ([Guardrails and audit](guardrails-and-audit.md)).

**`validate`** writes nothing: it reads the Delivery repository with the agent App's read-only
token for it alone, so a Bounded context that names no repository fails there. It refuses,
opening nothing, when:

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
| Retrospective of the Run | `aidlc/retrospective/<code>` | Delivery |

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
   repository. It names the Run's repositories (the Delivery repository and the Targets of its
   manifest that exist, which it finds with a token for the Delivery repository and one that
   reads only the organization's metadata), mints the agent App's read-only token for them,
   reads the snapshot ([`run-snapshot.ts`](../../product/scripts/core/run-snapshot.ts) says which files of
   `main`), calls "next work", then mints a token that may write only to the repositories it
   claims in and creates each claim's branch at the `main` commit it read. It hands the Work
   items it claimed, and the Revisions after a merged Amendment, to the next job, and writes its
   summary: what started, what another evaluation claimed first, what could not be claimed
   (left to the next evaluation), every stopped Work item, and whether the Run is over. A Target
   repository with no `main` yet counts as not existing.
   When the Run is over and the evaluation is not a follow-up, a small `report` job sends the
   home repository the `report` dispatch with the agent App's token for the home repository
   alone.
3. **`agent`** runs the Claude Code adapter once per Work item
   ([Agents and Runtimes](agents-and-runtimes.md)). The Agent's commit goes onto the claimed
   branch. An Amendment also receives the pull requests whose Gaps it takes, and a
   Revision after merged Amendments their numbers; that Revision waits in the queue of its pull
   request, as one started by a review does.

The adapter mints its own token only after its Agent has finished, as for Planning.

## Stopped Work items and the ways on

A Work item is stopped when its Agent will not start again until a person acts outside the
review: its last job failed or was cancelled, or its pull request had `revision_limit`
Revisions ([reference](reference.md)). Waiting for a Role is not stopped, and neither is a red
draft. Nothing is stored: each state is read back from GitHub. Planning is the one Work item
that nobody claims: start-run runs it, and its `publish` pushes the branch.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Claimed: an evaluation, or the retrospective dispatch, creates the branch
  Claimed --> Open: the Agent's pull request opens (Code as a draft)
  Claimed --> ProposalFailed: a job of the adapter fails or is cancelled
  ProposalFailed --> Claimed: re-run the failed jobs
  Open --> Revising: "Request changes", or a merged Amendment it asked for
  Revising --> Open: the Revision pushes and replies
  Revising --> Open: nothing newer to answer
  Revising --> RevisionFailed: a job fails or is cancelled, "Work item stopped"
  RevisionFailed --> Revising: re-run the failed jobs, or a new "Request changes"
  Revising --> AtLimit: the Revision that reaches revision_limit replies
  AtLimit --> AtLimit: "Request changes", "Work item stopped"
  Open --> Merged: approved and merged into main
  AtLimit --> Merged: a push by hand, approved and merged
  Open --> ProposalFailed: closed without a merge, its branch kept
  Merged --> [*]
  ProposalFailed --> [*]: delete the branch and dispatch
  RevisionFailed --> [*]: close (an Amendment), or close, delete the branch and dispatch
  AtLimit --> [*]: close (an Amendment), or close, delete the branch and dispatch
```

| State | Read from | Who says so |
| --- | --- | --- |
| Proposal failed | a claimed branch with no pull request | the run's summary, and every evaluation's |
| Revision failed | a "Work item stopped" comment of the App newer than the last review | that comment, and every evaluation's summary |
| At the limit | as many Revision replies of the App as `revision_limit` | the same comment, posted once per new "Request changes" |

After a job of the adapter fails or is cancelled, its **`notify`** job runs, in the `agent`
environment, with no Agent ([`agent-job.ts`](../../product/scripts/agent-job.ts), core
[`work-item-stopped.ts`](../../product/scripts/core/work-item-stopped.ts)). It reads the cause
that the failed step wrote before it exited, and on a pull request posts "Work item stopped" as
the App; a proposal has no pull request yet, so the same text goes in the run's summary next to
the claim. At the limit, `read` posts the same comment itself. The comment holds:

- **the cause**: the Agent's `max_turns`; the subscription's usage limit, with "re-run after
  the reset" and the reset time; the Agent's `timeout`; an error of its session; the check of
  the changed paths, naming the files; a working tree that holds agent configuration; or, for a
  job that wrote no cause, "failed: see the run", and for a cancelled one its time limit or a
  cancel by hand;
- a link to the run and the product SHA;
- the ways on.

It mentions nobody: the person who asked for the Revision is the actor of the run, so GitHub
tells them. An `agent` job that GitHub cancelled while it waited in the queue of its branch,
because a newer run of the same Work item replaced it, stops nothing.

The ways on are native gestures:

- **re-run the failed jobs.** They run again with the same inputs: a proposal finds its claim,
  so `advance` does not run and nothing is claimed twice; a Revision runs again with the reviews
  it read. After the usage limit, only once it has reset. At the limit a re-run stops the same
  way, so the comment leaves it out;
- **push by hand and approve**, on a pull request;
- **close the pull request, delete the branch and dispatch the stub with no inputs.** The Work
  item can start again from nothing, with no Revision counted, and the dispatch starts whatever
  is missing. Code for a changed Contract takes its next number instead;
- **close an Amendment's pull request**, which refuses the Amendment: the Gaps it takes count as
  answered, so no Amendment starts again for them, and the assumptions they state stand;
- **leave the Run stopped and look back on it**: the `retrospective` dispatch of the home
  repository starts its Retrospective
  ([Starting a Retrospective by dispatch](#starting-a-retrospective-by-dispatch)). The
  Retrospective's own comment leaves this way out.

## Portability

`guard`, `advance` and "next work" are shared by both Runtime adapters: on `gh-aw` the `agent`
and `publish` jobs give way to one job that calls the compiled workflow of the Agent
([ADR-0013](../adr/0013-release-1-builds-both-runtime-adapters.md)). The "Work item stopped" comment
and the stopped states move unchanged, and `notify` is the same job, after that one. A called
workflow passes no step's cause, so on `gh-aw` the comment says that the compiled workflow
failed or was cancelled and points to the run and to `gh aw audit`. With Copilot as the
engine, its premium-request limit replaces the usage limit and has its own message to
recognise. In the corporate environment someone must own stopped Work items, likely
the Tech Lead, and mentioning that Role's team in the comment is a small addition. In the
corporate environment, when its environment file makes the repositories private, every read of
another repository already takes the agent App's read-only token, narrowed to what it reads:
`advance`'s, the Claude Code adapter's checkouts, and `validate` of `scope` and `retrospective`
([GitHub](../adoption/github.md), step 9). The `gh-aw` adapter's checkouts do not yet, a Blocker
of the [Roadmap](../roadmap.md#blockers-to-build). The `scope` dispatch has no Agent and is the
same on both Runtimes; the `retrospective` dispatch's Agent runs through whichever adapter the
environment file names, like every other.
