# Jira approval path and trust

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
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

**2026-12-06, from the consistency review.** From "Carrying a Jira transition to GitHub": when
the month's Automation allowance is used up, Atlassian tells the organization and billing
admins (documented, unverified). So "Nobody else" in the table of failures holds for what the
product does; the developer, an admin of the sandbox site, may still get that notice.

## Answer

A transition in Jira only wakes the workflow. One Automation rule sends a `workflow_dispatch`
with the issue key to a workflow `review` in the home repository. The workflow reads Jira and
GitHub again, and only its own checks decide whether the Proxy reviewer records the **Jira
decision**. Decided with the developer on 2026-12-06. Nothing was run here beyond what "Jira
approval walking skeleton" ran; what is still unverified is listed below. Recorded in
[ADR-0015](../../../docs/adr/0015-what-comes-from-jira-only-wakes-the-workflow.md), which
amends the actor guard of ADR-0007. The glossary gains **Jira decision**.

**Transport**

- One rule on the project `AIDLC`:
  - trigger: "Work item transitioned" into Approved or Changes requested, for the type
    `Review`;
  - action: "Send web request", a POST to `workflow_dispatch` of `review.yml` in the home
    repository, with the body `{"ref":"main","inputs":{"issue":"{{issue.key}}"}}`;
  - owner: the operator, who is the developer in the sandbox, with "Notify on error" set to
    every time.
- It costs 2 steps a Jira decision, so Free allows about 75 a month.
- Not used:
  - Jira webhooks and the post function `system:trigger-webhook`, which carry no header;
  - Automation's "Approve pull request" action, which approves with the connected identity,
    whoever moved the issue.

**Setting up Jira in a new environment**

- A script in the product creates the issue type, the statuses, the workflow, the transition
  screen and the groups. It starts from `setup-review-workflow.js` and needs Administer Jira.
- The rule and its token are made by hand from a checklist. A hidden value is lost on export,
  so a rule imported from a file would need the same hand work.
- The checklist ends with a test: disable the workflow, make a transition, and expect Jira's
  error email.

**Credentials**

| Credential | Owner | Can do | Kept in |
| --- | --- | --- | --- |
| Token held in Jira | `aidlc-proxy-reviewer` | Actions write on the home repository only | a hidden header of the rule |
| Proxy reviewer's token | `aidlc-proxy-reviewer` | Pull requests write on every repository of the organization | the `gate` environment of the home repository |
| Jira token | the developer | what the scoped token does today | the `jira` and `gate` environments |

- The token held in Jira is the machine account's, not the developer's. The run it starts has
  the machine account as actor, which only `review` admits. In the walking skeleton the actor
  was the developer, whom every workflow admits.
- The machine account gets write on the home repository, because a dispatch needs it. The
  token holds no Contents permission.
- Actions write also cancels, re-runs and deletes runs, deletes logs and artifacts, disables
  workflows and changes the OIDC subject template. Whoever can edit the rule cannot read the
  token but can point it at those endpoints. In the sandbox that is the developer alone. The
  home repository holds no Agent transcripts.
- Both GitHub tokens expire on 2027-06-29 and are rotated by hand in one sitting, from a
  checklist. Each new token needs an owner's approval. GitHub's expiry emails to the machine
  account are the reminder. An expired token in Jira fails like any failed web request.

**Where the event lands**

The workflow `review` in the home repository, one **reconciliation per pull request**. It
keeps no state (ADR-0011).

| Job | Environment | What it does |
| --- | --- | --- |
| `resolve` | `jira` | Finds the pull request of an issue, or the issue of a pull request, by the label. Ends the run when no owner of the pull request has holders in Jira. |
| `record` | `gate` | Verifies a Jira decision that is not yet recorded and submits the review. |
| `render` | none | Renders the Artifacts to PDF. It holds no secret. |
| `issue` | `jira` | Creates or updates the Review issue, as the table in "Review issue in Jira" says. |

- `gate` is a new environment. It admits only `main`, runs no Agent, and holds the Proxy
  reviewer's token and the Jira token.
- What wakes it:
  - the rule's `workflow_dispatch`, with the issue key;
  - a `workflow_dispatch` by hand, with the issue key or the repository and number;
  - a `repository_dispatch` from the stub of every repository, sent with the agent App's
    token, when a pull request is opened or marked ready, gets a push, gets a review, gets
    the App's "Work item stopped" comment, or is closed. It names the repository and the
    number, and it is not trusted.
- Every wake does everything for that pull request, so every event also recovers a lost one.
- It is separate from the Jira mirror's reconciliation. The mirror stays per delivery
  repository, writes only after merges and never reads Jira back.

**What `record` verifies**

It reads the issue and its changelog again and checks, in order:

1. The issue is of type `Review` in the configured project.
2. The summary, the description and the labels were last written by the product's Jira
   account, and every PDF the description names is still attached and was attached by that
   account. Every Jira user can edit every `AIDLC` issue, so without this a holder could
   approve in good faith something that is recorded elsewhere. Attachments added by other
   people are ignored.
3. The label names an open pull request of the agent App, on a branch `aidlc/<stage>/<id>`,
   in a repository of the Run.
4. The author of the last move into Approved or Changes requested is listed for a Role, and
   that Role owns paths the pull request changes.
5. The issue is still in that status.
6. The commit the issue showed at that moment is the head.
7. No review carries the id of that changelog entry.
8. For a rejection, the text below is not empty.

- When all hold, it submits the review with the Proxy reviewer's token and `commit_id` set to
  the commit shown. The body is the record ADR-0014 asks for, plus the changelog entry's id.
  It then posts a confirmation comment on the issue, such as "Recorded on the pull request as
  an approval, for commit 3dd0188".
- When check 7 fails, it does nothing.
- When another check fails, it comments the reason, lets `issue` rewrite the Review issue and
  moves it Back to review. The product's Jira account is therefore in the group
  `aidlc-product`.

**Who holds a Role in Jira**

- The environment file lists, for each Role, the Jira account ids of its holders and the
  login of its Proxy reviewer.
- The Jira group still limits who is offered Approve and Request changes. A Jira decision is
  recorded only when the group and the list agree.
- Adding a holder is two gestures: the group in Jira, and a commit to the environment file.

**The text of a Jira decision**

- The review's body carries every comment that the person who decided wrote since the issue
  last entered Waiting for review, in order. This holds for an approval too, so answers to
  the Open questions travel with it. It replaces the walking skeleton's pairing by time.
- A rejection needs at least one such comment.
- Comments by other people do not travel.
- The text is converted to plain text. Images and attachments are left out, and a line says
  how many.
- An Agent receives it only as the body of the Proxy reviewer's review, never from Jira. The
  Agent record names its origin: the Jira account, the issue and the changelog entry.

**Actor guards**

- `review` admits the agent App for `repository_dispatch`, and `aidlc-proxy-reviewer` or the
  developer for `workflow_dispatch`. It checks both `actor` and `triggering_actor`.
- No other workflow of the home repository admits the Proxy reviewer.
- A workflow that starts a Revision admits the Proxy reviewer's login for
  `pull_request_review` only.

**Order and repetition**

- **A dispatch delivered twice:** the second finds the changelog entry's id on a review and
  records nothing.
- **Two transitions close together:** Approve and Request changes start only from Waiting for
  review, and only the product moves an issue back there. The job reads the last move and
  checks that the status still holds.
- **A transition while the Agent revises:**
  - after a rejection from Jira the issue is in Changes requested, which offers the holder no
    transition;
  - during a Revision asked on GitHub, a Jira decision made before the push is for the head
    and is recorded, and an approval then lapses on the push like anyone's;
  - a Jira decision made after the push, on an issue that still shows the earlier commit,
    fails check 6.
- **Serialising:** the jobs after `resolve` share a concurrency group per pull request. The
  default stays, with one pending run that a newer one replaces, and not `queue: max`. Every
  run does everything, so a replaced run loses nothing, and the burst of events a Revision
  makes collapses into one run.
- **A known window:** one or two seconds pass between check 6 and the review. Whether GitHub
  counts an approval submitted for a commit that was superseded in that window is
  undocumented. Pushes come only from the App, about a minute after another owner asked for
  changes, and that owner must approve the new head anyway. Accepted, and in the register of
  cuts.

**Failure**

| What fails | Who learns, and how | Recovery |
| --- | --- | --- |
| The web request (GitHub answers an error, the token expired) | The holder: no confirmation comment. The operator: Jira's error email (unverified). | The next event on the pull request, or a dispatch by hand. |
| The month's Automation allowance is used up | The holder: no confirmation comment. Nobody else. | The same. |
| The job (GitHub or Jira unreachable) | GitHub emails the run's actor, the machine account's mailbox. | Re-run the failed run. |
| A check | The holder: a comment with the reason, and the issue back in Waiting for review. | The holder decides again. |

- The product builds no notification and does not count Automation steps.
- The Review issue's info panel tells the holder to expect the confirmation within a few
  minutes and whom to tell when it does not come.
- The way out when the path stays broken is unchanged: the developer joins the team
  `functional-expert` and approves on GitHub.

**Unverified**

- That a failed web request, shown as "Some errors" in the audit log, sends the "Notify on
  error" email. The setup checklist tests it.
- That a run dispatched with the machine account's token has that account as `actor` and
  `triggering_actor`. The walking skeleton saw the token's owner as actor with the
  developer's token.
- That the changelog names the author of every change to labels, and the attachment its own
  author, as check 2 needs.
- Whether an approval with an outdated `commit_id` counts, and whether an account with only
  write can dismiss its own review on a protected branch.
- Found in documentation only, by a subagent on 2026-12-06:
  - `GET /group/member` needs `manage:jira-configuration`, or the granular `read:group:jira`
    with `read:user:jira`;
  - `membersOf()` is not supported with `CHANGED`;
  - a concurrency group can keep up to 100 pending runs with `queue: max`, since 2026-05-07.

**Cut for speed** (in the [register of cuts](../cuts.md))

- A dedicated repository for the workflow that receives the call from Jira.
- Reading the Jira group as a second check of who holds a Role.
- The Automation rule imported from a file.
- Images and attachments of a holder's comments.
- Comments that belong to no Jira decision, and other people's comments.
- A notification built by the product when the path fails, and a count of Automation steps.
- Closing the window between the last check and the review.

**Closed with this answer:** the map's patch "The Jira mirror after the redraw". The
reconciliations are two. The mirror's contract stands as "Jira mirror" wrote it, and `review`
is the one that writes before a merge and reads Jira back.

**Portability:**

- **Accounts.** The token in the rule and the Proxy reviewer's token belong to service or
  machine accounts the company issues. The rule's owner is a named operator or a shared
  mailbox.
- **The dedicated repository.** Take it up again: the project admins of the company's Jira
  are other people, and each of them can redirect the token.
- **Role mapping.** People sign in through the identity provider and the company's groups are
  synchronised from it. Add the group as a second check with a token that can read groups;
  keep the list unless the company accepts that Jira administrators can approve as a Role.
- **Allowance and limits.** Standard gives 400 steps per user a month, pooled. Only
  Enterprise can restrict where "Send web request" calls, and an IP allowlist on Jira needs a
  static-IP runner ("Jira mirror").
- **Jira configuration.** Someone with Administer Jira runs the script, with the company's
  issue type, statuses and groups mapped by ID.
