---
id: <code>-AD-001
# accepted: approving the pull request accepts the decision as written. superseded: an
# Amendment replaced it.
status: accepted
# The specification rules, user functions or sections this decision serves; may be empty.
covers: [<code>-BR-012, <code>-UF-03]
# The Targets of the repository manifest it concerns.
targets: [<target>]
# The Catalog and Devkit entries it relies on, by their index identifiers; empty when none.
reuses: [<catalog-entry>, <devkit-entry>]
# Every Standards rule that shaped the decision.
standards: [<PREFIX>-001, <PREFIX>-014]
# Every Standards rule it cannot follow, each argued under Consequences; empty when none.
deviates-from: []
# Only in the one decision that records the reuse: one row per Catalog entry. `cites` holds
# capabilities (CAP-n) for `reused`, the reason for `rejected`, and may be empty for
# `not-relevant`.
consultation:
  - entry: <catalog-entry>
    outcome: reused
    cites: [CAP-1, CAP-4]
  - entry: <catalog-entry>
    outcome: rejected
    cites: ["When not to use: <the bullet, quoted>"]
  - entry: <catalog-entry>
    outcome: not-relevant
    cites: []
---

# <code>-AD-001 <title, a few words>

## Context

<What forces the choice: the epics and rules it serves, by identifier, the Catalog entries that
overlap, and the Standards rules that constrain it.>

## Decision

<What is decided, in the active voice: "The depreciation-service owns ...". Name the Targets,
the entries reused and how they are called.>

## Considered options

- **<option>.** <Why it was weighed and why it lost.>
- **<option>.** <...>

## Consequences

<What follows for the Targets, the Contracts and the later Stages. For each rule in
`deviates-from`: the rule's identifier, why it cannot be followed and what replaces it.>
