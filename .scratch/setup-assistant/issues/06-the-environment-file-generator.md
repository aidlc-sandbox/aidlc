# The environment file generator

Map: [Setup assistant map](../map.md)
Type: grilling
Status: open
Blocked by: 04, 05

## Question

How does an environment file come to exist for a new environment? Today a person copies
`corporate.yaml` and fills its `null`s by hand, and `jira-site.ts apply` records the ids it
creates.

Say first whether it is needed, what it costs for good and what happens without it. Then
decide:

- **Asked or read.** The research found that most values can be read from the live
  environment: the teams, the Apps' slugs, the cloud id, the issue types' ids, a project's
  required fields and their allowed values, the account ids. Which values a person is asked
  for, which are read and recorded, and which are chosen from a list the assistant reads.
- **Before or after.** Whether the file is written first and the environment made to match it
  (the file is the single source, ADR-0010), or drafted from an environment that partly
  exists, as in a company whose organization and Jira project are already there.
- **Pins.** Where the versions' pins and the Reference tag of a new file come from.
- **Profiles.** How [The trial profile](04-the-trial-profile.md) and the corporate one differ
  in what is asked.
- **Where it is written and by whom:** a commit in the home repository, by which owner.
