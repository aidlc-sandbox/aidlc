# When an agent cannot converge

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
Blocked by: 11

## Question

When does the workflow stop asking an agent, and who is told?

Decide: how many revisions a work item may have before the workflow refuses another; what a
code pull request that stays red as a draft waits for, and for how long; the timeout of an
agent job; what a stopped work item looks like to the roles that own it; and whether anyone is
told beyond GitHub's own notification to the person who caused the event.

## Comments

**2026-12-05, from "Stage orchestration".**

- Nothing starts automatically on a red draft. A "Request changes" review on the draft starts
  an ordinary revision, which also receives the output of the failed checks.
- The adapter runs the product's checks in the job before it opens a code pull request, so a
  red draft should be rare.
- Automatic correction of a red draft was cut for speed. It returns as a `workflow_run`
  trigger that calls `revise`, and it needs the round limit decided here first.
- Only GitHub's own notification is sent today. A job started by an App notifies nobody
  ("Jira mirror").
- A claimed branch that never got a pull request blocks its work item until a person re-runs
  the job, or deletes the branch and dispatches the stub. Decide whether that needs more than
  the list in the dispatch's summary.
- The number of revisions of a work item can be read from the state: the agent's commits on
  the branch, or its reply comments. No counter needs to be stored (ADR-0011).
- What a run stopped by the usage limit looks like is still unseen.

**2026-12-05, from the scope redraw.**

- Approvals from Jira are now in release 1, so a Role that owns a stopped Work item may have
  no GitHub account and gets no GitHub notification at all. What such a reviewer sees is for
  "Review issue in Jira"; decide here only what a stopped Work item is, so that it can be
  shown there.

**2026-12-05, from "Guardrails and audit".**

- The mechanism for an agent job's timeout is decided: each agent definition carries `timeout`
  (the job's `timeout-minutes`) and `max_turns`. A limit that is hit fails the job and publishes
  nothing (ADR-0012). This ticket keeps the values, what a stopped work item looks like and who
  is told.

## Answer

The workflow stops asking an Agent when its job fails or when its pull request has had five
Revisions. A stopped Work item says so on its pull request, as a comment of the App, and
nobody else is told beyond GitHub's own notification. A red draft waits for a person with no
deadline. Decided with the developer on 2026-12-05; nothing here was run. The glossary's
**Work item** gains what "stopped" means. No ADR: a revision limit is easy to change.

**A stopped Work item**

A Work item is stopped when its Agent will not be started again until a person acts outside
the review:

1. its last job failed, a proposal or a Revision, whatever the cause (timeout, `max_turns`,
   usage limit, the check of the changed paths, any other error);
2. its pull request reached the revision limit.

A pull request waiting for a Role, a red draft included, is not stopped: an ordinary review
moves it on. Both states are read from the repository, never stored (ADR-0011):

| State | Read from |
| --- | --- |
| Proposal failed | a claimed branch `aidlc/<stage>/<id>` with no pull request |
| Revision failed | a "Work item stopped" comment of the App newer than the last review |
| Limit reached | the App's revision replies on the pull request equal `revision_limit` |

"Review issue in Jira" shows these states to a reviewer with no GitHub account.

**Revision limit**

- `revision_limit: 5` in `product.yaml`, one value for every agent.
- Counted per pull request: the App's reply comments, one per Revision that ran the Agent. A
  revision that ends without running the Agent, and a failed one, add nothing.
- At the limit, `revise` runs no Agent. It answers every new "Request changes" review with the
  "Work item stopped" comment.
- No gesture raises the limit for one Work item. The ways on are:
  - a person pushes commits to the branch by hand, and a Role approves. The person who pushed
    may approve if they hold the Role; the baseline does not turn on approval of the most
    recent push. The commits stay in the pull request's history; the Agent record covers only
    the Agent's work;
  - closing the pull request, deleting its branch and dispatching the stub starts the Work
    item again from nothing, with the count at zero.
- When the automatic correction of a red draft returns, each correction is a Revision and uses
  the same limit.

**A red draft**

- It waits with no deadline for a "Request changes" review, which starts an ordinary Revision
  with the output of the failed checks ("Stage orchestration"), or for a person to close it.
  A deadline would need a scheduled scan, which the product never runs.
- Meanwhile it holds its target's queue, as any open code pull request does.

**Starting values of the limits on length**

| Agents | `timeout` (minutes) | `max_turns` |
| --- | --- | --- |
| `planning`, `architecture`, `stories`, `design` | 30 | 100 |
| `code-service`, `code-app` | 60 | 200 |

A Revision uses its Agent's values. "Model and effort per stage" tunes them on measured runs.

**The "Work item stopped" comment**

- Posted by the App on the pull request. It holds the cause, a link to the run, the product
  SHA and the ways on (re-run the failed job; push by hand and approve; close, delete the
  branch and dispatch).
- A failed Revision: a `notify` job after the agent job, `needs` it and runs on
  `failure() || cancelled()`. It mints the App token and runs no Agent.
- The limit reached: `revise` itself posts it.
- The cause, when known. The adapter writes a reason before it exits on `max_turns`, the usage
  limit or the check of the changed paths. `cancelled` with no reason reads as the timeout (or
  a manual cancel). Otherwise the comment says "failed, see run". On the usage limit it adds
  "re-run after the reset".
- It mentions nobody. The reviewer who asked for the Revision is the actor of the failed run,
  so GitHub mails them, and is a participant of the pull request, so the comment reaches them.

**A failed proposal**

A proposal that fails leaves a claimed branch and no pull request. Nothing is added: GitHub
mails the actor of the run (who merged or dispatched), and a manual dispatch lists the claims
without a pull request in its summary. The owning Role is not involved yet.

**Who acts**

Every way on is a GitHub gesture, so whoever runs the Run on GitHub acts: the developer in the
sandbox. No new Role, and a Role that approves only from Jira only sees that the Work item
stopped.

**Unverified**

- A `needs` job on `failure() || cancelled()` running after a job killed by `timeout-minutes`.
- What a job stopped by the usage limit prints, and so whether the adapter can recognise it.

**Cut for speed** (also in the [register of cuts](../cuts.md))

| Cut | To take it up again |
| --- | --- |
| A notice for a failed proposal beyond GitHub's own notification | The `notify` job opens an issue in the repository when the job has no pull request. |

**Portability:** the limit, the values and the comment move unchanged. On the `gh-aw` adapter
`timeout` and `max_turns` map to its frontmatter and `notify` is a plain job after the compiled
workflow's agent job; the reason file needs the same check there. In the corporate environment
someone must own stopped Work items, likely the Tech Lead, and mentioning that Role's team in
the comment is a small addition. Usage limits become Copilot premium-request limits, with
their own message to recognise.
