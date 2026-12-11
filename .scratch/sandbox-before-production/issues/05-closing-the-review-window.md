# Closing the review window

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved
Blocked by: 04

## Question

How does the Product close the window between the last check and the Proxy reviewer's review,
given what [Early check 10 in the sandbox](04-early-check-10-in-the-sandbox.md) found? The
register of cuts proposes that the reconciliation dismiss a review whose commit is not the head
(Approvals from Jira; [Jira approval path and trust](../../release-1/issues/33-jira-approval-path-and-trust.md)).
Decide the mechanism, its proof in the sandbox and the pages it changes.

## Answer

**GitHub's stale dismissal closes the window; the Product adds no dismissal of its own.** The
register of cuts' proposal, a reconciliation that dismisses a review whose commit is not the
head, is dropped: under the ruleset GitHub refuses (422) an approval for a superseded commit,
and one recorded anyway would not count (405), as
[Early check 10 in the sandbox](04-early-check-10-in-the-sandbox.md) found. That the Proxy
reviewer can dismiss its own review (200) stays a recorded fact with no use.

- **What keeps it closed.** The baseline's `dismiss_stale_reviews_on_push: true` (see the
  [reference](../../../docs/how-it-works/reference.md)) is load-bearing for the Gate. It is
  applied only when start-run or provisioning creates a repository, and nothing reads it after,
  so an administrator could turn it off unseen. [The preflight](15-the-preflight.md) reads the
  live ruleset of every Run repository and reports the parameter missing or `false`; where its
  permissions cannot read rulesets it says "check by hand". `record` does not read the ruleset
  before each decision: the Proxy reviewer's token cannot read it, and the read would cost
  every decision.
- **`record` on a 422.** When its approval is refused, `record` reads the pull request's head
  again. If the head is no longer the commit it approved, the outcome is "superseded": the job
  summary says the proposal moved while the decision was being recorded and that the wake of
  that push asks the holder again; nothing is written in Jira (that wake refuses the decision by
  check 6, comments and moves the issue Back to review, so writing here would repeat the
  comment); the run ends green. If the head did not move, the error is thrown as today. The
  case is told by the head read again, never by the 422's message, which is undocumented. The
  rule (a refused write and a moved head make "superseded") is in the pure core and tested
  there (ADR-0017).
- **Request changes on a superseded commit.** GitHub accepts it. It fails closed: the merge
  stays blocked, the Request changes starts a Revision like any reviewer's on GitHub, and the
  `issue` job moves the issue Back to review because it shows a commit that is not the head.
  Accepted; no automatic dismissal.
- **Proof in the sandbox.** No new live probe: GitHub's side is ticket 04's, and the race of one
  or two seconds costs much to reproduce for little. The proof is the core's tests of the rule
  above and the preflight's ruleset check run on `depreciation`'s repositories. The first
  corporate Run repeats ticket 04's two calls.
- **Pages the implementation ticket changes.** `docs/how-it-works/jira.md` (the window: GitHub
  refuses an *approval*, the run ends green, a Request changes is accepted);
  `docs/how-it-works/gate.md`, "Approvals lapse" (the parameter carries the Gate's integrity and
  the preflight verifies it); the register of cuts (the row is taken up); the Roadmap (the
  Blocker "Closing the window…" closes with a link here; Early check 10 stays in Wave 0 as a
  corporate check, because a corporate ruleset or permission may differ, said once). Pages link
  the reference page, never repeat the value. No ADR: the choice is easy to reverse and ticket
  04 explains it.

**Takes up a Cut:** "Closing the window between the last check and the Proxy reviewer's review"
([Jira approval path and trust](../../release-1/issues/33-jira-approval-path-and-trust.md)).

**Portability:** holds wherever the `main` ruleset keeps `dismiss_stale_reviews_on_push: true`;
the preflight is what tells a corporate environment that it does. A runtime other than GitHub's
rulesets would need its own refusal of a stale approval.
