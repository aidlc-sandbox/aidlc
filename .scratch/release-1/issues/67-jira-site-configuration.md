# 67: Jira site configuration

**What to build:** the Jira side of the Gate, set up on the Jira Cloud Free site. A product script needing Administer Jira, starting from the prototype's setup script, creates: the issue type `Review` with its own workflow (Waiting for review in To Do; Approved and Changes requested in In Progress; Merged and Closed in Done); the transitions Approve and Request changes, limited to the group `aidlc-functional-expert`, with a validator requiring a comment on Request changes; Back to review, Merge and Close, limited to the group `aidlc-product` holding the product's Jira account; the transition screen and the groups. The Automation rule ("Work item transitioned" into Approved or Changes requested, for `Review`, then "Send web request" to `workflow_dispatch` of `review` with only the issue key, owner the operator, "Notify on error") and its token are made by hand from a checklist ending with a live test of Jira's error email. See the spec, section "Jira: Review issues and the `review` workflow"; ADR-0014, ADR-0015. Prior art: `prototype/review-issue-in-jira`.

**Blocked by:** 44

**Status:** ready-for-agent

- [ ] The script is idempotent and reads ids and the project key from the environment file; its result is recorded in `sandbox.yaml`
- [ ] Only `aidlc-functional-expert` can Approve or Request changes; Request changes without a comment is refused
- [ ] The checklist exists next to the sandbox environment file; the hand-made steps (rule, hidden header with the Proxy reviewer's Actions-write token on the home repository) are done with the developer, one step at a time
- [ ] The live test of the error email passes
- [ ] Product documentation: the "jira" page started
