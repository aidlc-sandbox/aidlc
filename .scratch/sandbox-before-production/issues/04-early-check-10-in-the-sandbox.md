# Early check 10 in the sandbox

Map: [Sandbox before production map](../map.md)
Type: task
Status: resolved

## Question

Settle Early check 10 of the Roadmap with the sandbox's own accounts, on a throwaway
repository carrying the ruleset of a Run repository:

- does GitHub count an approval given on a commit that is no longer the head of the pull
  request, under that ruleset?
- can the Proxy reviewer (`aidlc-proxy-reviewer`) dismiss its own review with its token, and
  what does the API answer?

Record what was run and what GitHub answered. The agent drives it where the tokens allow; any
step that needs the browser goes to the developer as a checklist, one step per message.

## Answer

**Early check 10 passes in the sandbox, and GitHub itself closes the window**, as long as the
`main` ruleset keeps `dismiss_stale_reviews_on_push: true`, which the baseline of
`product/config/product.yaml` sets for every repository kind.

- **An approval for a superseded commit is refused.** Under the ruleset of a Run repository,
  `POST /repos/{owner}/{repo}/pulls/{n}/reviews` with `event: APPROVE` and a `commit_id` that is
  no longer the head answers **422** `"Review This pull request has been updated since you
  started reviewing. Please review the latest changes and resubmit."` No review is recorded,
  and the merge stays blocked ("Waiting on required approvals from
  aidlc-sandbox/functional-expert").
- **Even if recorded, it would not count.** An approval for a superseded commit recorded while
  the ruleset was disabled stayed `APPROVED` once the ruleset was active again, but
  `mergeStateStatus` was `BLOCKED`, `reviewDecision` `null`, and the merge answered **405**.
- **The parameter that does it is `dismiss_stale_reviews_on_push`.** With the same ruleset
  active but that parameter `false`, the same request was accepted and counted:
  `mergeStateStatus` `CLEAN`, `reviewDecision` `APPROVED`. With the ruleset disabled the
  request was accepted too.
- **A Request changes for a superseded commit is accepted** (`CHANGES_REQUESTED` on the old
  commit), and so is a comment. Stale dismissal on push dismisses approvals only.
- **An approval on the head is dismissed by the next push** (`DISMISSED`, seen within six
  seconds), as documented.
- **The Proxy reviewer can dismiss its own review with its token.** `aidlc-proxy-reviewer`, a
  plain organization member with `write` on the repository (through the team
  `functional-expert`), sent `PUT /repos/{owner}/{repo}/pulls/{n}/reviews/{id}/dismissals`
  with `message` and `event: DISMISS` on its approval of the head: **200**, the review
  `DISMISSED`, the pull request back to `BLOCKED`. The ruleset's `dismissal_restriction` is
  off. Dismissing a review that is already dismissed answers **422** `"Can not dismiss a
  dismissed pull request review"`.

**What was run.** On 2026-12-11, in the throwaway public repository
`aidlc-sandbox/probe-review-window` (deleted afterwards): `depreciation`'s `main` ruleset
reduced to its `pull_request` rule with one `required_reviewers` entry (`docs/epics/**`, team
`functional-expert`), no bypass actors, no required checks; CODEOWNERS
`/docs/epics/ @aidlc-sandbox/functional-expert`; one pull request by `fabio-vitali` changing
`docs/epics/e1.md` over three commits. The reviews were sent with the Proxy reviewer's
fine-grained token from the developer's `.env`, the merges with the developer's own token. No
browser step was needed.

**For [Closing the review window](05-closing-the-review-window.md):** the window of
[Jira approval path and trust](../../release-1/issues/33-jira-approval-path-and-trust.md) is
already closed by the ruleset, so the mechanism to decide is what keeps it closed (the
baseline's `dismiss_stale_reviews_on_push: true` is load-bearing for the Gate) and what `review`
does when GitHub answers 422 to its approval: today `call(..., [200])` throws, the run fails,
and the decision stays unrecorded in Jira's Approved status. The register of cuts' proposal,
a reconciliation that dismisses a review whose commit is not the head, has nothing left to
dismiss for approvals.

**Portability:** the result holds wherever the `main` ruleset keeps
`dismiss_stale_reviews_on_push: true` and the Proxy reviewer has `write`; a corporate ruleset
that turns stale dismissal off, or a dismissal restriction that leaves the Proxy reviewer out,
reopens the question. The first corporate Run repeats both calls on its own repository.
