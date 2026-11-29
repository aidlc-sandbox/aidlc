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
