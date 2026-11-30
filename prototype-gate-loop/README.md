# PROTOTYPE: gate loop walking skeleton (throwaway, delete me)

Answers "Gate loop walking skeleton" (`.scratch/release-1/issues/08-gate-loop-walking-skeleton.md`).
It lives on `main` only while the ticket runs, because `workflow_dispatch` and
`issue_comment` read workflow files from the default branch and the `agent` environment
accepts `main` only. Afterwards it is archived on the branch
`prototype/gate-loop-walking-skeleton` and removed from `main`.

Loop: a manual dispatch of `proto-gate-loop` runs dummy stage 1, which proposes two files
under `artifacts/stage-1/` as a pull request by `aidlc-sandbox-agent[bot]`. A review with
"Request changes" (or a `/revise` comment) starts a fresh revision run on the same branch.
Merging the stage 1 pull request starts dummy stage 2.

Nothing here is product code.
