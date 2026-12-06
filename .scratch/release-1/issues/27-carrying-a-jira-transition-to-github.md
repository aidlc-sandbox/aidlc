# Carrying a Jira transition to GitHub

Map: [Release 1 map](../map.md)
Type: research
Status: resolved

## Question

How can the transition of a Jira issue start a GitHub workflow with no polling, no paid plan
and no app to build, and what can the workflow then read back from Jira about it?

The sandbox Jira site is `aidlc-sandbox.atlassian.net` on Free, with a company-managed
project and roles frozen since the downgrade ("Provision the Jira Cloud Free site"). "Jira
mirror" named Jira Automation as the likely transport (a "work item transitioned" rule with
"Send web request" to GitHub's `repository_dispatch`) and left its numbers unverified. Find
out, from primary sources:

- **Automation on Free.**
  - Whether the trigger and the "Send web request" action are available there.
  - How the monthly allowance is counted. `docs/research/2026-11-29-sandbox-jira-free.md`
    read "150 automation steps per subscription per month" and a separate row of 100
    executions.
  - What one rule with a trigger, a condition and a web request consumes per transition.
  - What happens when the allowance is used up: whether the rule is skipped silently, and who
    is told.
  - Which permission editing rules needs, and whether a Free site with frozen roles still
    gives it to the site's creator.
- **What a rule can send.**
  - Custom headers, and whether an `Authorization` value can be hidden from other users of
    the site.
  - A JSON body with smart values: issue key, labels, the status before and after, the
    account that made the transition, and the comment entered with it.
  - Whether a failed web request is retried, and where the failure shows.
- **Comment on a transition.** Whether a company-managed workflow on Free can require a
  comment on one transition (a transition screen, a validator), and how a comment made during
  a transition appears over REST, so that it can be matched to the transition.
- **Reading it back.** What `GET /rest/api/3/issue/{key}?expand=changelog` gives for a
  transition: the author's `accountId`, the time, the statuses. Whether the existing scoped
  token (`read:jira-work`, `write:jira-work`) is enough. Whether `accountId` is stable, and
  what else identifies the person.
- **Who may make a transition.** Whether a workflow condition can limit a transition to a
  group or a project role on Free, where "every user is an admin" and roles cannot be edited.
- **Other transports.**
  - Jira's own webhooks, and whether they can carry the header GitHub's API needs.
  - A Forge app at no cost.
  - Any Marketplace app that turns a Jira transition into a pull request approval or a commit
    status. "Jira mirror" knew none and marked it unverified.
  - Confirm that GitHub for Atlassian works only from GitHub to Jira.
- **The GitHub end of the call.**
  - The smallest credential that can call `repository_dispatch` or `workflow_dispatch` on one
    repository of an organization on GitHub Free: the fine-grained token permission each
    needs, its longest lifetime, and whether an organization can require approval of such
    tokens.
  - Whether a GitHub App can be used from a Jira rule at all, given that installation tokens
    last an hour.
  - Which actor the started run has.
- **Rules as configuration.** Whether Automation rules can be created, exported or imported
  through an API or a file, or only by hand in the UI.
- **The corporate environment.** The Automation allowance on Standard, Premium and
  Enterprise, and whether administrators can restrict where "Send web request" may call.

Answer with the cheapest working transport and its limits on Free, or a clear "not possible
at no cost" with the reason. Mark what was read but not run as **unverified**; no account is
created and no rule is built here ("Jira approval walking skeleton" runs it).

## Comments

**2026-12-05, from the scope redraw.**

- The developer brought approvals from Jira into release 1 on 2026-12-05. "Gate with Jira
  approvals" and "Jira approval path and trust" wait on this ticket.
- The product never polls. A transport that scans Jira on a schedule is not an answer.
- The sandbox must cost nothing: free plans only, and nothing that starts a paid trial.

**2026-12-06, from the consistency review.**

- Superseded by [Jira approval path and trust](33-jira-approval-path-and-trust.md) (ADR-0015):
  the rule's token is the Proxy reviewer's machine account's, with Actions write on the home
  repository only. That account, not the developer, is the actor of the started run.
- Superseded by [Review issue in Jira](32-review-issue-in-jira.md), which verified both on
  Free: the validator "Validate a field" requires the comment of a transition, and the
  condition "Restrict who can move a work item" limits a transition to a group.

## Answer

It works at no cost, with one Jira Automation rule and no app. On Free it stops silently after
about 75 approvals or rejections a month. Nothing was run: every finding is **unverified** in
this ticket's sense, read in Atlassian and GitHub documentation, and some are **inferred**
where no source states them.

Full findings and sources are on the branch `research/carrying-a-jira-transition-to-github`,
commit `58d7974`, never merged:

    git show research/carrying-a-jira-transition-to-github:docs/research/2026-12-05-carrying-a-jira-transition-to-github.md

**The cheapest transport**

- A rule on the `AIDLC` project: trigger "Work item transitioned", limited to the approve and
  reject statuses.
- Its action "Send web request" calls GitHub's `workflow_dispatch` for one workflow of the home
  repository.
- The credential is a hidden `Authorization: Bearer` header holding a fine-grained token for
  that one repository with only **Actions: write**. `repository_dispatch` would need Contents
  write.
- The workflow trusts nothing the rule sends. It reads the transition back from
  `/rest/api/3/issue/{key}/changelog` with the existing `read:jira-work` token:
  - the author's `accountId`, which cannot change;
  - the time;
  - the status `from` and `to`.

  `expand=changelog` returns only recent entries.

**Limits on Free**

- **Allowance:** 150 automation steps a month. Atlassian's pages conflict on whether the
  allowance is per subscription or per user. A trigger, a condition and an action cost 3 steps.
  A run that stops before an action costs none since 2026-11-05. So one approval or rejection
  costs about 2 steps.
- **At the limit,** rules stop until the monthly reset. Transitions made meanwhile are never
  replayed, and only organization and billing admins are told.
- **Failed calls:** no retry of a failed call to GitHub is documented. Atlassian retries only
  its own temporary errors.
- **The hidden token** cannot be read back, but anyone who can edit the rule (the project
  admins of `AIDLC`) can change the URL it is sent to. Restricting where "Send web request" may
  call is Enterprise only.
- **Actor:** the token is the developer's, so `github.actor` of the started run is the
  developer, who also gets its notifications. That differs from the mirror's dispatches, which
  the App makes.
- **Permissions:** rules on one project need Administer spaces, which the developer still has.
  Global rules and rule import and export need Administer Jira, which "Provision the Jira Cloud
  Free site" did not record.

**Other findings**

- **The comment of a transition.**
  - A transition screen can be shown and validated, but no validator that requires the comment
    is documented.
  - A required custom field on the transition screen works with documented parts. That it
    lands in the same changelog entry is inferred.
  - Over REST a comment has no link to its transition. It can be matched only by author and
    time (inferred).
  - The docs contradict each other on whether the rule's body can carry the comment. A
    separate "commented" rule costs 2 more steps.
- **Who may transition.**
  - The workflow rule "Restrict who can move a work item" limits a transition to groups.
    Unverified on Free, where project roles are frozen.
  - Anyone who can edit the workflow can remove it, so the GitHub workflow must still check
    the changelog author against the Approval matrix.
- **Other transports.**
  - Jira webhooks carry no custom header, so they cannot call GitHub's API.
  - A Forge app costs nothing within its allowance, but it is an app to build.
  - No Marketplace app turns a transition into an approval or a check.
  - GitHub for Atlassian only links GitHub to Jira.
  - A Jira rule cannot sign a GitHub App's JWT (inferred).
- **A native "Approve pull request" action** exists among Automation's GitHub Cloud actions.
  Every approval it gives carries the developer's GitHub identity, whoever moved the issue. The
  docs show it on Jira Service Management; it is unverified on a Free software project.
- **Rules as configuration.** The Automation rule management REST API is generally available,
  with JSON import and export for global admins. A hidden value is lost on export, so the token
  is typed in by hand after every import. Whether the existing scoped token can call that API
  is unverified.
- **To check, read-only:** that the automation steps meter of the sandbox site cannot bill,
  since Atlassian started billing for automation on 2026-12-03 (inferred). The site has no
  payment method.

**Portability:** the corporate Jira gives 400 steps per user a month on Standard, 750 on Premium
and 1,000 on Enterprise, pooled. Only Enterprise can restrict where "Send web request" calls.
The fine-grained token lasts at most 366 days, and the organization can require approval of
such tokens; tokens of organization owners are approved automatically.
