# Jira approval path and trust

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 31, 32

## Question

How does a transition in Jira become a Gate result on the pull request, and what is trusted
along the way?

"Gate with Jira approvals" says what stands for the approval, "Review issue in Jira" what the
reviewer does, and "Jira approval walking skeleton" what really happens in the sandbox. This
ticket settles the path between the two systems as the product will build it. Decide:

- **Transport.** The rule or rules in Jira, and how they are set up in a new environment: by
  hand from a checklist, or from a file.
- **The GitHub credential held in Jira.** Its kind, its permissions, which repository it can
  reach, when it expires and how it is rotated.
- **Where the event lands.** Which workflow receives it and in which environment. The Jira
  token lives only in the home repository's `jira` environment today.
- **What the receiving job verifies before it records anything.** It trusts no payload, as
  provisioning and the Jira mirror do, and reads the issue and its changelog again. Decide how
  it checks:
  - that the person who made the transition holds the Role, and where the mapping from a
    Jira account to a Role lives (an environment file, a Jira group);
  - that the issue belongs to an open pull request of a Run;
  - that the approval is for the pull request's current head commit.
- **Order and repetition.** A dispatch delivered twice, two transitions close together, a
  transition made while the Agent is revising.
- **The rejection's comment as input to an Agent.** It is text written outside GitHub that
  reaches a prompt. Today the workflow collects only the comments of collaborators, behind a
  login guard (ADR-0007).
- **What the actor guard does with these runs,** whose actor is the owner of the credential
  held in Jira and not the reviewer.
- **Failure.** The web request fails, GitHub is unreachable, or the month's Automation
  allowance is used up. With no polling, which event or manual gesture recovers, and how the
  reviewer in Jira learns that their transition had no effect.
- **Writes to Jira before approval.** Whether creating and updating review issues for open
  pull requests stays in the `jira` environment of the home repository, and which dispatches
  start it.
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

The **Portability** line covers the company's Jira: a service account, the Automation
allowance of its plan, any limit on outgoing web requests, and how a Jira account is matched
to a Role when people sign in through the company's identity provider.

## Comments

**2026-12-05, from the scope redraw.**

- Every repository's `agent` environment admits `main` and `refs/pull/*/merge`; the `jira`
  and `provisioning` environments of the home repository admit only `main` and run no agent.
- A run started by `repository_dispatch` has the credential's owner as actor, so GitHub
  emails nobody about its failure ("Jira mirror").
- Concurrency groups do not span repositories, and the workflow keeps no state (ADR-0011):
  whatever must be remembered about an approval has to be readable from GitHub or from Jira.
- "Guardrails and audit" owns the limits on agents and the record of their work. The new way
  in from Jira is decided here and noted there.

**2026-12-05, from "Guardrails and audit".**

- An agent's limits never depend on who started it. The Agent record in the pull request lists
  every input that reached the prompt with its origin (GitHub login or Jira account, and the
  event), so a check on a Jira account's comment can be added here without changing ADR-0012.
- Protected paths and the diff check bound what a prompt injected through a rejection comment
  can change; no secret is in the agent's process.
- "Carrying a Jira transition to GitHub" found that the run started by a Jira rule has the
  developer as actor, so the actor guard alone says nothing about who decided in Jira.

**2026-12-05, from "Gate with Jira approvals".**

- The Gate result is an ordinary review submitted by the **Proxy reviewer**, a machine account
  in the team `functional-expert` (ADR-0014). Its token is a second credential on this path,
  next to the one held in Jira: it can approve as a Role. Decide its kind, permissions,
  environment, expiry and rotation with the rest.
- The review's body is the record: Jira display name and `accountId`, Role, issue and link,
  time of the transition, commit, and the comment for a rejection. No email address.
- Decided there and verified here: a decision counts only for the head commit the issue
  showed; a rejection without a comment records nothing; both send the issue back to waiting.
- The Proxy reviewer's "Request changes" review must start a Revision, so the actor guard
  admits its login. It never merges, so no push of its own reaches the guard.
- Deciding in Jira is a fact about a person. The environment maps Jira accounts to Roles; the
  approval matrix does not change.
- With one person in the sandbox, the way out of a broken path is the developer joining the
  team `functional-expert` and approving on GitHub.

**2026-12-05, from "Review issue in Jira".**

- The holder decides on a **Review issue** of type `Review`, labelled
  `aidlc-pr-<repository>-<number>`, in the workflow `AIDLC Review workflow`. Approve and
  Request changes are limited to the group `aidlc-functional-expert`; Back to review, Merge
  and Close are limited to the group `aidlc-product`. The Automation rule should fire only on
  moves into Approved and Changes requested.
- Verified on Free: a workflow condition restricts a transition to a group, and groups are
  still editable. This answers part of "the mapping from a Jira account to a Role" (a Jira
  group per Role), but the receiving job still checks it.
- Verified: Jira itself requires the comment on Request changes. The comment and the
  transition's changelog entry share the author and were 28 ms apart.
- The writes to Jira before approval: on a pull request being opened, on a Revision push, on a
  holder's review on GitHub, on a "Work item stopped" comment, and on a close. The table is in
  the answer of "Review issue in Jira". They need the Jira token, so the question of where they
  run is open here.
- The Jira configuration was made over REST with Administer Jira
  (`setup-review-workflow.js` on the branch `prototype/review-issue-in-jira`). Whether a new
  environment gets it from that file or from a checklist is yours.
- Seen, not tried: Free offers the workflow post function `system:trigger-webhook`. Whether it
  can reach GitHub, which needs a bearer token, is unknown.

**2026-12-05, from "Create the Proxy reviewer account".**

- The Proxy reviewer's credential exists: a fine-grained token of `aidlc-proxy-reviewer` with
  Pull requests read and write on all repositories of `aidlc-sandbox`, expiring 2027-06-29,
  kept only in the developer's password manager. Where the workflow reads it from is open here.
- Rotation is a new token by the machine account plus an owner's approval of the request: the
  organization requires approval for fine-grained tokens (GitHub's default), and allows at most
  366 days.
- Provisioning must grant `functional-expert` write on a delivery repository whose CODEOWNERS
  names it, or the Proxy reviewer's review counts for nothing.

**2026-12-06, from "Jira approval walking skeleton".**

- The path works as ADR-0014 says. The prototype's checks are a starting point:
  - the account against a Role mapping;
  - the status still being the decided one;
  - an open pull request found by label;
  - the commit shown at decision time, read from the changelog's history of the
    description, equal to the head;
  - one review per changelog entry id;
  - a comment of the same author for a rejection.
- The scoped Jira token cannot read group membership (`401 scope does not match`), so a check
  against the Jira group needs another scope; the prototype used an environment variable.
- A Proxy reviewer's review starts `pull_request_review` runs with actor and triggering actor
  `aidlc-proxy-reviewer`; a decision dispatched by the rule runs as the token's owner.
- A rejection's comment is created about 20 ms before its changelog entry. Pair them by author
  within a window in both directions.
- A failed web request is visible only in the rule's audit log: the reviewer's issue stays in
  Approved and looks decided. A manual dispatch with the issue key recovered it, and a repeated
  dispatch recorded nothing.
- Every rule run costs 2 steps, failed or not. The usage meter lags a few minutes.
- With only the ruleset's `required_reviewers` unmet, `reviewDecision` is `null`; read
  `mergeStateStatus`.
- The Functional Expert account cannot open the project settings, so it cannot see the rule.
- Seen, not tried: a project rule's actions menu offers "Export JSON" to the project admin,
  so a rule kept as a file may not need Administer Jira for export.
