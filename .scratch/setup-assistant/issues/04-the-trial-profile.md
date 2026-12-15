# The trial profile

Map: [Setup assistant map](../map.md)
Type: grilling
Status: open

## Question

What is the smallest Product a developer can try, on a free organization of their own, up to a
first Run started on the synthetic inputs with its first proposal open? It is a product
decision: every part left out is a part the Product must be able to run without.

Say first whether it is needed, what it costs for good and what happens without it. Then
decide:

- **What is left out:** Jira altogether (the mirror and the Gate from Jira), the Proxy
  reviewer, the `gh-aw` adapter. Look up what the Product does today with a `jira` block that
  is `null`, and what would have to change.
- **Who holds the Roles:** one person in every Role, as in the sandbox, with eight teams or
  fewer. [What GitHub's API allows](01-what-githubs-api-allows.md) found that a personal
  account has no teams, so the trial needs an organization.
- **The credentials:** whether the trial keeps both Apps and all four home environments, or
  fewer.
- **The inputs:** a copy of the sandbox's Reference repository at its pinned tag and the
  synthetic specification; where a stranger gets them from, and whether the planted cases come
  along.
- **Where it ends and how it is thrown away:** the first proposal, or further; what the
  developer deletes afterwards.
- **How it is expressed:** an environment file of its own, checked by the same schema and the
  same Preflight, or something else.
- **What it promises:** which results of a trial hold in the corporate environment, and which
  do not.

The developer has said that the Product is not yet ready to be handed to a colleague for a
trial, and that what is missing is still to be discussed: start from that list.
