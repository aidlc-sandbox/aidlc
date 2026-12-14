# What happens at a Gate

A [Gate](../../GLOSSARY.md#workflow) is an ordinary pull request review
([ADR-0001](../adr/0001-pr-review-is-the-only-approval-gate.md)): an Agent proposes, the
owning [Roles](../../GLOSSARY.md#workflow) review with native gestures, and a person merges.
This page follows the loop from the reviewer's side: the proposal and the body of the pull
request, then what a review starts. A decision taken in Jira reaches the pull request as a
review by a Proxy reviewer ([Jira](jira.md#how-a-decision-is-recorded)). What each Role does at
its Gate at Northwind Lending is in the Adoption guide's [Roles](../adoption/roles.md).

## The Gate loop

```mermaid
sequenceDiagram
  actor Operator
  participant Home as Home repository
  participant Agent as Agent
  participant Run as Run repository
  actor Owners as Owning Roles
  Operator->>Home: dispatch (start-run for Planning)
  Home->>Agent: agent job: claude -p in a working tree
  Agent-->>Home: Artifacts in the working tree, the body file
  Home->>Home: publish job: patch, path check, then the App token
  Home->>Run: push the Work item's branch, open the pull request as the App
  Run->>Run: required checks run
  Run-->>Owners: review requested from the code owners
  alt Request changes
    Owners->>Run: review with one line of text and line comments
    Note over Run,Agent: a Revision answers it, and approvals lapse
  else Approve
    Owners->>Run: Approve: every unanswered assumption is accepted
  end
  Owners->>Run: merge by hand once every owner approved and the checks are green
```

The owners come from the Approval matrix ([Who approves what](ownership.md)): CODEOWNERS asks
them for a review, and where the matrix says so the ruleset requires each of them. Nothing is
merged by the Product. A pull request that is merged ends its Work item.

The Retrospective of a Run passes the same Gate: its owner is the
[Product steward](ownership.md#the-product-steward), who reviews it with the same gestures as
any other Role ([The end of a Run](run-and-next-work.md#the-end-of-a-run-and-the-retrospective)).

## Reading the pull request

Every product pull request has the same body, so that the owners know what they must decide
before they read the Artifacts. The Agent writes the middle, following its Skill's template;
the adapter writes the rest ([`pull-request-body.ts`](../../product/scripts/core/pull-request-body.ts)):

1. **The head line**: the Stage, its subject, the Agent and the owning Roles of the paths it
   changed. A Role with a holder who decides in Jira says so, and names the
   [Proxy reviewer](../../GLOSSARY.md#workflow) whose review records that decision.
2. **A warning**, only when the Agent reported a [Gap](../../GLOSSARY.md#workflow) or an
   [Open question](../../GLOSSARY.md#workflow): how many, and what to do about them. A second
   callout names each Gap whose heading names no Artifact the workflow can amend, since it
   starts no [Amendment](amendments.md).
3. **Open questions**: Gaps first, then each question with what the Agent assumed, the
   alternative, and a link to the marked line in the Files tab.
4. **What each owner checks**: one row per Role, leaving out what the required checks prove.
5. **What is proposed**: one row per Artifact, with what it says, what it covers and its Open
   questions, each linked at the proposal's commit. An Amendment adds the Gaps it answers, then
   its reach: the pull requests that asked, and the approved Artifacts and open pull requests
   that cite the amended one ([Gaps and Amendments](amendments.md#the-amendments-run)).
6. Collapsed: **how your review reaches the Agent**, then the **Agent record**
   ([Guardrails and audit](guardrails-and-audit.md#the-agent-record)).
7. **The footer**: the Work item's branch, the proposal's commit and the product commit that
   proposed it.

To answer an Open question, comment on its marked line and submit **Request changes**.
**Approve** accepts every assumption left unanswered. A **Comment** review, or a comment outside
a review, starts nothing.

## A code pull request opens as a draft

A code pull request in a Target repository opens as a draft, and the Target's checks decide what
the Tech Lead sees ([The code quality bar](agents-and-runtimes.md#the-code-quality-bar)). When
every required check passes, the draft is marked ready and GitHub asks its code owners. When one
fails, it stays a draft: the agent App comments with each failed check, the rules and Standards it
touches and its output, and each check skipped because one it needs failed, and asks the owning
team for its review, so a red draft never waits unseen. A "Request changes" review on it starts a
Revision like any other.

## What a review starts

| Gesture | What happens |
| --- | --- |
| **Request changes** with at least one line of text, plus any line comments | One [Revision](../../GLOSSARY.md#workflow): the Agent runs again on the pull request's branch and answers |
| **Comment** review, or a comment outside a review | Nothing. The next Revision reads it |
| **Approve** | Nothing. Every Open question you did not answer is accepted as assumed, with no other gesture |
| Merge | Only by hand, once every owner approved and the required checks are green |

GitHub itself refuses "Request changes" with no text. The decision is read by
[`revision.ts`](../../product/scripts/core/revision.ts) from the pull request alone: nothing is
stored anywhere else.

### A Revision

```mermaid
sequenceDiagram
  actor Owner as Owning Role
  participant PR as Pull request
  participant Stub as Run repository stub
  participant Home as Home repository (aidlc, agent)
  participant Agent as Agent
  Owner->>PR: Request changes, with line comments
  PR->>Stub: pull_request_review submitted
  Stub->>Home: reusable workflow aidlc at main
  Home->>Home: guard: a Request changes review on a Work item branch?
  Note over Home: revise: one queue per pull request
  Home->>PR: read job: reviews, line comments and comments newer than the Agent's last commit
  alt nothing newer asks for changes
    Home-->>Home: end, no Agent
  else the Work item had revision_limit Revisions
    Home->>PR: answer each new Request changes with "Work item stopped", no Agent
  else
    Home->>Agent: agent job: claude -p on the branch, with review.md and the current body
    Agent-->>Home: changed Artifacts, the body file, the reply file
    Home->>Home: publish job: patch, path check, then the App token
    Home->>PR: push the Revision's commit: earlier approvals are dismissed
    Home->>PR: reply comment, and the body rewritten to the current state
  end
  PR-->>Owner: notification of the reply
```

1. **What starts it.** A "Request changes" review on a pull request whose branch is a
   [Work item](../../GLOSSARY.md#workflow) branch. The stub passes the review to the reusable
   workflow `aidlc` of the home repository, whose `revise` job calls the
   [Claude Code adapter](agents-and-runtimes.md#a-revision) with the pull request's number. It
   admits the operator, and a [Proxy reviewer](../../GLOSSARY.md#workflow) for a review only,
   since that is how a decision taken in Jira arrives.
2. **Reviews close together are answered together.** Revisions of one pull request take turns:
   one runs and at most one waits, and a newer one that arrives replaces the one waiting,
   which GitHub shows as cancelled. Nothing is lost, because a Revision reads everything newer
   than the Agent's last commit, up to the moment it starts reading, and its commit is dated
   at that moment. Reviews submitted before a Revision starts reading are answered by it; those
   that arrive while it runs are answered by the next one; and a Revision that finds no newer
   "Request changes" ends without running the Agent. Two owners who request changes a few
   seconds apart therefore get one Revision that answers both.
3. **What the Agent reads.** Every review, line comment and comment newer than its last commit,
   each under the name of its author and the Roles they review as: the owning Roles whose team
   they are in, the Role a Proxy reviewer stands for, or the operator. Text by anyone who owns
   no part of the pull request is left out and only counted, because anyone can comment on a
   public repository. The Agent also gets the body as it stands, with its links turned back
   into references to files and lines, so that they point at the new commit once published.
   On a code pull request that is still a red draft, it also gets the agent App's comment that
   names the failed checks of its last commit, with their output: a Tech Lead can ask for the
   fix with a "Request changes" review and nothing else.
4. **What the Agent does.** It changes only what the reviews ask, turns each answered Open
   question into a decision, runs its Skill's self-check again, and updates the body to what
   is proposed now. The rules are in the [Product instruction file](../../product/AGENTS.md).
   The [path check](guardrails-and-audit.md#after-the-agent-the-path-check) applies as for a
   proposal. A Revision that changes no file, because every request is answered in words,
   still commits and replies.
5. **The reply.** One comment of the agent App:
   - "Revision n of `revision_limit`", for whose review and as which Role;
   - one **You asked / Done / Where** table per review, written by the Agent; a review without
     its table says so. A Revision after a merged [Amendment](amendments.md) that the pull
     request asked for has one table per Amendment too, and may have no review at all;
   - **Not changed** and **Open questions left**;
   - a note that the commit dismissed earlier approvals, which owners decide again, and that a
     request for changes stays until its reviewer approves;
   - the Revision's [Agent record](guardrails-and-audit.md#the-agent-record), collapsed, then
     the commit and the product SHA it ran on.
6. **The body is rewritten to the current state.** An answered question keeps its heading and
   its link and reads "**Decided** by @reviewer (Role): …"; once every question is decided the
   warning becomes a `NOTE`. A Gap a merged Amendment answered reads "**Answered** by …" and is
   no longer counted. The head line's owners are those of every file of the pull
   request, and the Agent record and footer are the Revision's. History stays in the replies.
7. **Approvals lapse.** The baseline's ruleset dismisses stale approvals on a push
   ([reference](reference.md#baseline-per-kind-of-repository)), so nobody's approval covers a
   commit they have not seen. A "Request changes" review is not dismissed:
   it stays until its reviewer approves. The parameter, `dismiss_stale_reviews_on_push`,
   carries the Gate's integrity: it also makes GitHub refuse an approval given for a commit
   that is no longer the head, which closes the window before a decision from Jira is recorded
   ([Jira](jira.md#how-a-decision-is-recorded)). Nothing reads it after a repository is
   created but the [Preflight](preflight.md)'s `gate.ruleset-stale-dismissal`, which reads it on
   every Run repository's live ruleset.

### When the Revisions run out

A Work item has at most [`revision_limit`](reference.md#other-settings) Revisions, counted from
the agent App's reply comments on the pull request. At the limit the Work item is stopped: no
Agent runs, and each new "Request changes" review is answered once with the App's "Work item
stopped" comment, which names the limit as its cause and gives the ways on: a push by hand to
the branch followed by an approval; closing the pull request, deleting its branch and
dispatching the repository's `aidlc` workflow to start the Work item again from nothing, or for
an Amendment only the close, which refuses it; and, on any Work item but the Retrospective
itself, the home repository's `retrospective` dispatch, which leaves the Run stopped and looks back on it. A Revision whose job fails gets the same comment with its own cause
([Stopped Work items](run-and-next-work.md#stopped-work-items-and-the-ways-on)).

## Portability

GitHub Enterprise Cloud renders bodies, callouts and collapsed sections the same way, and its
reviews, stale-review dismissal and rulesets are the same gestures, so a Revision starts and
answers the same way. In a private repository only collaborators can comment, which makes the
leaving out of non-owners' text a second line of defence rather than the first. On the
`gh-aw` adapter the Agent writes the body and the reply through `safe-outputs`, and its Agent
record, written before the run, is replaced by the measured one once they have published
([Agents and Runtimes](agents-and-runtimes.md#the-agent-record-on-gh-aw)).
