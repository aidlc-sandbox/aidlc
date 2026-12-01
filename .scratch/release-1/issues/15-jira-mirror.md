# Jira mirror

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 06, 09

## Question

How is approved work mirrored to Jira after merge?

The mechanism in the sandbox is the REST API called from GitHub Actions, because the Rovo MCP
server is not offered on the Free plan. Decide: which artifacts become which Jira issue types;
which merges trigger the mirror; the key that makes it an idempotent upsert; what links back
from Jira to the repository; what is kept in configuration so the same mirror can point at the
company's site; and what happens when Jira is unreachable.

## Comments

**2026-11-30, from "Agent runtime portability".**

- Jira is reached over REST by the workflow, not by an agent through MCP (ADR-0006).

**2026-12-02, from "Artifact layout, ownership and traceability".**

- Artifacts live in the delivery repository of a run (`docs/plan.md`, `docs/epics/`,
  `docs/stories/`), code in target repositories. Identifiers (`DEP-E01`, `DEP-E01-S03`,
  `DEP-E01-S03-T2`) are stable after merge and are the upsert key. Links from Jira must be
  full URLs, as they cross repositories.
