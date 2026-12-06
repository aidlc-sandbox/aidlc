# Human documentation of the product

Map: [Release 1 map](../map.md)
Type: grilling
Status: open

## Question

What is the documentation of Northwind AI-SDLC written for the people who build and run it,
and never read by an Agent, and how does it stay true without becoming a second source of
truth?

The developer wants it to make the whole mechanism of the product clear (Stages, Gates,
"next work", Revisions and Amendments, the path from Jira, the Runtime adapters, guardrails),
with many visual parts: flow diagrams and sequence diagrams. Decide:

- **Audience and boundary.** Who reads it (the product's developers, Role holders, DevOps), and
  what keeps it out of every Agent's view. Product Agents see only `product/` and the
  Reference material they are entitled to (ADR-0009, ADR-0010); the dev tooling is another
  question.
- **Where it lives** and how it is organised: a folder of the home repository, its index, and
  its relation to `docs/brief.md`, `docs/adr/`, `GLOSSARY.md` and the research files.
- **Single source of truth.** What the documentation explains and what it only points to.
  Which parts are generated from `product/` (the Approval matrix, the Stages, the Agent
  definitions' models and limits) and checked by the workflow `test` (ADR-0017), and which
  are written by hand.
- **Visual form.** The diagram notation (Mermaid in Markdown renders on GitHub and is
  versioned), which diagrams are required (the five Stages, the Gate loop, a Revision, an
  Amendment, the path from Jira, cross-repository calls), and whether any is generated.
- **When it is written and kept current:** with the build, after the vertical slice, and the
  rule that a change to the product changes its documentation in the same pull request.
- **What is cut for speed,** with a line in the [register of cuts](../cuts.md).

## Comments

**2026-12-06, added by the developer before `/to-spec`.** Known so far:

- The developer asked for this documentation as a release 1 deliverable, aimed exclusively at
  humans, so that the product configuration stays the single source of truth for Agents.
- The ADRs and the ticket answers hold the reasons; this documentation holds the mechanism
  as built.
