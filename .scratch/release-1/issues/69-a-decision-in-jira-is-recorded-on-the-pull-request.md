# 69: A decision in Jira is recorded on the pull request

**What to build:** a transition of a Review issue becomes a native review on the pull request by the Proxy reviewer (ADR-0014). The Automation rule's dispatch wakes `review`; the `record` job, alone in the `gate` environment, re-reads Jira and GitHub and runs the eight checks in order (type `Review` in the project; summary, description, labels and named PDFs last written by the product's account; the label names an open pull request of the agent App on an `aidlc/**` branch in a Run repository; the author of the last move is listed for a Role owning changed paths, by account id in the environment file and Jira group; the issue still in that status; the commit shown is the head; no review carries that changelog entry's id; a rejection has text). When all pass it submits the review with `commit_id` set to the commit shown and posts a confirmation comment; when check 7 fails it does nothing; otherwise it comments the reason and moves the issue Back to review. The review body: a bold line with decision, who, as which Role, the Review issue, the time and the commit, then the holder's comments since the issue last entered Waiting for review as a quote, a note on images left out and the changelog entry's id; never an email address. See the spec, user stories 45–48, 52–57, 59; sections "Jira: Review issues and the `review` workflow" (eight checks, actor guards); ADR-0014, ADR-0015.

**Blocked by:** 51, 68

**Status:** ready-for-agent

- [ ] Each of the eight checks and the comment gathering are tested at the core
- [ ] Approving the epics' Review issue in Jira records an approval on the Plan pull request, and the merge waits for it because `functional-expert` holds only the Proxy reviewer
- [ ] "Request changes" from Jira, with its comment, starts one Revision; the Revision reaches the issue as in ticket 68
- [ ] A decision on a superseded commit records nothing and sends the issue back with the reason
- [ ] Actor guards: `review` admits the agent App for repository dispatches and the Proxy reviewer or operator for workflow dispatches; no other home workflow admits the Proxy reviewer; the Proxy reviewer's token is used by `record` only
- [ ] The operator can join `functional-expert` and approve on GitHub when the Jira path is broken
- [ ] The "machine account as `actor` of the rule's dispatch", "changelog naming the author of label and attachment changes" and "approval with an outdated `commit_id`" unverified items are settled and recorded here
- [ ] Product documentation: the "jira" page and the Jira path sequence (diagram 5)
