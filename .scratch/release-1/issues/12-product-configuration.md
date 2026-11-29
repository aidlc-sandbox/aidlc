# Product configuration

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 03, 07

## Question

What is in the product configuration, where does it live, and how does it reach the runtime?

Decide: the schema and location of the versioned configuration (model, tools and skills per
agent or stage; runtime; approval matrix); whether CODEOWNERS and runtime-specific agent files
are generated from it or written by hand; how the sandbox and the corporate environment are
expressed as two settings of the same configuration; and how it stays separate from the
`.claude/` tooling used to build this repository.

## Comments

**2026-11-29, from "Workflow stages and artifact flow".**

- Which stage reads which reference material is configuration: catalog capabilities or
  integration specifications, devkit, standards by area. The starting table is in that
  ticket's answer.
- The approval matrix has a sixth role, UI/UX, for design proposals, and release 1 exercises
  it. Frontend code is approved by the Tech Lead, like backend code.
