# Reviewer experience on GitHub

Map: [Release 1 map](../map.md)
Type: prototype
Status: resolved

## Question

What does the holder of each Role see when a pull request of the product arrives on GitHub,
and how do they ask for changes so that the Agent understands?

It drives the **First-pass approval** rate. Build a sample pull request for each kind (a
Planning pull request with two owners, a Design pull request with rendered screens, a Code
pull request that starts as a red draft) in a scratch repository, and let the developer react
to it as each Role. Decide:

- **The pull request body.** Its sections and their order: the summary, what each owning Role
  should check, the "Open questions", the Agent record.
- **Asking for changes.** What the body tells a reviewer about review comments, line comments
  and answers to Open questions, so that a "Request changes" review is enough for a Revision.
- **The Revision's reply comment.** What it says about who asked for what, what changed and
  what did not.
- **The "Work item stopped" comment** and a red draft: what a reviewer is told to do.
- **A Jira decision seen from GitHub.** How the Proxy reviewer's review reads to the other
  owners.
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

## Comments

**2026-12-06, graduated from the map's "Not yet specified".** Known so far:

- The reviewer uses only ordinary GitHub reviews (ADR-0007).
- Every Agent lists its marked assumptions under "Open questions" in the pull request body,
  and the reviewer answers them with review comments ("Methodology source for stage skills").
- For UI/UX, "Design proposal form" puts rendered screens inline in `design.md`. Change
  requests are line comments on a state's row or image.
- Every pull request body and Revision reply carries the Agent record (ADR-0012). On the
  `gh-aw` adapter it is shorter and links the run (ADR-0013).
- A stopped Work item gets a "Work item stopped" comment of the App with its cause and the
  ways on ("When an agent cannot converge").
- A red draft is revised by a "Request changes" review on the draft, and each Revision's
  reply comment carries the product SHA it ran on ("Stage orchestration").
- The reviewers in Jira are settled by "Review issue in Jira". This ticket is the GitHub half.

**2026-12-06, from "Jira approval path and trust".**

- The Proxy reviewer's review body is the record of a Jira decision: who decided, as which
  Role, on which issue, when and for which commit. It also carries every comment the holder
  wrote since the issue last waited for review, as plain text, for an approval too. Images
  are left out, with a line that says how many.
- The Review issue repeats each GitHub review as a comment, so what a reviewer writes on
  GitHub is read in Jira by someone who cannot open the pull request.

**2026-12-06, from the consistency review.**

- **What a Revision reads.** "The Agent reads the review's text, every line comment of that
  review" is widened. Reviews that arrive close together merge into one Revision ("Stage
  orchestration"), and a Gate can have two owners. So a Revision reads every review, line
  comment and comment newer than the Agent's last commit. Its reply comment has one "You
  asked / Done / Where" table per review, each headed with whose review it is and as which
  Role. It is one Revision for `revision_limit`.
- **Head line.** "A Role that decides in Jira" reads: a Role with a holder who decides in
  Jira, as the environment file lists them. Deciding in Jira belongs to a person, not to a
  Role (ADR-0014), so the same Role can also have holders who review on GitHub.

## Answer

A product pull request opens with what its owners must decide, and an ordinary "Request
changes" review with at least one line of text is enough for a Revision. Decided with the
developer on 2026-12-06, after reacting to sample pull requests that the agent App opened in the
throwaway public repository `aidlc-sandbox/proto-r-delivery`. No Agent ran; every text was
written by hand. No ADR: these are templates of the product's skills and adapter, easy to change.

The prototype is archived, never merged, on the branch `prototype/reviewer-experience-on-github`:

    git show prototype/reviewer-experience-on-github:prototype/reviewer-experience-on-github/repo/.github/workflows/proto-r.yml
    git show prototype/reviewer-experience-on-github:prototype/reviewer-experience-on-github/repo/proto-r/prs/1.md
    git show prototype/reviewer-experience-on-github:prototype/reviewer-experience-on-github/repo/proto-r/revisions/planning-1/reply.md

Pull request #1 shows the chosen body after one Revision. #2 and #3 are the variants not chosen,
#4 is a Design pull request, and #6 is a red draft with a "Work item stopped" comment.

**Verified on GitHub**

- "Request changes" with no text is refused: "You need to leave a comment indicating the
  requested changes" (422 on the API, the same rule in the web interface).
- A review can request changes on a draft pull request.
- GitHub requests no code owner while a pull request is a draft. The App is its author, so a
  red draft reaches nobody.
- The App's `@user` mention in a comment notifies the user (reason `mention`). Its `@team`
  mention in a body renders as a link but notifies nobody. The App cannot request a team's
  review either: `requested_reviewers` answers 404, because without the organization permission
  Members read the App cannot see the team. A draft accepts a team review request from the
  developer.
- A Revision's push dismisses approvals but not a "Request changes" review: the pull request
  stays `CHANGES_REQUESTED` until that reviewer approves.

**The pull request body**

One template for every Stage, written by the Agent with its skill and checked by its
self-check, in this order:

1. **Head line:** Stage, subject, Agent, owning Roles. A Role that decides in Jira is named
   with its Review issue and with `aidlc-proxy-reviewer`, as whom it appears.
2. **Status callout**, only when there is something to do first: the Open questions
   (`WARNING`), or a red draft (`CAUTION`).
3. **Open questions**, one heading each: the question, **Assumed** (what and why),
   **Alternative**, and a link to the marked line in the Files tab. The callout says that a
   line comment plus "Request changes" applies an answer and "Approve" accepts the assumption.
4. **What each owner checks:** one row per owning Role. It holds what the Role checks and
   leaves out what CI already checks.
5. **What is proposed:** one table row per Artifact, with what it says, what it covers and its
   Open questions. For Design, the first rendered state appears inline under it. For Code, one
   row per Task.
6. Collapsed: **How your review reaches the Agent**, then the **Agent record**.
7. Footer: Work item branch, the proposal's commit, product SHA.

The instructions stay in the body, collapsed, and not in a shared guide, which nobody opens.
Variant A (all open) was too long to read across a Run's dozens of pull requests. Variant B (a
table and a linked guide) left out each Role's checks.

**Asking for changes**

- **Request changes** with at least one line of text starts one Revision. The Agent reads the
  review's text, every line comment of that review, and on a draft the output of the failed
  checks.
- An Open question is answered by a line comment on its line. **Approve** accepts every
  assumption not answered; it keeps the Work item's first-pass approval.
- A **Comment** review, or a comment outside a review, starts nothing; the next Revision reads
  it.
- One point per comment, on the line it is about, saying what is wanted.

**The Revision's reply comment**

- A heading: "Revision n of `revision_limit`", for whose review and as which Role.
- A table **You asked / Done / Where**, one row per point of the review.
- **Not changed** and **Open questions left**.
- A line that approvals were dismissed and that the reviewer's request for changes stays until
  they approve, and that the Review issue shows the new commit.
- The Revision's Agent record, collapsed, then commit and product SHA.
- The Revision also rewrites the body to the current state. An answered question becomes
  "**Decided** by @reviewer (Role): …", and the callout becomes a `NOTE`. History stays in the
  replies.

**A red draft and the "Work item stopped" comment**

- The red draft's callout names the failed check and the rules its failures touch. It says
  that "Request changes" with one line of text has the Agent fix it, that closing gives up, that
  nothing happens until a person does one of the two, and that the target's queue waits
  meanwhile.
- When the adapter leaves a draft red, the App **requests the owning team's review**. The agent
  App therefore gets the organization permission **Members read**. A team mention is not
  enough. Unverified with the App's own token: "Product configuration" adds it to the App's
  permissions, and the first red draft of the slice proves it.
- "Work item stopped" as in #6: what did not finish, for whose review, the cause, the run and
  product SHA, then the three ways on as a numbered list (re-run; push by hand and approve,
  losing first-pass approval; close, delete the branch and dispatch). It closes with a note
  that a review starts nothing more until one of these is done.

**A Jira decision seen from GitHub**

The Proxy reviewer's review body opens with one bold line: the decision, who, as which Role,
the Review issue, the time and the commit. The holder's comments follow as a quote, then a
small line that the Proxy reviewer decides nothing itself and how many images were left out.
The text is in `proto-r/comments/proxy-review.md`. It was not posted, because the Proxy
reviewer's token was not in the session; a review body renders as a comment does.

**Cut for speed** (two lines in the register of cuts)

- A check that a body follows the template: the skill's self-check is the only guard.
- A shared review guide linked from every body.

**Unverified**

- The App requesting a team's review once it has Members read.
- How the Proxy reviewer's review reads in the timeline next to the others.
- Inline images in a body served from `raw.githubusercontent.com` of a private corporate
  repository: in the sandbox the repository is public.

**Portability:** GitHub Enterprise Cloud renders bodies, callouts and reviews in the same way.
A private repository will not serve the inline image from `raw.githubusercontent.com` to the
camo proxy: link it through the blob URL with `?raw=true`, or attach it, and verify this in the
corporate environment. On the `gh-aw` adapter the Agent writes the body and the reply through
`safe-outputs` (`create-pull-request`, `add-comment`), and its Agent record is the short one
linking the run (ADR-0013). Requesting the team on a red draft needs a `safe-outputs` reviewer
request or a job after it as the App; that is unverified. Members read is an organization
permission that the corporate App's owner must grant.
