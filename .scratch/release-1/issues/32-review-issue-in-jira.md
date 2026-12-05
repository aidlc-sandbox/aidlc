# Review issue in Jira

Map: [Release 1 map](../map.md)
Type: prototype
Status: open
Blocked by: 27, 29, 30

## Question

What does a reviewer with no GitHub account see in Jira when a Work item waits for them, and
what do they do to approve or reject it?

Build one real example on the sandbox site, from an Artifact of the kind that "Gate with Jira
approvals" gives to a Jira reviewer, and look at it signed in as the second account of "Add a
reviewer without a GitHub account to the Jira site". React to it and decide:

- **Which issue stands for the open pull request.** A new issue per Work item, and of which
  type, or the Epic and Story issues of the Jira mirror, which today exist only after
  approval. How it relates to the mirrored issues once the pull request is merged.
- **What it holds, so that the reviewer needs nothing on GitHub.**
  - The Artifact's text. "Jira mirror" cut copying the body, because it needs a Markdown to
    ADF conversion; an attachment is the other form.
  - The Agent's summary and its "Open questions".
  - Rendered images, if a design proposal is reviewed this way.
  - Links. Sandbox repositories are public and readable without an account; corporate ones
    are private, so there a link shows the reviewer nothing.
- **The gesture.** The statuses and transitions (waiting for review, approved, changes
  requested), whether the comment is required on a rejection, who the assignee is, and how
  the reviewer learns that a review waits, using only what Jira sends by itself.
- **A Revision.** What the issue shows when the Agent has revised: back to waiting, what
  changed since the rejection, the Agent's reply.
- **The end.** What it shows after the merge, and when the pull request is closed without a
  merge or its Work item stops.
- **Which GitHub events write to Jira.** A pull request opened, made ready, revised and
  merged. The Jira mirror runs only after merges today, which kept it to approved work.
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

How a transition travels back and what is verified is for "Jira approval path and trust".

## Comments

**2026-12-05, from the scope redraw.**

- The Jira mirror writes only the summary, a one-line description, `parent`, its labels, the
  required field's default and the move to Done, and it never touches sprints, assignees or
  comments ("Jira mirror"). The label `aidlc-<id>` is its lookup key.
- A Planning pull request carries the Plan and all the epics together, and an Architecture
  one the decisions and contracts together ("Workflow stages and artifact flow"). Neither has
  a single issue in the mirror.
- For UI/UX, "Design proposal form" renders every state of a screen to PNG, inline in
  `design.md`.
- This is the Jira half of the map's "Reviewer experience" patch; the GitHub half stays in
  the fog.
- Free gives 2 GB of file storage and 100 emails a day for the whole site
  (`docs/research/2026-11-29-sandbox-jira-free.md`).

**2026-12-05, from "When an agent cannot converge".**

- A Work item is stopped when its last job failed or its pull request reached the revision
  limit (five). Waiting for a Role is not stopped.
- On GitHub a stopped Work item with a pull request carries a "Work item stopped" comment of
  the App, with the cause and the ways on; the limit reads as the App's revision replies equal
  to `revision_limit`. A failed proposal is a claimed branch with no pull request.
- Every way on is a GitHub gesture, so a Jira reviewer only needs to see that the Work item
  stopped and why, not to act on it.

**2026-12-05, from "Gate with Jira approvals".**

- The reviewer is the Role **Functional Expert**, who owns the epics together with the Product
  Manager. The example is a **Planning** pull request: the Plan and every epic of the bounded
  context in one Work item. The Functional Expert approves the epics; the Plan is context.
- **The issue must be self-contained.** It carries the Artifact's content itself, as
  attachments or in the issue, and never depends on a link to a repository. The developer set
  this as a requirement, so the "Links" bullet above is not an option for content, in the
  sandbox either.
- The issue shows which head commit it describes: a decision counts only for that commit, and
  after a Revision the issue goes back to waiting because the approval lapsed on GitHub.
- A rejection needs a comment; without one nothing is recorded and the issue goes back to
  waiting with the reason. Jira gives one text for the whole Work item, with no line comments,
  so the form has to let the reviewer say which epic a remark is about.
- The other owner works on GitHub. Decide what the issue shows of the Product Manager's
  review, and that a Revision asked by the Product Manager asks the Functional Expert again.
- Only this Role and this Gate get a review issue in release 1.
