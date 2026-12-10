# 78: "Next work" counts only a merge into `main`

**What to build:** "next work" treats a pull request as merged only when it was merged into `main` of its repository, as the Jira mirror (70) and the run report (71) already do. Today `next-work.ts` reads `mergedAt` alone: a Work item branch retargeted by hand to another base, such as an unprotected branch, and merged there passes no Gate, yet "next work" takes it as done. For a story's code it then starts the next story on that Target's queue; for any Work item it ends the branch's claim; for an Amendment it starts the Revisions of the pull requests that asked for it. The snapshot's `PullRequest` gains the base branch (`advance.ts` reads `base.ref`), and every place that reads `mergedAt` checks it: `isOpen`, `isMerged`, and the merged Amendments that start a Revision. The adapter's own reading of merged Amendments for a Revision (`agent-job.ts`, `mergedAmendments`) gets the same check. The stub's `jira-mirror` dispatch on a merged code pull request (`stub-dispatches.ts`) may stay as it is: a wake reads everything again and the mirror already refuses another base. See ADR-0011; spec, "Orchestration".

**Blocked by:** none

**Status:** resolved

- [x] A code pull request merged into another base leaves the story's code not on `main`: its queue waits, and its branch, if it still exists, is a claim
- [x] An Amendment merged into another base starts no Revision, and its Artifact stays under an open Amendment while its branch exists
- [x] A Work item merged into `main` behaves as today (the existing cases of `next-work.test.ts` pass with the base set)
- [x] Product documentation: `run-and-next-work.md` says that only a merge into `main` counts

## Comments

**2026-12-09, from ticket 71.** Found by the Fable review of the Jira mirror (70), whose defect 4
was the same reading in `jira-mirror.ts`. The run report counts a merge only into `main`
(`mergedIntoMain` in `run-report.ts`), but it takes "Run over" and the stopped Work items from
`nextWork`, so the two agree once this is fixed. Nothing in the sandbox has been merged into
another base so far.

**2026-12-10, resolved in pull request #68.** `PullRequest` carries `baseRef` (`advance.ts` and
the run report fill it); `mergedIntoMain` moved from `run-report.ts` to `next-work.ts` and is now
the only merge test in `isOpen`, `isMerged` and the merged Amendments that start a Revision.
`isOpen` ends a numbered Work item only on a closed pull request that was not merged: one merged
into another base ends nothing, so its branch while it exists is a claim. `agent-job.ts`
(`mergedAmendments`) skips an Amendment whose base is not `main`. `stub-dispatches.ts` left as it
is, as the ticket allows. Verified: two new cases in `next-work.test.ts` (code merged into another
base: the queue waits, the branch is a claim, and once deleted the story starts again; an
Amendment merged into another base: no Revision, the code citing its decision held back while the
branch exists, released once it is deleted) fail on the old code and pass on the new; the existing
35 pass with `baseRef: "main"`; `npm test` 643 pass, typecheck and check clean, `test` green on
the pull request. Docs: `run-and-next-work.md` (the rule, "merged into main" in the state
diagram) and `amendments.md`. No workflow changed, so no stub-tree probe and no gh-aw regeneration.
