# Reviewing a Northwind AI-SDLC pull request

PROTOTYPE: the shared guide that variant B links to instead of repeating it in every body.

An Agent opened the pull request. You review it as the Role that owns it, with ordinary GitHub
reviews only.

- **Request changes** starts one Revision. The Agent reads the review's own text and every line
  comment you add in that review.
- **Answer an Open question** with a line comment on the line its table links to: "yes", or
  what you want instead.
- **One point per comment**, on the line it is about. Say what you want, not only what is wrong.
- **Approve** when nothing is left to change. An Open question you do not answer stays as
  assumed.
- A **Comment** review, or a comment outside a review, starts nothing. The next Revision reads
  it.
- Each Revision answers with a comment that says what changed. A new commit dismisses earlier
  approvals.
- A Role that decides in Jira appears as a review by **aidlc-proxy-reviewer**.
