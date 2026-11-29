# Provision the GitHub sandbox

Map: [Release 1 map](../map.md)
Type: task
Status: open
Blocked by: 02

## Question

Set up the sandbox on GitHub so the walking skeleton can run. Human-in-the-loop: the developer
performs the account steps, guided by a checklist.

1. Choose the organization and repository names. The repository is public, and this repo's
   documents name Northwind Lending and its business; decide whether to keep or neutralize the name
   before the first push.
2. Create a free organization and a public repository in it; push this repository.
3. Create one team per role (Architect, Security, DevOps, Product Manager, Tech Lead) with the
   developer as member.
4. Give the agents an identity of their own: the Claude GitHub App or a custom GitHub App.
5. Run `claude setup-token` and store the result as the `CLAUDE_CODE_OAUTH_TOKEN` secret.
6. Apply the settings checklist from "Safe agent triggering in a public repository".

The answer records the organization and repository URLs, team slugs, the App's identity and
the secret names.
