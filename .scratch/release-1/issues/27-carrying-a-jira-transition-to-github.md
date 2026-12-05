# Carrying a Jira transition to GitHub

Map: [Release 1 map](../map.md)
Type: research
Status: open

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
