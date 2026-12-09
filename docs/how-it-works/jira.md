# Jira

Some holders of a [Role](../../GLOSSARY.md#language) have no GitHub account. They decide in
Jira, on a [Review issue](../../GLOSSARY.md#language), and the
[Proxy reviewer](../../GLOSSARY.md#language) records their
[Jira decision](../../GLOSSARY.md#language) on the pull request as an ordinary review
([ADR-0014](../adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md)).
Jira is a second place where a decision is given; the pull request stays the only place where a
[Gate](../../GLOSSARY.md#language) is recorded. Nothing that comes from Jira is believed on its
own word: a transition only wakes a workflow of the home repository, which reads Jira and
GitHub again ([ADR-0015](../adr/0015-what-comes-from-jira-only-wakes-the-workflow.md)).

This page says what the Jira site holds and how it gets there, what a Review issue shows and
how the `review` workflow keeps it in line with its pull request. How `review` records a
decision, and the [Jira mirror](../../GLOSSARY.md#language), are added when they are built.

## What the Jira site holds

```mermaid
stateDiagram-v2
  [*] --> Waiting: Create
  Waiting --> Approved: Approve (holders' group)
  Waiting --> ChangesRequested: Request changes, comment required (holders' group)
  Approved --> Waiting: Back to review (product's group)
  ChangesRequested --> Waiting: Back to review (product's group)
  Waiting --> Merged: Merge, from any status (product's group)
  Waiting --> Closed: Close, from any status (product's group)
  Waiting: Waiting for review
  ChangesRequested: Changes requested
```

- **The issue type `Review`**, in the project the environment file names, with a workflow of
  its own. Epics, stories and Sub-tasks keep the project's workflow.
- **Five statuses.** Waiting for review is the only one in To Do: the holder is asked, at
  opening and after every Revision. Approved and Changes requested are In Progress: the holder
  has spoken and waits for the merge or the Revision. Merged and Closed are Done.
- **Two kinds of transition.** The holder's two gestures, Approve and Request changes, are
  offered only to the groups of the Roles that have holders in Jira. Request changes opens a
  screen with Jira's comment box, and a validator refuses it without a comment. The other
  three, Back to review, Merge and Close, are the product's: only the group holding the
  product's Jira account is offered them, so a holder cannot close a Review issue and the
  product cannot decide one. An administrator outside the holders' groups is not offered
  Approve either.
- **The groups.** One per Role with holders in Jira, holding the Jira account ids that
  `roles.<role>.jira_account_ids` lists, and one holding the product's account. A group is
  only the guard on the Jira side: ADR-0015 counts a decision only when its author is also
  listed in the environment file, so editing a group in Jira grants nothing on GitHub.

The names, ids and accounts are on the [reference page](reference.md#environments), under
`jira.*`.

## How it gets there

A script, `product/scripts/jira-site.ts`, makes all of the above from the environment file
that `AIDLC_ENVIRONMENT` names. Someone with Administer Jira runs it by hand: no workflow holds
a token that can change Jira's configuration.

- `plan` prints what differs between the site and the environment file and changes nothing.
- `apply` works in rounds. Each round compares a fresh snapshot of the site with what it should
  hold and applies only the missing steps whose ids are already known: the groups, the screen
  and the issue type first, then the members, the issue type scheme and the workflow, then the
  mapping of the workflow to `Review` in the project's workflow scheme. A workflow that exists
  but differs is updated in place, and the script names each difference. When a round finds
  nothing to do, it writes the ids it found into the environment file, which is committed.
- Running it again changes nothing. It never deletes: a group member that the environment file
  does not list is reported and left alone.

The core that compares the snapshot with the environment file is tested without Jira
([Testing](testing.md)).

## What is made by hand

The Automation rule that wakes the `review` workflow and its token are made by hand, from the
[Jira checklist](../../product/config/environments/jira-checklist.md) next to the environment
file:

- the rule fires when a Review issue enters Approved or Changes requested, and sends a
  `workflow_dispatch` of `review` to the home repository with the issue key and nothing else;
- its token, in a hidden header, belongs to the Proxy reviewer's machine account and can only
  run workflows of the home repository; the token that can approve lives elsewhere, alone
  (ADR-0015);
- the rule's owner is the operator, who gets Jira's email whenever the call fails. Jira never
  retries a failed call; the next event on the same pull request picks the decision up.

The checklist ends with a live test of that email.

## The Review issue

A pull request gets a Review issue when one of its owning Roles, by the
[Approval matrix](reference.md#approval-matrix), has holders in Jira
(`roles.<role>.jira_account_ids` on the [reference page](reference.md#environments)). One issue
per pull request, of the type `Review`, in the project the environment file names:

- **Labels** `aidlc-pr-<repository>-<number>`, which pairs the issue with its pull request, and
  `aidlc-run-<code>`.
- **Assignee** the first holder of the first such Role; **reporter** the product's Jira account,
  which creates it. Jira's own notification scheme emails the holder; the product sends no
  email of its own.
- **Summary** `Review: <code> <Stage>, <what it carries>`, for example
  `Review: DEP Planning, the Plan and 8 epics`.
- **Description**: an info panel that says what to decide and as which Role (with what the
  body's "What each owner checks" asks of it), who else decides on GitHub, which commit the
  issue shows and that a decision counts only for it, how to answer, and that a confirmation
  comment follows when the decision is recorded. Then a table of the Artifacts with their PDF
  files, the Agent's summary ("What is proposed" of the pull request body) and its Open
  questions.
- **Attachments**: one PDF per Artifact the pull request changes, named `<id>_<commit>.pdf`.
  An Artifact is a Markdown file whose front matter names its `id`; a design proposal's PDF
  embeds the screens it shows.

What a holder decides on never depends on a link to a repository
([ADR-0014](../adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md)):
the description, the comments and the PDFs keep a link's text and drop its target. The issue
never links the Jira mirror's issues either.

What it shows over the life of the pull request:

| On GitHub | On the Review issue |
| --- | --- |
| opened, or marked ready for review | created, with its PDFs; a draft gets none until it is ready |
| a push | the new PDFs, then the description at the new commit; the earlier PDFs removed; an issue in Approved or Changes requested moves Back to review |
| a Revision's reply | a comment: what the Agent says it changed, without the Agent record |
| a review by another owner | a comment: who, as which Role, at which commit, the review's text and its line comments |
| the agent App's "Work item stopped" comment | a comment with the cause; the ways on are for the operator |
| merged, or closed without a merge | a comment, then Merge or Close |

Reviews by the Proxy reviewer are not told again: they are Jira decisions already. Reviews by
someone who owns no part of the pull request are left out, as a Revision leaves them out.

## The `review` workflow

`.github/workflows/review.yml`, in the home repository, runs one reconciliation of one pull
request per wake. It is woken by the stubs' repository dispatches
([Repositories](repositories.md#repository-dispatches)), by the Jira rule with the issue key
alone, and by hand with an issue key, or a repository and a pull request number. It keeps no
state ([ADR-0011](../adr/0011-the-workflow-derives-what-to-start-from-repository-state.md)):
every wake reads the pull request and the issue again and writes only what differs, so a lost
event is recovered by the next one and a second run writes nothing.

```mermaid
flowchart LR
  guard["guard<br>no secret"] --> resolve["resolve<br>jira"] --> read["read<br>agent, read-only token"] --> render["render<br>no environment"] --> issue["issue<br>jira"]
```

- **`guard`** holds no secret. It admits the agent App for a repository dispatch, and the
  Proxy reviewers (the Jira rule's token) and the operator for a workflow dispatch
  ([ADR-0015](../adr/0015-what-comes-from-jira-only-wakes-the-workflow.md)), and reads what the
  wake names.
- **`resolve`** (`jira`) pairs an issue key with its pull request by the issue's label, after
  checking that it is a Review issue of the project.
- **`read`** (`agent`) reads the pull request with the agent App's read-only token, because the
  `jira` environment holds no GitHub credential. It ends the run when the pull request is not a
  Work item's or no owning Role has holders in Jira. Otherwise it hands on the pull request, the
  Artifacts at the head commit and the images they show.
- **`render`** holds no secret and no environment. It renders each Artifact's Markdown with the
  `marked` library into one HTML page and prints it with headless Chrome. The page's Content
  Security Policy forbids scripts and every fetch, since the Markdown was written by an Agent.
- **`issue`** (`jira`) reads the Review issue (status, attachments, its entity property and its
  changelog) and applies what the core computes. With `DRY_RUN=true` it prints the writes and
  makes none.

The jobs after `resolve` share one queue per pull request. No job here holds the Proxy
reviewer's token, and none runs an Agent.

What the issue already shows is kept on the issue, in its entity property `aidlc-review`: the
commit, a digest of the description written, and the reviews and comments already told. A
summary, description or labels last written by another account, by Jira's changelog, are
written again.

The core (`product/scripts/core/review-issue.ts`, with `adf.ts` for Jira's document format and
`artifact-pdf.ts` for the PDF pages) is tested without GitHub or Jira ([Testing](testing.md)).

## Portability

In the company's Jira the script runs unchanged against the corporate environment file, once
its project key, groups and the product's service account are known, by someone the company
gives Administer Jira. The groups should be the company's groups for each Role, synchronised
from its identity provider. The issue type, statuses and transitions are matched by name and
recorded by id, so a site with other types and workflows of its own is left alone. The rule is
made by hand there too, owned by whoever operates the Product. The step and email limits of
Jira Free do not apply on Standard or Premium. The `review` workflow needs nothing but the
environment file: the issue type, statuses and transitions it uses are the ids the script
recorded, and the product's account is a service account with bearer authentication if the
company prefers one. Chrome must be on the runner; GitHub's hosted runners have it.
