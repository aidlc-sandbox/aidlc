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

This page starts with what the Jira site holds and how it gets there. The Review issue, the
`review` workflow that records a decision, and the [Jira mirror](../../GLOSSARY.md#language)
are added when they are built.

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

## Portability

In the company's Jira the script runs unchanged against the corporate environment file, once
its project key, groups and the product's service account are known, by someone the company
gives Administer Jira. The groups should be the company's groups for each Role, synchronised
from its identity provider. The issue type, statuses and transitions are matched by name and
recorded by id, so a site with other types and workflows of its own is left alone. The rule is
made by hand there too, owned by whoever operates the Product. The step and email limits of
Jira Free do not apply on Standard or Premium.
