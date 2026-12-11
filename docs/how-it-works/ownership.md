# Who approves what in a new repository

Every Delivery and Target repository gets its ownership when it is created, derived from the
[Approval matrix](../../GLOSSARY.md#workflow) of its kind and the environment's Role-to-team
mapping ([ADR-0010](../adr/0010-the-product-configuration-is-the-single-source.md)). Nobody
writes a repository's CODEOWNERS or ruleset by hand. [Start-run](repositories.md#starting-a-run)
derives them for the Delivery repository, and provisioning for each Target repository.

```mermaid
flowchart LR
  matrix[/Approval matrix and baseline, product.yaml/] --> core[Ownership core]
  mapping[/Role-to-team mapping and operator, environment file/] --> core
  core --> codeowners[.github/CODEOWNERS]
  core --> ruleset[main ruleset]
  ruleset -- "team slugs become ids" --> api[GitHub API]
```

## What is derived

- **CODEOWNERS.** The default owner comes first, then one line per path of each row of the
  matrix, in the matrix's order, because the last matching line wins. A Role becomes its
  team's handle in the organization; `operator` becomes the operator's login. A path glob
  becomes a pattern anchored at the root, and a folder glob becomes the folder. A glob that
  CODEOWNERS cannot express stops the derivation instead of being changed silently.
- **The `main` ruleset.** It takes the kind's baseline: its code-owner review, stale-review
  dismissal, merge methods, bypass actors and required checks
  ([reference](reference.md#baseline-per-kind-of-repository)). It also asks for one approval,
  and forbids deleting `main` and force-pushing to it.
- **Team access.** Every Role that owns a path of the kind, or is its default owner, gets its
  team's access on the repository, so that the team counts as a code owner there. Start-run
  grants it when it creates a Delivery repository, and provisioning when it creates a Target
  repository.
- **One `required_reviewers` entry per Role** of the rows that ask for it. A CODEOWNERS line
  with several teams is satisfied by one of them; the entry makes each Role approve. GitHub
  refuses the same team twice in one ruleset, so a Role that owns several such rows gets one
  entry with all their paths. A row with a single owner Role keeps its own CODEOWNERS line, and its paths sit in that Role's entry.

The ruleset names teams by slug. The executor reads each team's id from GitHub and puts it in
place of the slug just before it creates the ruleset. A Role that has no team in the
environment stops the derivation.

The rows of the matrix and the baseline are on the [reference page](reference.md). The
result for the sandbox, per kind, is in the golden files under
[`checks/golden/sandbox/`](../../checks/golden/sandbox/): a pull request that changes the
matrix, the baseline or the mapping shows there what every new repository will get.

## The Product steward

The [Product steward](../../GLOSSARY.md#workflow) is the Role that looks after the Product
itself. In the Approval matrix of the delivery kind it owns the
[Retrospective](../../GLOSSARY.md#workflow) and its evidence, and nothing else, so the
Retrospective passes a Gate like every Artifact
([ADR-0018](../adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md),
amending [ADR-0001](../adr/0001-pr-review-is-the-only-approval-gate.md)). Its paths and its
team per environment are on the [reference page](reference.md). Like every Role, it has a
closed team in the organization; in the sandbox one person holds it with every other Role.

A Delivery repository created before the Role existed keeps the CODEOWNERS and the team access
it was created with, as below: there the Retrospective falls to the default owner, the
operator. In the sandbox that is the same person, so nothing is migrated by hand. Its ruleset
does not require the [Retrospective check](artifact-checks.md#the-retrospective) either, which
runs there without being required, unless a person adds it to the ruleset by hand, as was done
for the Vertical slice's Delivery repository.

## What is not derived

- Changing the matrix does not reach repositories that already exist (a Cut).

## Portability

The core reads only the Product configuration and the environment file. In the corporate
environment it derives the same rules from the corporate Role-to-team mapping, once that file
names a team for every Role. Where different people hold the Roles, each `required_reviewers`
entry separates their approvals.
