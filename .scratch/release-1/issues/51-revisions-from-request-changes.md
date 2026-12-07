# 51: Revisions from "Request changes"

**What to build:** the Gate loop's second half. A "Request changes" review with one line of text, plus line comments, starts exactly one Revision through the `revise` job. Reviews arriving close together are folded into one Revision (concurrency per pull request, `cancel-in-progress: false`). The Revision reads every review, line comment and comment newer than the Agent's last commit; it ends without running the Agent when nothing is newer. It pushes the new commit, which dismisses approvals; posts a reply ("Revision n of `revision_limit`", for whose review and as which Role, one "You asked / Done / Where" table per review, "Not changed", "Open questions left", the dismissal note, the collapsed Agent record, commit and product SHA); and rewrites the body to the current state with answered questions marked "Decided by". Comments and "Comment" reviews start nothing. At `revision_limit` the job runs no Agent and answers each new "Request changes" with the comment. `revise` admits the operator, and the Proxy reviewer for `pull_request_review` only. See the spec, user stories 26–32, 34, 102; sections "Orchestration" (Revisions), "Pull request body and comments"; ADR-0001.

**Blocked by:** 50

**Status:** resolved

- [x] On the Plan pull request, one "Request changes" starts one Revision that answers it; a plain comment starts nothing but is read by the next Revision
- [x] Two reviews in quick succession produce one Revision answering both
- [x] Approve accepts every unanswered assumption with no extra gesture; the merge stays a manual gesture
- [ ] The pushed Revision dismisses existing approvals
- [x] Revision count read from state (App reply comments); at the limit no Agent runs
- [x] The "`head.ref` in review events" unverified item is settled and recorded here
- [x] Product documentation: the "gate" page "What happens at a Gate" from the reviewer's side, and the Revision sequence (diagram 3)

## Comments

**2026-12-07, resolved (PR #22, fix in PR #23).** Verified live on `main` at `f96f9d5` on the
Plan pull request `aidlc-sandbox/depreciation#1`, with every gesture made as `fabio-vitali`.

- **A comment and an Approve start nothing.**
  - The comment started `aidlc` run 47864420566, where `revise` was skipped.
  - The Approve (review 6224990030) started run 47864445281, whose guard wrote "No Revision".
  - The merge stays a manual gesture: nothing merges the pull request, which stays open for the
    Planning Gate of the slice.
- **Two "Request changes" six seconds apart produce one Revision.**
  - The reviews were 6225014002 (16:18:00, with a line comment answering Q1) and 6225015546
    (16:18:06, with a line comment answering Q2). Each started a run: 47864716995 and
    47864731688.
  - The later run took the queue first. Its `read` started at 16:18:44Z and read R1, R2 and
    the earlier plain comment: Revision 1 of 5.
  - The planning Agent ran on `claude-opus-5-5` at `high` for 55 s, 21 turns and no denial,
    using 309,829 tokens in (280,028 from cache); the five-hour window was at 18%. It changed
    only `docs/epics/DEP-E01-periods-parameters-and-mapping.md`.
  - `publish` pushed `49f1af0`, authored and committed by `aidlc-sandbox-agent[bot]` and dated
    16:18:44Z, the moment of reading.
  - The other run then read, found "no review by an owner requests changes after the Agent's
    last commit `49f1af0`", and skipped `agent` and `publish`.
- **The reply** (issue comment 7488473346):
  - It has one "You asked / Done / Where" table per review, and the plain comment is a row
    under R2. Then come "Not changed", "Open questions left" (the Gap and Q3–Q8), the note on
    dismissed approvals, the collapsed "Agent record of this Revision", the commit and the
    product SHA.
  - The record's inputs name the trigger, R1 and R2 with their line comments and the comment,
    each with its GitHub login, and the branch at `8c01679`.
  - Its heading named the same reviewer twice ("for the reviews of @fabio-vitali as Product
    Manager and @fabio-vitali as Product Manager"). PR #23 names a reviewer once.
- **The body was rewritten.**
  - Q1 and Q2 read "**Decided** by @fabio-vitali (Product Manager): …" and keep their links.
  - The callout now counts 1 Gap and 6 Open questions.
  - The links resolve to the Files tab at the new commit, and the footer names `49f1af0`.
- **Roles from team membership.** `fabio-vitali` reviewed as Product Manager only. That is
  right: the `functional-expert` team holds only `aidlc-proxy-reviewer`. The token's
  organization permission Members read works with a token scoped to one repository.
- **"`head.ref` in review events" is settled: it is there.** The `pull_request_review`
  payload carries `pull_request.head.ref`, and also `head.repo.full_name`, which the guard
  uses to refuse a fork's branch named like a Work item. The run's `GITHUB_REF` is the merge
  ref, which the `agent` environment admits.
- **Not observed live:**
  - **Dismissal of approvals.** The ruleset has `dismiss_stale_reviews_on_push: true`, and
    ticket 35 saw the App's push dismiss an approval. Here the only approval was
    `fabio-vitali`'s own, and their later "Request changes" had already replaced it. With one
    reviewer account the case cannot arise. It is seen the first time the Proxy reviewer
    approves and a Revision follows (ticket 69). The box stays open for that.
  - **The limit.** Reaching `revision_limit` takes five Revisions. "No Agent at the limit" and
    "each new request answered once" are covered by `revision.test.ts`; the count from the
    App's reply comments was read live (Revision 1 from none).

**Decisions taken here:**

- **A Revision's App token is minted before its Agent, in a `read` job on its own runner** that
  runs no Agent. ADR-0007 and ADR-0012 are amended.
- **What a Revision answers** runs from the Agent's last commit up to the moment `read` starts.
  The Revision's commit is dated at that moment, by GitHub's `Date` header, so the next
  Revision starts where it stopped.
- **The queue is GitHub's concurrency group per pull request.** It keeps one running and one
  waiting, and a newer one replaces the waiting one, shown as cancelled. Nothing is lost,
  because each Revision reads everything newer. When ticket 64 builds `notify`, it must not
  treat that cancellation as a stopped Work item.
- **Only owners' text reaches the Agent:** the operator, the Proxy reviewers and members of the
  owning Roles' teams. The rest is counted and left out.
- **Pull requests from forks are not Work items,** whatever their branch is called.
- **A Revision that changes no file still commits and replies,** so its reviews count as
  answered.

**Left to other tickets:**

- the reply's line about the Review issue in Jira (ticket 68 and after);
- `checks.md` for a red draft (ticket 62);
- a "Work item stopped" comment newer than the last review (ticket 64).
