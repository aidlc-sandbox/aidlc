# Production adoption guide

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 39

## Question

What written guide does release 1 hand over so that Northwind Lending can take the product
from the sandbox to the corporate environment, and what does it contain?

The developer wants precise written instructions: a list of prerequisites, how to configure
Jira and GitHub, the workflow, the human Roles, and how to write the functional
specification, the Standards and the Catalog. Decide:

- **Boundary with Out of scope.** The map rules "Moving to the corporate environment" out of
  this effort. Whether the guide is only written in release 1 (from the Portability lines and
  what the slice verified) while the move itself stays out, or whether part of the move comes
  in.
- **Outline:** prerequisites (accounts, licences, Apps, tokens, runners), GitHub
  configuration (organization, teams per Role, Apps, environments, rulesets, the home,
  reference, delivery and target repositories), Jira configuration (project, issue types,
  workflow of `Review`, groups, Automation rule), the Runtime (`gh-aw` on Copilot, the
  checklist of ADR-0013), the people in each Role and what each does at its Gate, and how a
  Run is started and recovered.
- **Input formats.** How the functional specification is written to the format contract
  (ADR-0009), how Standards and their checks are written, how a Catalog entry and its index
  files are written, and how the Devkit is described. Whether these are examples, templates or
  a reference, and how the guide points to the synthetic inputs as worked examples.
- **Verified or not.** How the guide marks a step that only the corporate environment can
  verify (the "Unverified" items of the tickets).
- **Where it lives** and how it stays true, together with "Human documentation of the
  product".
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

## Comments

**2026-12-06, added by the developer before `/to-spec`.** Known so far:

- Every ticket answer ends with a Portability line, and ADR-0013 holds the checklist that
  moves the Runtime to `gh-aw` on Copilot.
- The register of cuts marks the cuts that return by themselves in the corporate environment
  as **sandbox**.
