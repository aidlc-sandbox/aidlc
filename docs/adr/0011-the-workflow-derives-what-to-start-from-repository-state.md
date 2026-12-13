# The workflow derives what to start from repository state

> Amended by ADR-0016 (2026-12-06): a Gap starts an Amendment, a Work item on the branch
> `aidlc/amend/<stage>/<id>-<n>`, one open per Artifact. The run that publishes a pull request
> evaluates "next work" again before it ends. A merged Amendment also starts a Revision, and
> a changed Contract starts a Work item of Code.
>
> Amended by ADR-0018 (2026-12-08): a Run is over when its code is approved, no longer whenever
> nothing can start and nothing is open, which was also true of a Run waiting for its Run
> scope. The end of a Run starts one Work item, the Retrospective, on
> `aidlc/retrospective/<code>`: "no work item is started by them", below, now holds for the end
> of a story only.

A run spans several repositories, fans out into many work items and must survive failed and
limit-stopped jobs without a scheduler. So the workflow keeps no state of its own. An event
only wakes it: one function, "next work", then reads the run's repositories and returns every
work item that can start and has not started. What it reads is what GitHub already holds:

- approved artifacts on `main` of the delivery repository, and the run scope in
  `docs/run.yaml`;
- work in flight, as branches named `aidlc/<stage>/<id>` and their pull requests, in the
  delivery repository and in every target repository of the manifest.

The waking events are a `push` to `main` of the delivery repository or of a target repository,
and a manual dispatch of the same workflow. A "Request changes" review still starts a revision
of the pull request it is made on (ADR-0007).

The branch name is the identity of a work item, and creating the branch is its claim. Git
makes a branch unique in its repository and creates it atomically, so two evaluations that
compute the same work item cannot both start it.

## Considered options

- **A fixed successor per event:** the merge of an Architecture pull request starts Stories,
  with labels or pull request metadata carrying the state. Rejected. Fan-out, the wait of a
  frontend code pull request for its Design gate and recovery after a failure each need
  their own bookkeeping, and a lost event leaves the run stuck with no gesture that repairs
  it.
- **`pull_request: closed` as the event,** as ADR-0007 first had it. Rejected for `push`. A
  merge makes both, with the person who merged as actor, but the push runs the workflow file
  on `main` and not the one frozen in the pull request's merge ref. It also covers a merge
  that carries no work item, such as a change of the run scope.
- **A label or a hidden marker in the pull request body as identity.** Rejected. A reviewer
  can remove a label, neither is unique, and neither can serve as a claim. `gh-aw` can carry
  all three, the branch through `preserve-branch-name` and `allowed-branches`.
- **A state file in the delivery repository.** Rejected. It is a second record that can
  disagree with the pull requests, and every agent job would have to write it.

## Consequences

- Every evaluation covers the whole run, whichever repository the push was in. A merge in a
  target can start a work item that fell behind elsewhere, so every event is also a recovery.
- Nothing waits on a join. A story is done when its code pull requests in every target are
  merged, and a run is over when nothing can start and nothing is open, but both are only
  read from the state: no work item is started by them.
- Three native gestures recover from any failure, because the agent publishes only at the
  end of its job:
  - re-running the failed job, which finds its claim and uses it;
  - dispatching the workflow by hand, which starts whatever is missing and lists the claims
    that have no pull request;
  - closing a pull request and deleting its branch, which makes the work item startable
    again.
- A branch that was claimed and never published blocks its work item until one of those
  gestures.
- The claim needs the App token before any agent runs. It is minted in the job that
  evaluates, which runs no agent; the job that runs an agent still mints its own token only
  after the agent has finished (ADR-0007).
- Concurrency groups do not span repositories, so the branch claim is the only guard between
  evaluations in different repositories. Inside one repository evaluations queue.
- There is no global limit on agents running at once. The limits are structural: one open
  code pull request per target, one Stories and one Design pull request per epic.
- Events made by an App are skipped by the actor guard (ADR-0007), so nothing starts when
  provisioning finishes: the first push to a new repository is the provisioning App's.
  Planning is therefore run by the start-run workflow itself, and Code relies on a target
  repository existing by the time its Stories gate passes.
- Every reaction of the Product starts from an event: a GitHub trigger, a repository dispatch,
  a call pushed out of Jira. Nothing polls and no workflow runs on a schedule, a scheduled
  reconcile included: what a failure left undone is started by a re-run or by the next event
  (the developer's standing rule of 2026-12-05, recorded on 2026-12-13).
- "Next work" is a function of a snapshot of the repositories, so it is tested without
  GitHub.
- The run scope changes only through a pull request that the App opens. A dispatch `scope` in
  the home repository writes `docs/run.yaml` on the branch `aidlc/scope/<code>`, which is no
  work item, and the owner of that path approves and merges it. A person cannot change the
  file alone: the delivery repository's ruleset has no bypass and an author cannot approve
  their own pull request (amended on 2026-12-06).
