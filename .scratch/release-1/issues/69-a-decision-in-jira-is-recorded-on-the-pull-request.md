# 69: A decision in Jira is recorded on the pull request

**What to build:** a transition of a Review issue becomes a native review on the pull request by the Proxy reviewer (ADR-0014). The Automation rule's dispatch wakes `review`; the `record` job, alone in the `gate` environment, re-reads Jira and GitHub and runs the eight checks in order (type `Review` in the project; summary, description, labels and named PDFs last written by the product's account; the label names an open pull request of the agent App on an `aidlc/**` branch in a Run repository; the author of the last move is listed for a Role owning changed paths, by account id in the environment file and Jira group; the issue still in that status; the commit shown is the head; no review carries that changelog entry's id; a rejection has text). When all pass it submits the review with `commit_id` set to the commit shown and posts a confirmation comment; when check 7 fails it does nothing; otherwise it comments the reason and moves the issue Back to review. The review body: a bold line with decision, who, as which Role, the Review issue, the time and the commit, then the holder's comments since the issue last entered Waiting for review as a quote, a note on images left out and the changelog entry's id; never an email address. See the spec, user stories 45–48, 52–57, 59; sections "Jira: Review issues and the `review` workflow" (eight checks, actor guards); ADR-0014, ADR-0015.

**Blocked by:** 51, 68

**Status:** resolved

- [x] Each of the eight checks and the comment gathering are tested at the core
- [x] Approving the epics' Review issue in Jira records an approval on the Plan pull request, and the merge waits for it because `functional-expert` holds only the Proxy reviewer
- [x] "Request changes" from Jira, with its comment, starts one Revision; the Revision reaches the issue as in ticket 68
- [x] A decision on a superseded commit records nothing and sends the issue back with the reason
- [x] Actor guards: `review` admits the agent App for repository dispatches and the Proxy reviewer or operator for workflow dispatches; no other home workflow admits the Proxy reviewer; the Proxy reviewer's token is used by `record` only
- [x] The operator can join `functional-expert` and approve on GitHub when the Jira path is broken
- [x] The "machine account as `actor` of the rule's dispatch", "changelog naming the author of label and attachment changes" and "approval with an outdated `commit_id`" unverified items are settled and recorded here
- [x] Product documentation: the "jira" page and the Jira path sequence (diagram 5)

## Comments

Resolved by pull request #47 (merged 2026-12-09). The `gate` environment of the home repository
was created (deployment branch `main` only) with `PROXY_REVIEWER_TOKEN`, `JIRA_API_TOKEN` and
`JIRA_EMAIL`. The Proxy reviewer's token was checked before use with requests that change
nothing: Pull requests write in every repository of the organization (a review on a missing pull
request answers 404), no Contents write and no Actions write (403); it expires 2027-12-07.

**Departures from the spec**, recorded in `docs/how-it-works/jira.md`:
- Check 7 is read first, so a decision already recorded is never refused later by a push or a
  merge; check 1 writes nothing, since another issue type has no Back to review.
- Check 4 reads the holders from the environment file only. The scripts' token cannot read Jira
  groups (`/group/member` and `/user/groups` answer 401 "scope does not match"), as ADR-0015
  says; the group stays Jira's own guard on Approve and Request changes.
- The commit shown and the PDFs named come from the product's parts of the description, never
  from the entity property, which any Jira user can change without a changelog entry.
- The `aidlc` dispatch job now admits the Proxy reviewers for `pull_request_review` only, and a
  workflow invariant keeps the `gate` environment and `secrets.PROXY_REVIEWER*` to the guarded
  `record` job of `review`.

**Verified live on `aidlc-sandbox/depreciation`, product at `main` after #47:**
- **Check 2.** On the probe `depreciation#13` (by the operator, `aidlc/stories/DEP-E02`), the
  Functional Expert added a label to AIDLC-15, then approved. `record` refused: it moved the
  issue Back to review, then commented "The labels of this issue were last changed by someone
  other than the product…", and `issue` removed the label.
- **Check 3.** A second approval of AIDLC-15 was refused: "Pull request 13 is not a proposal of
  an Agent".
- **An App pull request.** A dispatch of the stub (run 48333832385) read the probe's
  `### Gap upstream · Epic DEP-E02` and ran the `planning` Agent's Amendment, which opened
  `depreciation#14` and AIDLC-16.
- **Check 6, a superseded commit.** With `review` disabled, a commit by hand moved #14 from
  `26eb2b9` to `5d15e81`, and `review` was enabled again. The Functional Expert approved
  AIDLC-16, still showing `26eb2b9`. The decision was refused: "You decided on commit 26eb2b9,
  but the proposal is now at commit 5d15e81." Then `issue` brought the new PDF and description.
- **Request changes, then a Revision.** The Functional Expert's Request changes with a comment
  became the review "Changes requested in Jira" by `aidlc-proxy-reviewer` at `5d15e81`, with the
  comment quoted and the changelog entry's marker. AIDLC-16 got the confirmation. The review
  started one Revision (run 48338129480, actor `aidlc-proxy-reviewer`), which pushed `4348d94`.
  AIDLC-16 then got the new PDF, the Agent's reply as a comment, and Back to review: the first
  live Revision reply on a Review issue.
- **The merge waits for the Jira path.** The operator approved #14 as Product Manager: still
  BLOCKED, since the Proxy reviewer's Request changes stays after a push. The Functional
  Expert's approval became "Approved in Jira" at `4348d94`, `reviewDecision` APPROVED, and a
  confirmation on AIDLC-16. Not merged: an Amendment's merge would change `main`.
- **The way out.** With the Proxy reviewer's approval dismissed, adding the operator to
  `functional-expert` made #14 APPROVED CLEAN; removing them made it BLOCKED again. The team
  holds only `aidlc-proxy-reviewer` again.
- **Cleaned up.** #13 and #14 are closed without a merge and their branches deleted; AIDLC-15
  and AIDLC-16 went to Closed; the evaluation the close woke started nothing.
  `depreciation-service#2` and `depreciation-app#2` were not touched.
- **Not live:** a Plan pull request (the Plan is merged), so the Amendment of an epic, owned by
  the same two Roles, stood in for it. Checks 4, 5 and 8, the comments edited by someone else
  and the cap on the quote are tested at the core only.

**Unverified items settled:**
- **The machine account as `actor` of the rule's dispatch.** Run 48331908648 has
  `aidlc-proxy-reviewer` as `actor` and `triggering_actor`.
- **The changelog naming the author of label and attachment changes.** It does: entry 10059 of
  AIDLC-15 names Functional Expert (sandbox) for the label, and the attachments name the
  product's account.
- **An approval with an outdated `commit_id`.** GitHub refuses it with 422, "This pull request
  has been updated since you started reviewing" (tried by the operator on #14 at `26eb2b9`
  with the head at `5d15e81`). The window ADR-0015 accepted is closed by GitHub itself: `record`
  fails, and the wake of the push refuses the decision by check 6.

**Fable review of PR #47 (what Opus had missed).** I ran it on Fable 5.2 before the merge. It
found three serious defects and four lesser ones; all are fixed in the second commit of #47.
1. **Stale Jira reads.** Jira's search can lag behind a write. `record` read the status and the
   fields from the search, and `issue`, right after `record`'s Back to review, could still see
   Approved, try a second transition, fail half-way and repeat comments on the next wake. Both
   now search only for the key and read the issue itself.
2. **A holder's comment edited by someone else** reached the Agent as the holder's word. It is
   now left out and counted, and a Request changes left with no text is refused.
3. **Check 2 bypassed by the repair.** Someone changes the description or a PDF, the holder
   reads it, any wake makes `issue` write it again, then the holder approves: the last writer
   was the product again. Check 2 now also refuses any change by another account since the
   issue last entered Waiting for review.
4. **Agent text could change the check.** The commit shown and the PDF names were matched
   anywhere in the description, including the Agent's text before the product's sentence. They
   are now read only from the "Which version." paragraph and the table of Artifacts.
5. **An `@` in a holder's comment or name** became a real GitHub mention by the Proxy reviewer.
6. **Owners from an older commit.** `record` used the owners `read` computed but read a fresh
   head. A moved head now leaves the decision to the wake of that push.
7. **Lesser.** A refusal now moves the issue before it comments, so a failed move repeats no
   email, and it says that earlier comments do not travel with the next decision.
   `docs/how-it-works/jira.md` now says that a confirmation is not retried.

I had seen none of these. Three of them could let a decision be recorded on something the
holder did not see, so the trust checks of the Jira mirror (70) and the `gh-aw` adapter (72)
deserve the same Fable review.
