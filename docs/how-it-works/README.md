# How Northwind AI-SDLC works

This is the Product documentation: how the Product works as built, written for the people who
build it and the people who run it. No Agent reads it. The sources stay elsewhere: the
[Product configuration](../../product/) says what runs and who approves what, the
[architecture decisions](../adr/) say why, and the [glossary](../../GLOSSARY.md) defines every
term. These pages explain the mechanism and link those sources; they never repeat a configured
value.

## Reading order

1. [Overview](overview.md): a Run, the five Stages, Artifacts, Roles, Gates and the Retrospective.
2. [The repositories of a Run](repositories.md): the four kinds of repository, starting a Run,
   stubs and their repository dispatches.
3. [The Run and "next work"](run-and-next-work.md): what wakes an evaluation, what starts each
   Work item, choosing the Run scope, branches as claims, stopped Work items and the ways on.
4. [Who approves what in a new repository](ownership.md): CODEOWNERS and rulesets derived
   from the Approval matrix.
5. [The functional specification and its index](specification.md): the format contract, the
   Specification index and its freshness check.
6. [Artifact checks](artifact-checks.md): `covers` coverage, the Catalog consultation, the architecture decisions and manifest, the stories with their Tasks, the design proposals and the Retrospective.
7. [Agents and Runtimes](agents-and-runtimes.md): what an Agent is made of, and how the Claude
   Code adapter runs one and opens its pull request.
8. [What happens at a Gate](gate.md): the Gate loop, the pull request body and Revisions,
   from the reviewer's side.
9. [Jira](jira.md): what the Jira site holds for Review issues, the script that configures
   it and what is made by hand, the Review issue, the `review` workflow that keeps it in
   line with its pull request, how a holder's decision is recorded there, and the Jira mirror
   of approved epics, stories and Tasks.
10. [Gaps and Amendments](amendments.md): a Gap reported downstream, the Amendment it starts
    upstream, and the Revision after it.
11. [Guardrails and audit](guardrails-and-audit.md): what an Agent can reach, the path check
    and the Agent record.
12. [Measuring a Run](measuring.md): the run report, its five success criteria, the planted
    cases and Agent usage, computed from git and pull requests, and the evidence pack.
13. [The Retrospective](retrospective.md): the Work item that looks back on a finished Run, what
    its Agent reads and writes, and what happens to its Improvements.
14. [Testing](testing.md): how the Product itself is tested.
15. [The Preflight](preflight.md): the check of an environment's live settings, its catalog,
    its four outcomes, its command and its workflow.
16. [Reference](reference.md): every configured value (the Approval matrix, the baseline, the
    Agent definitions and both environments), generated from the Product configuration.

## Portability

The pages move with the home repository and render the same on GitHub Enterprise Cloud. Pages
that describe the sandbox as running are rewritten in the same pull request that changes the
Product for the corporate environment.
