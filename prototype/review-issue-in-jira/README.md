# Prototype: Review issue in Jira

Throwaway. Answers "Review issue in Jira" (`.scratch/release-1/issues/32-review-issue-in-jira.md`):
what a reviewer with no GitHub account sees in Jira when a Planning pull request waits for them.

- `sample/` is a made-up Planning pull request of the Depreciation bounded context: the Plan,
  five epics and the pull request body (summary, Open questions, Agent record).
- `create-variants.mjs` creates three variants of the review issue on the sandbox project
  `AIDLC`, assigned to "Functional Expert (sandbox)" and labelled `aidlc-prototype-32`:
  - **A inline**: one Task; the epics and the Plan in collapsible `expand` sections of the
    description (ADF).
  - **B attachments**: one Task with a short description; the Plan and each epic as a PDF
    rendered from the Markdown by headless Chrome.
  - **C sub-tasks**: one Task with the Plan inline; each epic a Sub-task, so remarks can be
    made per epic.
- `cleanup.mjs` deletes them.

Run with Node 22 or later: `node prototype/review-issue-in-jira/create-variants.mjs [A B C]`.
It reads the Jira token from `~/.config/aidlc-sandbox/jira.env`.
