# Reads of private repositories

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: open
Blocked by: 03

## Question

How does every job that reads another repository with the workflow's own token get a
read-only App token instead, and how much of it can the sandbox prove? The jobs are listed in
the Adoption guide, [GitHub](../../../docs/adoption/github.md) step 9, the home repository's
`test` included. On GitHub Free, private repositories have no environments, so a whole Run in
private repositories is not free; a repository that needs none (the Reference repository, for
example) could be made private for the proof. [Spend or not](03-spend-or-not.md) may buy
GitHub Team, which changes the proof.
