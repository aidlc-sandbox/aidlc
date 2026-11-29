# Stage orchestration

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 03, 08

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
  the epics; an epic's Stories gate starts Code for its stories (and Design, not built in
  release 1). A run ends when its last code pull request is approved.
- Work is sequential only among pull requests on the same target. Stories pull requests of
  different epics, code pull requests on different targets and different runs may proceed in
  parallel. Release 1 builds the sequential path because the slice has one target; decide here
  how much parallelism to turn on, and make no choice that prevents the rest. The developer
  stressed that lead time matters at the scale of the real programme.
- Epics follow the Plan's order; the stories of an epic carry a declared order.
- A stage that finds a gap upstream reports it in its pull request and does not fix it.
