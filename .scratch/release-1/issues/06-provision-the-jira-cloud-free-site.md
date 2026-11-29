# Provision the Jira Cloud Free site

Map: [Release 1 map](../map.md)
Type: task
Status: open

## Question

Create the Jira site that stands in for the company's Jira Cloud. Human-in-the-loop: the
developer signs up, guided by a checklist. See `docs/research/2026-11-29-sandbox-jira-free.md`.

1. Create a Jira Cloud Free site. The site URL cannot be changed later.
2. Create a company-managed project from the Scrum template, and add one required custom field
   to imitate enterprise rules. If Free does not allow company-managed projects, record that
   and create a team-managed one.
3. Create an API token and note where it is stored.
4. Check whether a plain script can find an issue by an entity property through JQL, without a
   Forge or Connect app.

The answer records the site URL, cloud ID, project key, issue type IDs, custom field IDs, and
the outcome of the two checks.
