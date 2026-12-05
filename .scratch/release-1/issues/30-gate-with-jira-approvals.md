# Gate with Jira approvals

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved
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

## Answer

The Gate stays a pull request review. A holder of a Role who has no GitHub account decides in
Jira, and a **Proxy reviewer**, an automated GitHub account in the Role's team, records the
decision on the pull request as an ordinary review. Decided with the developer on 2026-12-05;
nothing here was run. Recorded in
[ADR-0014](../../../docs/adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md),
which amends ADR-0001. The glossary's **Gate** and **Role** change and **Proxy reviewer** is
new. **Jira mirror** stands as written: the mirror is still never a source of approval, and
the issue a holder decides on is a different thing, named by "Review issue in Jira".

**Who**

- **Functional Expert** is a seventh Role. It answers for "the epics say what the
  specification says".
- It owns `/docs/epics/` together with the Product Manager, and both must approve, as the
  three Roles of an architecture decision do. The Plan and the stories stay with the Product
  Manager alone. No Stage is added (ADR-0005 stands).
- The delivery repository's approval matrix line becomes `docs/epics/` →
  `product-manager`, `functional-expert`, with a `required_reviewers` rule for each team. This
  replaces that line of the ownership table in "Artifact layout, ownership and traceability".
- Deciding in Jira is a fact about a person, not about a Role. The approval matrix is the same
  in every environment. The environment says who holds a Role and with which account: a
  GitHub team, and now Jira accounts too. Where that mapping lives is for "Jira approval path
  and trust".

**One way or two**

- Two. A holder with a GitHub account reviews the pull request as today. One approval from
  either way passes the Role's part of the Gate, as one member of a team does today.

**What stands for the approval**

- An ordinary review by the Proxy reviewer, option 2 of "A gate result on GitHub without a
  reviewer account". CODEOWNERS, the rulesets and their generator (ADR-0010) keep their shape:
  the only new things are one Role, one team and one account in it.
- The required check of a gate App was rejected. It is the fallback if the company refuses
  machine accounts; the ADR says what would change.
- One approval satisfies every team its author is in ("Gate loop walking skeleton"), so a
  Proxy reviewer is a member of exactly one Role's team.

**What an approval is bound to**

- The head commit that the issue in Jira showed when the holder decided. If the head has moved
  since, nothing is recorded on the pull request and the issue goes back to waiting.
- After a Revision the Proxy reviewer's approval lapses like any other, and the holder
  approves again. This needs "dismiss stale approvals" in the baseline of every kind of
  repository, which the research found on.

**What a rejection is**

- A "Request changes" review by the Proxy reviewer, with the holder's comment as its body. A
  Revision starts as it does today (ADR-0007). The actor guard has to admit the Proxy
  reviewer's login; how is for "Jira approval path and trust".
- The comment is required. A rejection without one records nothing, and the issue goes back to
  waiting with the reason.
- Jira gives one text for the whole Work item. It has no line comments.

**Who merges**

- A person with a GitHub account, as today. The Proxy reviewer never merges. On the Planning
  pull request the Product Manager merges once both approvals are there; GitHub's own
  notification of the Proxy reviewer's review tells them.

**Where the evidence lives**

- On the pull request only. The body of the Proxy reviewer's review says who decided (Jira
  display name and `accountId`), as which Role, on which issue with its link, when, for which
  commit, and for a rejection the comment as written. No email address is ever written.
- Jira's changelog is where the workflow reads those facts, not a second record. The product
  stores nothing else (ADR-0011).

**Self-contained in Jira**

- What a holder decides on in Jira carries the Artifact's content itself, as attachments or
  in the issue. It never depends on a link to a repository: a holder with no GitHub account
  cannot be assumed to open one, and corporate repositories are private. This binds "Review
  issue in Jira".

**The Gate of the vertical slice**

- Planning. The developer approves on GitHub as Product Manager, and the account "Functional
  Expert (sandbox)" approves the epics from Jira.

**The sandbox, with one person**

- The developer plays the Functional Expert with the second Jira account. The team
  `functional-expert` holds only the Proxy reviewer, so the slice really proves that the merge
  waits for Jira.
- If the path from Jira is broken or the Automation allowance is used up, the developer adds
  themselves to the team, one gesture of an organization owner, and approves on GitHub.
  Nothing on the Jira side can stop the project.
- The developer has no machine account yet. "Create the Proxy reviewer account" makes it.

**Cut for speed** (in the [register of cuts](../cuts.md))

- Only the Functional Expert decides from Jira, and only at Planning.
- No merge from Jira.
- No line comments from Jira.
- One Role from Jira in the sandbox, which follows from the one free machine account.

**Left to other tickets**

- "Review issue in Jira": the self-contained issue for a Planning pull request, which carries
  the Plan and every epic of the bounded context.
- "Jira approval path and trust": the Proxy reviewer's credential, the check of the head
  commit, the mapping from a Jira account to a Role, and the actor guard.
- "Jira approval walking skeleton": that the Proxy reviewer's reviews satisfy the Functional
  Expert rule, that its "Request changes" starts a Revision, and that its approval lapses on
  a push.

**Portability:** the company needs one machine account per Role that has holders in Jira, a
paid seat each. Under Enterprise Managed Users the account comes from the identity provider
(unverified). If machine accounts are refused, the fallback is the gate App's required check.
The approval matrix and the Jira side do not change.
