# A dedicated repository for the call from Jira

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: open

## Question

What does the dedicated repository for the workflow that Jira's Automation rule calls hold,
and how is it proven in the sandbox? The register of cuts: a repository holding only a stub
that calls `review`, with the `gate` and `jira` secrets in its own environments and the
rule's token scoped to it, so that the token can no longer cancel runs or disable workflows of
the home repository. Decide its name and baseline, what moves from the home repository, the
change to the Jira rule on the Free site, and the pages and ADRs it amends (ADR-0014,
[Jira approval path and trust](../../release-1/issues/33-jira-approval-path-and-trust.md)).
