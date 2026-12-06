# 51: Revisions from "Request changes"

**What to build:** the Gate loop's second half. A "Request changes" review with one line of text, plus line comments, starts exactly one Revision through the `revise` job. Reviews arriving close together are folded into one Revision (concurrency per pull request, `cancel-in-progress: false`). The Revision reads every review, line comment and comment newer than the Agent's last commit; it ends without running the Agent when nothing is newer. It pushes the new commit, which dismisses approvals; posts a reply ("Revision n of `revision_limit`", for whose review and as which Role, one "You asked / Done / Where" table per review, "Not changed", "Open questions left", the dismissal note, the collapsed Agent record, commit and product SHA); and rewrites the body to the current state with answered questions marked "Decided by". Comments and "Comment" reviews start nothing. At `revision_limit` the job runs no Agent and answers each new "Request changes" with the comment. `revise` admits the operator, and the Proxy reviewer for `pull_request_review` only. See the spec, user stories 26–32, 34, 102; sections "Orchestration" (Revisions), "Pull request body and comments"; ADR-0001.

**Blocked by:** 50

**Status:** ready-for-agent

- [ ] On the Plan pull request, one "Request changes" starts one Revision that answers it; a plain comment starts nothing but is read by the next Revision
- [ ] Two reviews in quick succession produce one Revision answering both
- [ ] Approve accepts every unanswered assumption with no extra gesture; the merge stays a manual gesture
- [ ] The pushed Revision dismisses existing approvals
- [ ] Revision count read from state (App reply comments); at the limit no Agent runs
- [ ] The "`head.ref` in review events" unverified item is settled and recorded here
- [ ] Product documentation: the "gate" page "What happens at a Gate" from the reviewer's side, and the Revision sequence (diagram 3)
