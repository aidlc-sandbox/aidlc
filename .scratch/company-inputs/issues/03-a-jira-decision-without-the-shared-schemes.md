# A Jira decision without the shared schemes

Map: [Company inputs map](../map.md)
Type: research
Status: resolved

## Question

Where can a Role's holder give a [Jira decision](../../../GLOSSARY.md#workflow) when the
company's project keeps its issue types, workflow and screens as a standard no project may
change? The decisions that wait are
[Where a Review issue lives](05-where-a-review-issue-lives.md) and, in the map's fog, a
decision on the standard workflow itself.

What a decision needs today is on the [Jira](../../../docs/how-it-works/jira.md) page: two
gestures offered only to the holders' group, a comment required with Request changes, three
transitions offered only to the product's account, and a changelog entry that names the
author, the time and an id (the eight checks of "How a decision is recorded"). Earlier
research is on the branches `research/what-jiras-api-allows` and
`research/carrying-a-jira-transition-to-github`: read them first and do not repeat them.

Read `product/scripts/jira-site.ts` and its core, then Atlassian's documentation and REST
description for Jira Cloud. Each claim with its source:

- **What our script adds to a site, whatever the project.** Of the issue type, the statuses,
  the workflow, the screen, the schemes and the groups it makes, which are objects of the
  whole site and which belong to one project. What a company that keeps its standard sees
  change outside a project dedicated to the Product.
- **A dedicated company-managed project.** Whether it can have schemes of its own that share
  nothing with the standard ones, who may create it and assign them, and what the script
  would apply there unchanged.
- **A team-managed project.** Whether its issue types, statuses and workflow belong to the
  project alone. Which workflow rules it has: a transition limited to a group or a role, a
  comment or a field required, a transition offered to one account. Whether the REST API
  creates and reads such a workflow and its ids. Whether the changelog, entity properties,
  attachments, labels and Automation behave as in a company-managed project. Who may create
  one, and whether a site can forbid it. Whether Jira Free has it, for the sandbox's proof.
- **A gesture that is not a transition,** in a project left exactly as it is. For each of a
  label, a comment, an issue link, a field that already exists and a manually triggered
  Automation rule limited to a group and asking for input: who may make it, what the
  changelog records of it (author, time, id), whether someone else can make or alter it
  unseen, and whether Automation can fire on it.
- **Plans and limits** that differ between Free, Standard and Premium for any of the above.

Leave out Marketplace and Forge apps and Jira Service Management's approvals: the Product
installs nothing and pays for nothing. Mark what the documentation does not say, and what
only a call on the sandbox site would settle. Make no call that writes.

## Answer

A dedicated project is not enough by itself to leave the site as it is: in a company-managed
project most of what the script makes belongs to the whole site. A team-managed project keeps
its statuses and workflow to itself and can guard each transition, with one need of a
decision undocumented. In a project left exactly as it is, no gesture is both guarded and
signed by the person who made it. Read from this repository, from Atlassian's documentation
and from the Jira Cloud REST description, on 2026-12-15. No call was made to any Jira site.

Findings on the branch `research/a-jira-decision-without-the-shared-schemes`, commit
`4d1ffa8`, never merged:

    git show research/a-jira-decision-without-the-shared-schemes:docs/research/2026-12-15-a-jira-decision-without-the-shared-schemes.md

| Where | What holds | What does not |
| --- | --- | --- |
| A dedicated company-managed project | It can have schemes that share nothing with the standard ones | The groups, the screen, the type `Review`, the five statuses and the workflow are objects of the whole site. Creating a group needs site administration. A project still on the default workflow scheme cannot be mapped by the script, which reads a scheme id the default one lacks |
| A team-managed project | Statuses and workflow belong to the project, and REST creates and reads them with Administer projects alone. A transition can be limited to a group, a role or named accounts, so the product's account needs no group of its own | A required comment on a transition is not documented. The script fails on such a project today: two of its reads skip team-managed projects |
| A label, a field or a comment, project unchanged | The changelog records author, time and id, and Automation fires on them | Anyone who may edit or comment can make them: no guard on who |
| A manually triggered Automation rule, project unchanged | It can be limited to a group and ask for input | What it writes is signed by the rule's actor, not by the person, as far as documented |

What this means for [Where a Review issue lives](05-where-a-review-issue-lives.md):

- **What is asked of the company differs by kind.** A company-managed project asks a site
  administrator to accept five kinds of object next to the standard ones. A team-managed
  project asks only that such projects may be created, which a site can forbid by
  withdrawing one global permission.
- **A team-managed project may lose the required comment** on Request changes. Check 8 of a
  decision already refuses a Request changes without text, so the guard would move from Jira
  to the Product.
- **Either kind needs a change to `jira-site.ts`:** a second project to name, and for a
  team-managed one other endpoints.
- **For the fog's decision on the standard workflow:** every gesture that is not a transition
  gives up either the guard on who decides or the author in the changelog.

**Left open by the documentation,** each settled by a read on a site unless said: whether a
team-managed workflow accepts a screen or a validator that requires a field; whether a
company-managed project made from a template gets schemes of its own; how a transition's id
is given in a team-managed workflow; whether the changelog of a team-managed issue matches a
company-managed one's. Whether the manual trigger's guard and prompt exist on Jira Free, and
who its audit log names, need the rule built on the sandbox's site.

**Portability:** on Jira Free everyone administers, so the sandbox proves the mechanism of
either kind of project and never who may create it. Who may is the company's site
administration to answer, and stays Unverified.
