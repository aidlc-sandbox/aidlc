# 11: Closing the review window

**What to build:** `record` handles GitHub's refusal of an approval for a superseded commit.
When the approval is refused, it reads the pull request's head again. If the head moved, the
outcome is "superseded":
- the job summary says the proposal moved while the decision was being recorded, and that the
  wake of that push asks the holder again;
- nothing is written in Jira;
- the run ends green.

If the head did not move, the error is thrown as today. The case is told by the head read
again, never by the 422's message. The rule is in the pure core and tested there (ADR-0017).
The Product adds no dismissal of its own. A Request changes on a superseded commit is accepted:
it fails closed. See
[Closing the review window](../../sandbox-before-production/issues/05-closing-the-review-window.md)
and [Early check 10 in the sandbox](../../sandbox-before-production/issues/04-early-check-10-in-the-sandbox.md).

**Takes up a Cut:** "Closing the window between the last check and the Proxy reviewer's review".
The Roadmap moves the Blocker to Taken up with a link to the decision. Early check 10 stays in
Wave 0, as a corporate check of GitHub's refusal only, because a corporate ruleset or
permission may differ; say it once. The register of cuts drops the reconciliation proposal.

**Blocked by:** 10 (`gate.md` says the Preflight verifies the parameter)

**Status:** resolved

- [x] Core tests: refused with the head moved ("superseded", nothing written, green); refused with the head unchanged (thrown); accepted
- [x] Product documentation: `jira.md` (the window: an approval refused, the run green, a Request changes accepted) and `gate.md`, "Approvals lapse"; the Roadmap and the register of cuts

## Comments

Built in aidlc#109. `reviewAnswer` in `product/scripts/core/jira-decision.ts` tells GitHub's
answer to the Proxy reviewer's review; `record` reads the head again only after a refused
approval (422), so any other refusal is thrown as GitHub answered it.

**Verified:** the core's tests (refused with the head moved: superseded; refused with the head
unchanged, another status or a Request changes: thrown; accepted: recorded), `npm run
typecheck`, `npm test`, `npm run check`, and `test` green on the pull request.

**Not verified live**, as the decision says: the executor's path through a real 422 was not run,
since the race costs much to reproduce; GitHub's refusal itself is Early check 10's, settled in
the sandbox, and the first corporate Run repeats the call.
