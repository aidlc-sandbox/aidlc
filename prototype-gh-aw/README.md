# PROTOTYPE: gh-aw spike (throwaway, delete me)

Answers "gh-aw spike" (`.scratch/release-1/issues/23-gh-aw-spike.md`). It lives on `main`
only while the ticket runs, because `workflow_dispatch` reads workflow files from the default
branch. Afterwards it is archived on the branch `prototype/gh-aw-spike` and removed from `main`.

Loop, as GitHub Agentic Workflows on the `claude` engine:

- `.github/workflows/proto-aw-stage.md`: a manual dispatch runs dummy stage 1, which proposes
  two files under `artifacts/stage-1/` as a pull request through `safe-outputs` as
  `aidlc-sandbox-agent[bot]`. Merging that pull request runs dummy stage 2.
- `.github/workflows/proto-aw-revise.md`: a "Request changes" review on a `[proto-aw]` pull
  request runs a fresh revision that pushes to the same branch and replies with a comment.

Nothing here is product code.
