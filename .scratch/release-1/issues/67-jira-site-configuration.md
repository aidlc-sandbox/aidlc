# 67: Jira site configuration

**What to build:** the Jira side of the Gate, set up on the Jira Cloud Free site. A product script needing Administer Jira, starting from the prototype's setup script, creates: the issue type `Review` with its own workflow (Waiting for review in To Do; Approved and Changes requested in In Progress; Merged and Closed in Done); the transitions Approve and Request changes, limited to the group `aidlc-functional-expert`, with a validator requiring a comment on Request changes; Back to review, Merge and Close, limited to the group `aidlc-product` holding the product's Jira account; the transition screen and the groups. The Automation rule ("Work item transitioned" into Approved or Changes requested, for `Review`, then "Send web request" to `workflow_dispatch` of `review` with only the issue key, owner the operator, "Notify on error") and its token are made by hand from a checklist ending with a live test of Jira's error email. See the spec, section "Jira: Review issues and the `review` workflow"; ADR-0014, ADR-0015. Prior art: `prototype/review-issue-in-jira`.

**Blocked by:** 44

**Status:** resolved

- [x] The script is idempotent and reads ids and the project key from the environment file; its result is recorded in `sandbox.yaml`
- [x] Only `aidlc-functional-expert` can Approve or Request changes; Request changes without a comment is refused
- [x] The checklist exists next to the sandbox environment file; the hand-made steps (rule, hidden header with the Proxy reviewer's Actions-write token on the home repository) are done with the developer, one step at a time
- [x] The live test of the error email passes
- [x] Product documentation: the "jira" page started

## Comments

Resolved by pull request #44 (merged 2026-12-09). Checked live on the sandbox site:

- **Script.** The site already held the prototype's set-up. `plan` found one difference, the
  message of the comment validator; `apply` updated the workflow and recorded the ids in
  `sandbox.yaml` (screen, five statuses, five transitions, the two groups); `plan` again printed
  "Nothing to change." The groups' members already matched the file, which confirms
  `product_account_id` and the Functional Expert's account id.
- **Guards.** On the test Review issue AIDLC-13 the developer's scripts token is offered only
  Merge and Close, and Approve (`POST` transition 11) is refused with 400. The Functional Expert
  (sandbox), in the browser, chose Request changes with an empty comment: refused with "Write
  what has to change and which Artifact it is about. A request without a comment is not
  recorded."; with a comment the transition was recorded.
- **Proxy reviewer.** `aidlc-proxy-reviewer` got the role `write` on `aidlc-sandbox/aidlc`. Its
  fine-grained token `aidlc-jira-dispatch` (Actions read and write on `aidlc` only) was made in
  its own session (a first one made by mistake under the developer's account was deleted),
  approved by the organization (before: 403), and now answers 404 to a dispatch of the missing
  `review.yml`. It is in `.env` and in the rule's hidden header only. That a review with it is
  refused was not tried, because it would have meant posting a review on a real pull request;
  the checklist no longer claims it.
- **Rule.** "AIDLC Review decision to GitHub" made in the project's Automation as the
  checklist says, owner the developer, actor Automation for Jira, "E-mail flow owner every time
  this flow fails", enabled.
- **Error email.** The Functional Expert's Request changes with a comment on AIDLC-13 ran the
  rule: the audit log shows the trigger and the condition passed, and the web request failed
  with GitHub's 404 "Not Found" ("Some errors"). The developer received "Automation flow AIDLC
  Review decision to GitHub failed", naming the same audit log id. AIDLC-13 was then closed
  with Close (status Closed, id 6).
- **Checks.** `npm run typecheck`, `npm test` (505 pass), `npm run check`; `test` green on #44.

For 68 and 69: the rule sends only `inputs.issue` (the issue key) to `review.yml` on `main`;
the workflow must be named `review.yml` and declare that input. The success path (a 204 from
GitHub and the workflow running) is untested until `review` exists. Jira now calls rules
"flows" and the condition shows as "If issue type equals Review" in the builder and as "Work
item fields condition" in the audit log.
