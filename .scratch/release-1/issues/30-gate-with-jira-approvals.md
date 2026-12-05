# Gate with Jira approvals

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 27, 28

## Question

How is the Gate redrawn so that a Role can approve or reject an Artifact from Jira, with no
GitHub account?

ADR-0001 makes the pull request review the only Gate and Jira a mirror of approved work, so
that approval, history and audit live in one place. On 2026-12-05 the developer brought
approvals from Jira into release 1: a non-technical reviewer, such as the functional expert,
sees the pull request in Jira and approves or rejects it with a comment by transitioning the
issue. This ticket decides the principle and writes the ADR that amends or supersedes
ADR-0001. The glossary's **Gate** ("given only as a pull request review"), **Jira mirror**
("never a source of approval") and **Role** change with it.

Decide:

- **Who.** Which Roles approve from Jira. Whether the functional expert is a new Role, and
  which Artifacts it owns, or a person who holds an existing Role such as Product Manager.
  Whether approving from Jira is set per Role in the approval matrix or per person.
- **One way or two.** Whether Jira is the only way for those Roles, or a holder who does have
  a GitHub account may still review the pull request.
- **What stands for the approval on the pull request,** among the options of "A gate result
  on GitHub without a reviewer account". What that does to the generated CODEOWNERS and
  rulesets (ADR-0010), also when an Artifact is owned by several Roles and only some approve
  from Jira.
- **What an approval is bound to.** The head commit, and what becomes of it when a Revision
  adds commits.
- **What a rejection is.** Whether it reaches the pull request as a "Request changes" review,
  so that a Revision starts as it does today (ADR-0007). Whether its comment is required.
- **Who merges** an approved pull request when none of its owners has a GitHub account.
  Events made by an App are skipped by the actor guard (ADR-0011), and auto-merge was cut by
  "Stage orchestration".
- **Where the evidence lives,** so that the history and audit of a Gate can still be read in
  one place.
- **Which Gate of the vertical slice** is passed from Jira in release 1.
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

Not decided here: what the reviewer sees in Jira ("Review issue in Jira"), and how a
transition travels and what is verified on the way ("Jira approval path and trust").

## Comments

**2026-12-05, from the scope redraw.**

- The redraw was ruled out of scope by "Jira mirror" the same day and then brought in by the
  developer. What that ticket noted still holds as a starting point: an App's review does not
  satisfy code owners (unverified), the issues must exist while pull requests are open, and
  the transport needs no app and no polling.
- Roles today (glossary): Architect, Security, DevOps, Product Manager, UI/UX, Tech Lead. The
  brief names no functional expert.
- Standing preferences that bear on it: reviewers use only native gestures (ADR-0007), which
  here means a plain Jira transition and no command typed in a comment; the product never
  polls; the sandbox costs nothing.
- In the sandbox one person holds every Role, so a Role is a request and not an enforced
  separation ("Gate loop walking skeleton"). "Add a reviewer without a GitHub account to the
  Jira site" adds a second person on the Jira side only.

**2026-12-05, from "Guardrails and audit".**

- Actions retention is now 90 days in the baseline and the organization (it was 3), because
  check runs follow it. A required check from a gate App survives a Gate that stays open up to
  90 days (ADR-0012).
- The required approval count and the CODEOWNERS lines belong to the baseline and the approval
  matrix in `product.yaml`, which "A gate result on GitHub without a reviewer account" would
  change.
