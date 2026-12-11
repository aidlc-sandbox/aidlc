# Roles

What each [Role](../../GLOSSARY.md#workflow) does at Northwind Lending: who should hold it,
where and on what it decides, and its duties outside the [Gate](../../GLOSSARY.md#workflow).
Which pull requests ask which Role is the [Approval matrix](../how-it-works/reference.md#approval-matrix),
and what the Gate loop looks like from the reviewer's side is
[What happens at a Gate](../how-it-works/gate.md). One person may hold several Roles, and
several people may hold one.

This page is a reference, not a procedure: it has no marks. The Gate itself, on GitHub and from
Jira, is **Verified** by the [Vertical slice][slice], where every Gate of a whole Run was decided
with these gestures, and the Product steward's by the [Retrospective of the slice][retro].

## At every Gate

- **Where you decide.** On GitHub, with a review of the pull request: GitHub asks your team for
  it. A holder with no GitHub account decides in Jira instead ([below](#deciding-from-jira)).
- **What you read.** The pull request body says what you must decide before you read the
  Artifacts: the Open questions first, then a table "What each owner checks" with your Role's
  row, then what is proposed. Your row leaves out what the required checks already prove
  ([Reading the pull request](../how-it-works/gate.md#reading-the-pull-request)).
- **Request changes**, with at least one line of text and any line comments, starts one
  Revision: the Agent changes only what you asked and answers with a table per review. To answer
  an Open question, comment on its marked line and request changes
  ([What a review starts](../how-it-works/gate.md#what-a-review-starts)).
- **Approve** accepts every assumption left unanswered under Open questions, as the Agent wrote
  it. There is no other gesture for accepting one.
- **Comment** starts nothing; the next Revision reads it.
- **Merge** is a person's gesture, once every owner approved and the checks are green. The
  Product never merges. Agree in the team who merges.
- **A Gap** in the body means the Agent found an upstream Artifact wrong or silent. Its
  Amendment opens in the Delivery repository for that Artifact's owners; the pull request that
  reported it waits for that merge ([Gaps and Amendments](../how-it-works/amendments.md)).
- **The Revisions run out** after the limit on the [reference page](../how-it-works/reference.md#other-settings):
  the Work item stops and the operator decides the way on.

## Deciding from Jira

A holder with no GitHub account gets a Review issue in Jira, assigned to them, for each pull
request their Role owns ([The Review issue](../how-it-works/jira.md#the-review-issue)).

- **What you decide on** is in the issue: what to decide and as which Role, a table of the
  Artifacts with one PDF each, the Agent's summary and its Open questions. A decision counts
  only for the commit the issue names; after a Revision the issue returns to Waiting for review
  with the new PDFs, and you decide again.
- **Approve** or **Request changes** with the issue's transitions. Request changes asks for a
  comment: write there everything you want the Agent to read, answers to Open questions
  included. Comments outside a decision reach nobody on GitHub.
- **The confirmation.** Once your decision is recorded on the pull request, by the
  [Proxy reviewer](../../GLOSSARY.md#workflow), the issue gets a comment saying so. If none
  comes within a few minutes, tell the operator.
- What you cannot do from Jira: change your mind after Approve, comment on single lines, or
  merge. Each is a Cut of the [register](../../.scratch/release-1/cuts.md#approvals-from-jira).

## The Roles

What each Role checks on a pull request is its row of the table "What each owner checks", in the
pull request template of the Skill that proposed it. This page links those rows and never copies
them.

### Architect

- **Who:** the solution architects of the domain the Bounded context belongs to.
- **Looks at:** its row of the [architecture decisions' template](../../product/skills/architecture-decision/templates/pull-request.md).
- **Outside the Gate:** nothing the Product asks.

### Security

- **Who:** application security.
- **Looks at:** its row of the [architecture decisions' template](../../product/skills/architecture-decision/templates/pull-request.md).
- **Outside the Gate:** keeps the Proxy reviewers' review tokens; decides the `agent`
  environment's branch policy ([GitHub](github.md), step 7); reviews the Jira account ids of the
  environment file whenever a holders' group changes, since a holder counts only when listed
  there ([ADR-0015](../adr/0015-what-comes-from-jira-only-wakes-the-workflow.md)).

### DevOps

- **Who:** platform engineering.
- **Looks at:** its row of the [architecture decisions' template](../../product/skills/architecture-decision/templates/pull-request.md).
- **Outside the Gate:** keeps the home repository's environments, the Apps' credentials, the
  runners and the regenerated `gh-aw` workflows ([GitHub](github.md), [Runtime](runtime.md)).

### Product Manager

- **Who:** the product owner of the Bounded context.
- **Looks at:** its rows of the [Plan and epics' template](../../product/skills/plan-and-epics/templates/pull-request.md)
  and of the [stories' template](../../product/skills/story-with-tasks/templates/pull-request.md).
- **Outside the Gate:** tells the operator which epics the Run carries after Architecture
  ([Operating a Run](operating-a-run.md), step 5).

### Functional Expert

- **Who:** the business analysts who wrote or own the functional specification. Often without a
  GitHub account: then they decide from Jira.
- **Looks at:** its row of the [Plan and epics' template](../../product/skills/plan-and-epics/templates/pull-request.md).
- **Outside the Gate:** normalises the specification to the format contract before its Run
  ([Writing the inputs](writing-the-inputs.md#the-functional-specification)).

### UI/UX

- **Who:** the designers of the company's design system.
- **Looks at:** its row of the [design proposal's template](../../product/skills/design-proposal/templates/pull-request.md).
- **Outside the Gate:** nothing the Product asks.

### Tech Lead

- **Who:** the lead developer of the team that will own the Targets' code.
- **Looks at:** its row of the [service code template](../../product/skills/code-service/templates/pull-request.md)
  or of the [app code template](../../product/skills/code-app/templates/pull-request.md). A code
  pull request opens as a draft; a red draft stays a draft, and the agent App asks the team for
  a review with each failed check and its output, so a "Request changes" is enough to ask the
  Agent for the fix ([A code pull request opens as a draft](../how-it-works/gate.md#a-code-pull-request-opens-as-a-draft)).
- **Outside the Gate:** follows the stopped Work items of the Targets with the operator
  ([Operating a Run](operating-a-run.md#when-something-goes-wrong)).

### Product steward

- **Who:** the team that maintains Northwind AI-SDLC itself: its Agent definitions, Skills,
  Product instruction file and configuration, with write access to the home repository and a
  channel to the owners of the Standards, the Catalog and the Devkit. It need not be the
  operator, who runs Runs and may not maintain the Product
  ([ADR-0018](../adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md),
  Considered options).
- **Decides** the Retrospective of every Run, at its Gate
  ([The Product steward](../how-it-works/ownership.md#the-product-steward)).
- **Looks at:** its row of the [Retrospective's template](../../product/skills/retrospective/templates/pull-request.md).
  A defect a Gate approved that the Retrospective missed is a "Request changes" with a line
  comment naming it, as on any Artifact: in the slice, one such request gave a Revision that
  added the missing Finding ([Retrospective of the slice][retro], "The Revision").
- **Outside the Gate:** carries the Improvements it agrees with, one pull request each, into
  the home repository, or proposes them to the owners of the Reference material through their
  own review ([Operating a Run](operating-a-run.md), step 9). No Improvement takes effect
  otherwise: the Retrospective changes nothing outside its Delivery repository.

## The operator

Not a Role: the one login the environment file names as `github.operator`. The operator starts
each Run, chooses its Run scope, owns what the Approval matrix gives to `operator`, takes the ways
on of a stopped Work item, owns the Jira Automation rule and receives its error emails
([Operating a Run](operating-a-run.md)). The Product's workflows admit that login and no other
person's for every dispatch.

## Portability

The duties are the same wherever the Product runs. In the sandbox one person held every Role and
the operator's login ([What the sandbox did differently](README.md#what-the-sandbox-did-differently)).

[slice]: ../../.scratch/release-1/issues/74-run-the-vertical-slice.md
[retro]: ../../.scratch/evaluation-stage/issues/08-the-retrospective-of-the-vertical-slice.md
