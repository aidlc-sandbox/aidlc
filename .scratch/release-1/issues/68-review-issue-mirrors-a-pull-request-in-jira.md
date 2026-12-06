# 68: Review issue mirrors a pull request in Jira

**What to build:** the Functional Expert, with no GitHub account, gets a Review issue in Jira for each pull request whose Gate has a holder there, and never needs to open a repository. The `review` workflow in the home repository, woken by the stubs' repository dispatches (opened or ready, push, review, the App's "Work item stopped" comment, closed) and by a dispatch by hand, runs one reconciliation per pull request: `resolve` (`jira`) pairs the issue and the pull request by label and ends when no owner has holders in Jira; `render` (no environment) produces one PDF per Artifact named `<id>_<commit>.pdf` with a Markdown library and headless Chrome, a design proposal's PDF embedding its PNGs; `issue` (`jira`) creates or updates the issue per the event table. The issue carries labels `aidlc-pr-<repository>-<number>` and `aidlc-run-<code>`, is assigned to the holder with the product's account as reporter, has the summary `Review: <code> <Stage>, <what it carries>`, an info panel (what to decide, as which Role, for which commit, how to answer, to expect a confirmation), a table of Artifacts, the Agent's summary and Open questions. See the spec, user stories 42–44, 49–51, 58; section "Jira: Review issues and the `review` workflow"; ADR-0014, ADR-0015. Prior art: `prototype/review-issue-in-jira`.

**Blocked by:** 50, 67

**Status:** ready-for-agent

- [ ] Opening the Plan pull request creates a Review issue assigned to "Functional Expert (sandbox)" with the epics' PDFs; Jira's own email notifies the holder
- [ ] A push replaces the PDFs and description, posts the Agent's reply and moves the issue Back to review
- [ ] Reviews by the other owner on GitHub and "Work item stopped" become comments; closed brings a comment then Merge or Close
- [ ] Every event runs one full reconciliation of that pull request (a lost event is recovered by the next)
- [ ] The core that computes the writes for each event is tested at its core; the issue never links the mirror's issues
