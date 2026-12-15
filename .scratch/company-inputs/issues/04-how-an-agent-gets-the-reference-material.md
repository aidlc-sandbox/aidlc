# How an Agent gets the Reference material

Map: [Company inputs map](../map.md)
Type: grilling
Status: open
Blocked by: 01, 02

## Question

When the Reference material is listed by Copilot Spaces and part of it lives in the
repositories of the services it documents, who tells the Product where each file is, and who
reads it: the workflow before the Agent starts, the Agent while it works, or both?

Say first whether a change is needed at all, what it costs for good and what happens without
it: the company could keep three index files the Product already reads, in its documentation
repository or beside it.

Then decide:

- **The list of sources.** The Reference repository's index files as today, with rows that
  may name another repository; a Space, read by the workflow as the list; or the company's
  own indexes, of a form not known yet. One list or two, and which one wins when they differ.
- **Who reads.** A checkout by the workflow of only the files a Stage is entitled to
  ([ADR-0009](../../../docs/adr/0009-a-stage-sees-only-the-reference-material-it-is-entitled-to.md));
  GitHub's MCP server given to the Agent; or the checkout for what a Stage is entitled to and
  the server for search alone. Hold each against what the checkout gives today: the selection
  per Stage, `catalog.integration.approved`, one fixed version for a whole Run, an identical
  list of inputs at every execution, and a credential the Agent never holds.
- **The version.** What stands for the pinned tag when the material is in several
  repositories and a Space shows them as they are now: what a Gate approved against, and what
  a Revision reads a week later.
- **The credential.** Which token reads the other repositories, narrowed how, and whether a
  Space can be read by an account that is no person's.
- **The two Runtimes.** If an Agent gets a server: its translation in the mapping table
  (ADR-0006), the opening in the Claude Code adapter's denial (ADR-0012), and what the Agent
  record keeps.
- **The proof in the sandbox,** at no cost, and what stays Unverified.

Settle the term **Reference repository** in `GLOSSARY.md` when the answer changes what it
means, and say which decisions get an ADR or amend ADR-0006, ADR-0009 or ADR-0012.
