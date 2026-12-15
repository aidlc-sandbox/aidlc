# What is applied on GitHub, and with whose token

Map: [Setup assistant map](../map.md)
Type: grilling
Status: open
Blocked by: 05

## Question

Which GitHub settings does the assistant apply, and which does it only guide?
[What GitHub's API allows](01-what-githubs-api-allows.md) found that one owner's token applies
every organization and repository setting the Product requires.

Say first whether it is needed, what it costs for good and what happens without it: a setup is
done once, and a company with segregated administrators may refuse to run a script with an
owner's token. Then decide:

- **What is applied:** the organization's settings, the teams, the home repository's variable,
  environments and branch policies, the Reference repository's copy and its tag ruleset.
- **For whom.** Whether applying is for every environment, or for the trial only, with the
  company guided step by step and checked by the Preflight.
- **The company's own tools.** A company may already manage its organization as code
  (Terraform's GitHub provider, an organization ruleset). Whether the assistant leaves that
  room: it shows what it would change, and the company applies it its own way.
- **Whose token, and how many sittings:** one owner's, or each owner's for their part, as the
  Preflight's owners divide the checks.
- **Secrets.** How a key or a token reaches an environment secret without passing through an
  output, a file or the assistant's own memory.
- **What it never does:** remove a member, a secret or a setting it did not create; write to
  an environment whose Preflight it was not asked to make green.
- **Where it runs:** a command on an owner's machine, as `jira-site.ts` and the Preflight's
  command are, or anything else.
