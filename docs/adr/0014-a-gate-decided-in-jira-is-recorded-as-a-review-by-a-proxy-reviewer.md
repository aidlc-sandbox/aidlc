---
status: accepted, amends ADR-0001
---

# A Gate decided in Jira is recorded as a review by a Proxy reviewer

Some holders of a Role have no GitHub account: the first is the functional expert, who judges
whether the epics say what the functional specification says. ADR-0001 made the pull request
review the only Gate so that approval, history and audit live in one place. We keep that. A
holder may now decide in Jira, and a Proxy reviewer, an automated GitHub account that is a
member of the Role's team, records the decision on the pull request as an ordinary review.
Jira is a second place where a decision is given. The pull request stays the only place where
a Gate is recorded and enforced.

- **Functional Expert** is a seventh Role. It owns the epics together with the Product
  Manager, and both must approve. The Plan and the stories stay with the Product Manager
  alone. The brief gives the epics to the Product Manager only; this adds to it.
- Deciding in Jira belongs to a person, not to a Role. The approval matrix does not change
  between environments. The environment says who holds a Role and with which account.
- A holder with a GitHub account can always review the pull request directly. One approval,
  given either way, passes the Role's part of the Gate.
- An approval becomes an approving review. A rejection becomes a "Request changes" review
  whose body is the holder's comment, so a Revision starts as it does for any review
  (ADR-0007). A rejection without a comment records nothing.
- A decision counts only for the head commit the holder saw. The baseline dismisses stale
  approvals, so after a Revision the Proxy reviewer's approval lapses like anyone's.
- The review's body is the record: who decided, as which Role, on which Jira issue, when, for
  which commit, and the comment. Jira's changelog is where those facts are read from, not a
  second record.
- A person with a GitHub account merges. The Proxy reviewer never does.
- What a holder decides on in Jira is self-contained. It carries the Artifact's content
  itself and never depends on a link to a repository, because such a holder cannot be assumed
  to open one.

## Considered options

- **A required check reported by a dedicated gate App**, as "A gate result on GitHub without a
  reviewer account" recommended. Rejected. The required approval count would drop to 0 in
  every repository, Jira-owned paths would lose their code owner, a rejection would need its
  own way to start a Revision, and a Role held on both sides would need the product to turn
  the check green on a GitHub review. A check also expires with the Actions retention and is
  absent from the audit log, so a comment would have to be the record. It costs no seat, and
  it is the fallback if the company refuses machine accounts: the generator of CODEOWNERS and
  rulesets and the job that records the result change; the Jira side and the transport do not.
- **Jira as a Gate of its own**, with its own history. Rejected for the reason ADR-0001 gave:
  a Gate would have to be read in two systems.
- **The functional expert as a person who holds Product Manager.** Rejected. Their approval
  alone would then pass the Plan and the stories, and the responsibility is a different one.
- **A sixth Stage for the epics before Planning**, owned by the Functional Expert alone.
  Rejected. How a bounded context is cut into epics is also a matter of scope and delivery,
  which the Product Manager judges, so both Roles approve the same Artifact.

## Consequences

- The review bears the Proxy reviewer's login. The person is named only in its body and in
  Jira's changelog.
- One approval satisfies every team its author is in, so a Proxy reviewer sits in exactly one
  Role's team. Each Role with holders in Jira needs its own account: a paid seat each in
  GitHub Enterprise Cloud, and only one Role in the sandbox, where the Terms allow one free
  machine account per person.
- A team that holds only a Proxy reviewer makes Jira the only way in for that Role. Adding a
  person to the team is the way out when the path from Jira is broken.
- Every Revision asks every owner again, the holder in Jira included, whoever asked for the
  change.
- The workflow that receives a decision from Jira holds a credential that can approve as a
  Role. What it verifies before it uses it is the whole trust of this path ("Jira approval
  path and trust").
