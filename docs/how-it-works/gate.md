# What happens at a Gate

A [Gate](../../GLOSSARY.md#language) is an ordinary pull request review
([ADR-0001](../adr/0001-pr-review-is-the-only-approval-gate.md)): an Agent proposes, the
owning [Roles](../../GLOSSARY.md#language) review with native gestures, and a person merges.
This page follows the loop from the reviewer's side. It starts with the proposal and the body
of the pull request; Revisions and decisions taken in Jira are added when they are built.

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

## Reading the pull request

Every product pull request has the same body, so that the owners know what they must decide
before they read the Artifacts. The Agent writes the middle, following its Skill's template;
the adapter writes the rest ([`pull-request-body.ts`](../../product/scripts/core/pull-request-body.ts)):

1. **The head line**: the Stage, its subject, the Agent and the owning Roles of the paths it
   changed. A Role with a holder who decides in Jira says so, and names the
   [Proxy reviewer](../../GLOSSARY.md#language) whose review records that decision.
2. **A warning**, only when the Agent reported a [Gap](../../GLOSSARY.md#workflow) or an
   [Open question](../../GLOSSARY.md#workflow): how many, and what to do about them.
3. **Open questions**: Gaps first, then each question with what the Agent assumed, the
   alternative, and a link to the marked line in the Files tab.
4. **What each owner checks**: one row per Role, leaving out what the required checks prove.
5. **What is proposed**: one row per Artifact, with what it says, what it covers and its Open
   questions, each linked at the proposal's commit.
6. Collapsed: **how your review reaches the Agent**, then the **Agent record**
   ([Guardrails and audit](guardrails-and-audit.md#the-agent-record)).
7. **The footer**: the Work item's branch, the proposal's commit and the product commit that
   proposed it.

To answer an Open question, comment on its marked line and submit **Request changes**.
**Approve** accepts every assumption left unanswered. A **Comment** review, or a comment outside
a review, starts nothing.

## Portability

GitHub Enterprise Cloud renders bodies, callouts and collapsed sections the same way, and its
reviews and rulesets are the same gestures. On the `gh-aw` adapter the Agent writes the body
through `safe-outputs`, and its Agent record holds only what is known before the run, plus a link
to the run.
