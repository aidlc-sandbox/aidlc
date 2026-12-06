# Reviewer experience on GitHub

Map: [Release 1 map](../map.md)
Type: prototype
Status: open

## Question

What does the holder of each Role see when a pull request of the product arrives on GitHub,
and how do they ask for changes so that the Agent understands?

It drives the **First-pass approval** rate. Build a sample pull request for each kind (a
Planning pull request with two owners, a Design pull request with rendered screens, a Code
pull request that starts as a red draft) in a scratch repository, and let the developer react
to it as each Role. Decide:

- **The pull request body.** Its sections and their order: the summary, what each owning Role
  should check, the "Open questions", the Agent record.
- **Asking for changes.** What the body tells a reviewer about review comments, line comments
  and answers to Open questions, so that a "Request changes" review is enough for a Revision.
- **The Revision's reply comment.** What it says about who asked for what, what changed and
  what did not.
- **The "Work item stopped" comment** and a red draft: what a reviewer is told to do.
- **A Jira decision seen from GitHub.** How the Proxy reviewer's review reads to the other
  owners.
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

## Comments

**2026-12-06, graduated from the map's "Not yet specified".** Known so far:

- The reviewer uses only ordinary GitHub reviews (ADR-0007).
- Every Agent lists its marked assumptions under "Open questions" in the pull request body,
  and the reviewer answers them with review comments ("Methodology source for stage skills").
- For UI/UX, "Design proposal form" puts rendered screens inline in `design.md`. Change
  requests are line comments on a state's row or image.
- Every pull request body and Revision reply carries the Agent record (ADR-0012). On the
  `gh-aw` adapter it is shorter and links the run (ADR-0013).
- A stopped Work item gets a "Work item stopped" comment of the App with its cause and the
  ways on ("When an agent cannot converge").
- A red draft is revised by a "Request changes" review on the draft, and each Revision's
  reply comment carries the product SHA it ran on ("Stage orchestration").
- The reviewers in Jira are settled by "Review issue in Jira". This ticket is the GitHub half.

**2026-12-06, from "Jira approval path and trust".**

- The Proxy reviewer's review body is the record of a Jira decision: who decided, as which
  Role, on which issue, when and for which commit. It also carries every comment the holder
  wrote since the issue last waited for review, as plain text, for an approval too. Images
  are left out, with a line that says how many.
- The Review issue repeats each GitHub review as a comment, so what a reviewer writes on
  GitHub is read in Jira by someone who cannot open the pull request.
