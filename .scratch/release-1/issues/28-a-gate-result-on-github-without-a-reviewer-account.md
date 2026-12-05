# A gate result on GitHub without a reviewer account

Map: [Release 1 map](../map.md)
Type: research
Status: open

## Question

What can stand on a pull request for the approval of a person who has no GitHub account, so
that the ruleset still blocks the merge until that approval is given?

Today every Gate is a code-owner review enforced by generated CODEOWNERS and rulesets
(ADR-0001, ADR-0010). "Jira mirror" noted that an App's review does not satisfy code owners,
so a status check would have to replace the code-owner review on the paths a Jira reviewer
owns. That was not checked. Find out, from primary sources, for public repositories of a free
organization and for GitHub Enterprise Cloud:

- **A review by an App.**
  - Whether an approving review submitted by a GitHub App counts toward the required number
    of approvals, toward code-owner review, and toward the `required_reviewers` rule.
  - Whether an App or a bot account can be named in CODEOWNERS or in that rule.
  - Whether a "Request changes" review submitted by an App fires `pull_request_review`,
    blocks the merge, and how it is dismissed after a revision.
- **A required status check.**
  - Whether a ruleset can bind a required check to one App, so that nothing else can report
    it.
  - Commit status against check run for this use: who may create each, and what a reader of
    the pull request sees (summary, details link).
  - That the check belongs to the head commit, so a new commit leaves the pull request
    without it.
  - Whether a required check can apply to some paths only. If not, what the usual way is to
    require it for every pull request and pass it when no path of a Jira reviewer is touched.
- **Mixed ownership.** Whether code-owner review can be required on some paths and left out
  on others in one repository, so that a path owned by a Jira reviewer is gated by the check
  while other paths keep reviews, and an Artifact owned by several Roles can need both.
- **Who merges.**
  - Whether the App can merge a pull request once the rules pass, and whether it can enable
    auto-merge.
  - The actor of the resulting `push` to `main` in each case. The actor guard skips events
    made by an App (ADR-0007, ADR-0011), so a merge by the App would start no next work.
  - How the merge's rule suite records it (`pass` or `bypass`).
- **Other mechanisms.** Whether anything else is a gate that an outside system can release
  without a GitHub user: custom deployment protection rules, environments, merge queue.
- **The record.** What stays on the pull request and in the audit log for each option, since
  ADR-0001 chose one gate so that approval, history and audit live in one place.
- **Plans.** What differs between a free organization's public repositories and GitHub
  Enterprise Cloud.

Answer with the options that work at no cost, each with what it does to CODEOWNERS and
rulesets. Mark what was read but not run as **unverified**.

## Comments

**2026-12-05, from the scope redraw.**

- The developer brought approvals from Jira into release 1 on 2026-12-05. "Gate with Jira
  approvals" waits on this ticket.
- Known from "Gate loop walking skeleton": one approval by a person is recorded on behalf of
  several code-owner teams, merges that pass the rules show `pass` in the rule suite, and
  pull requests, pushes and comments made with the App token start workflows.
- Auto-merge was cut by "Stage orchestration". Bringing it back needs a guard that accepts a
  merge made by the App and checks the approval, not the actor.
