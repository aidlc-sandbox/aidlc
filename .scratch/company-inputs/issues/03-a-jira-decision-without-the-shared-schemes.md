# A Jira decision without the shared schemes

Map: [Company inputs map](../map.md)
Type: research
Status: open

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
