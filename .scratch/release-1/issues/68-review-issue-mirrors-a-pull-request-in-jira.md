# 68: Review issue mirrors a pull request in Jira

**What to build:** the Functional Expert, with no GitHub account, gets a Review issue in Jira for each pull request whose Gate has a holder there, and never needs to open a repository. The `review` workflow in the home repository, woken by the stubs' repository dispatches (opened or ready, push, review, the App's "Work item stopped" comment, closed) and by a dispatch by hand, runs one reconciliation per pull request: `resolve` (`jira`) pairs the issue and the pull request by label and ends when no owner has holders in Jira; `render` (no environment) produces one PDF per Artifact named `<id>_<commit>.pdf` with a Markdown library and headless Chrome, a design proposal's PDF embedding its PNGs; `issue` (`jira`) creates or updates the issue per the event table. The issue carries labels `aidlc-pr-<repository>-<number>` and `aidlc-run-<code>`, is assigned to the holder with the product's account as reporter, has the summary `Review: <code> <Stage>, <what it carries>`, an info panel (what to decide, as which Role, for which commit, how to answer, to expect a confirmation), a table of Artifacts, the Agent's summary and Open questions. See the spec, user stories 42–44, 49–51, 58; section "Jira: Review issues and the `review` workflow"; ADR-0014, ADR-0015. Prior art: `prototype/review-issue-in-jira`.

**Blocked by:** 50, 67

**Status:** resolved

- [x] Opening the Plan pull request creates a Review issue assigned to "Functional Expert (sandbox)" with the epics' PDFs; Jira's own email notifies the holder
- [x] A push replaces the PDFs and description, posts the Agent's reply and moves the issue Back to review
- [x] Reviews by the other owner on GitHub and "Work item stopped" become comments; closed brings a comment then Merge or Close
- [x] Every event runs one full reconciliation of that pull request (a lost event is recovered by the next)
- [x] The core that computes the writes for each event is tested at its core; the issue never links the mirror's issues

## Comments

Resolved by pull request #45 (merged 2026-12-09). The `jira` environment of the home
repository was created (deployment branch `main` only) with `JIRA_API_TOKEN` and `JIRA_EMAIL`,
the scripts' token, which expires 2027-11-30. Checked live in the sandbox:

- **By hand.** `review.yml` dispatched by the operator for `depreciation#1` (merged, no issue):
  `guard`, `resolve`, `read` and `issue` green, `render` skipped, nothing written.
- **Opened.** A probe pull request, `depreciation#12` on `aidlc/stories/DEP-E02` (the Plan and
  DEP-E02 changed, opened by the developer), was sent to `review` by the stub's dispatch and
  created AIDLC-14 "Review: DEP Stories, the Plan and 1 epic". Assignee Functional Expert
  (sandbox), reporter the product's account, labels `aidlc-pr-depreciation-12` and
  `aidlc-run-DEP`, `DEP-PLAN_6f927c6.pdf` and `DEP-E02_6f927c6.pdf`, property `aidlc-review`.
  The description's panel, table, Agent's summary and Open questions showed as meant in the
  browser. The Functional Expert received Jira's email "[JIRA] Aggiornamenti per AIDLC-14"
  (creation and attachments in one, a few minutes after).
- **The rule's success path.** The Functional Expert's Approve ran the rule: GitHub accepted
  the dispatch and `review` ran with `aidlc-proxy-reviewer` as actor and triggering actor,
  paired AIDLC-14 with `#12` by its label and wrote nothing, the issue being in line.
- **Push.** A second commit by hand (`44e801f`): new PDFs attached, the description rewritten
  at the new commit, the `6f927c6` PDFs removed, Approved moved Back to review (changelog, all
  by the product's account).
- **Review.** A Comment review by the developer became the comment "fabio-vitali, as the
  operator and Product Manager, commented on the proposal on GitHub, at commit 44e801f." with
  its text. (GitHub refuses an approval of one's own pull request.)
- **Closed.** Closing `#12` without a merge brought the comment and Close; the stub's run
  started no evaluation and no Revision. The branch was deleted.
- **Not live.** A Revision's reply and "Work item stopped" are posted by the agent App, whose
  key is not on the developer's machine, and making one for real would run an Agent. They are
  tested at the core, and the comments the core computes from the real reviews and Revision
  reply of `depreciation#1` read correctly (no link, no Agent record). The merged path
  (comment, then Merge) is tested at the core only: merging a probe would write `main` of
  the Delivery repository.
- **Checks.** `npm run typecheck`, `npm test` (531 pass), `npm run check`; `test` green on #45.

Departures from the spec, recorded in `docs/how-it-works/jira.md`: the pull request is read in
a job `read` in the `agent` environment with the agent App's read-only token, because the
`jira` environment holds no GitHub credential; so `read`, not `resolve`, ends the run when no
owner has holders in Jira. A Revision's reply now wakes `review` too (`stub-dispatches.ts`),
and the adapter rewrites the body before posting the reply, since the reply comes after the
push. Chrome prints with `--no-sandbox` and a profile of its own; the page's Content Security
Policy forbids scripts (`--blink-settings=scriptEnabled=false` stops Chrome from printing).

For 69: `record` goes between `read` and `render`, in the same queue per pull request; the
snapshot `read` hands on already has the reviews. The Request changes live test there is
where a Revision's reply reaches the Review issue live for the first time.
