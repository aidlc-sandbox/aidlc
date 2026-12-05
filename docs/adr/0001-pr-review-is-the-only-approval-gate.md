# PR review is the only approval gate

> Amended by ADR-0014 (2026-12-05): a holder of a Role may decide in Jira, and a Proxy
> reviewer records the decision as a pull request review. Functional Expert is a seventh Role
> and owns the epics with the Product Manager. The review stays the only Gate, and Jira still
> only mirrors approved work.

Every agent-proposed artifact (epics, planning, stories/tasks, ADRs, code) is approved only by
a GitHub Pull Request review from the owning role(s), enforced with CODEOWNERS and rulesets:
ADRs by Architect, Security and DevOps; planning, epics, stories and tasks by the Product
Manager; code by the Tech Lead. Jira Cloud is the task manager of record, but only mirrors
work after it is approved in GitHub. We chose one gate mechanism on the strategic platform
(GitHub Enterprise Cloud) over dual gating in Jira, so that approval, history and audit live
in one place.
