# Jira in the assistant

Map: [Setup assistant map](../map.md)
Type: grilling
Status: open
Blocked by: 03, 04, 05

## Question

What does the assistant do on Jira beyond what `jira-site.ts` already applies?
[What Jira's API allows](02-what-jiras-api-allows.md) found that the project, the ids and the
rule's structure have an API, and that the site, every token and the rule's hidden header do
not.

Say first whether it is needed, what it costs for good and what happens without it. Then
decide:

- **The project:** created by the script, or required to exist.
- **The Automation rule.** By hand from the guide as today, or created by a script. The
  Automation REST API takes only an administrator's unscoped personal token, which no workflow
  may hold; the hidden header is typed by a person either way. This takes up, or leaves, the
  Cut "The Automation rule imported from a file".
- **`jira.automation-rule`.** Whether the Preflight's command, run by the administrator with
  that token, reads the rule instead of answering `check by hand`, and what it may never print.
- **The administrator's token:** scoped as today, or unscoped for the one sitting, and what
  the revocation after 90 days without a call (from 2027-03-01) changes.
- **Whether any of it is built now.** If
  [The trial profile](04-the-trial-profile.md) leaves Jira out, the Jira side serves only the
  company, on a plan the sandbox does not have.
