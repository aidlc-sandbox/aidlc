# When an agent cannot converge

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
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
