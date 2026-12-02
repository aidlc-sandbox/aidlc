# A stage sees only the reference material it is entitled to

An agent must reuse the catalog instead of rebuilding it, follow the standards, and read a
functional specification that does not fit in every prompt. We decided that the workflow, not
the agent's instructions, selects the reference material. Before an agent starts, a sparse
checkout of the reference repository at its pinned tag materialises only the paths its stage
is entitled to. For the Code stage these include the integration specification of only those
catalog entries that the approved architecture decisions reuse for its target.

Two records make the selection checkable:

- the **specification index**, built by a script when the run starts, lists sections, rules,
  examples and which rules cite which. The specification stays one file and is never split or
  summarised;
- the **catalog consultation**, one architecture decision per run, gives every catalog entry
  an outcome: reused, rejected or not relevant.

## Considered options

- **Instructions only.** The whole reference repository is checked out and each stage's skill
  says what to read. Cheapest, but nothing shows that the catalog was consulted, and a Code
  agent can integrate a microservice that no role approved.
- **Agent Skills, one per collection, or GitHub MCP file reads.** Both are shortlisted by
  "Exposing standards and the catalog to agents". Skills need a copy step from the source
  repositories. MCP is excluded by ADR-0006.
- **The specification split into one file per section.** Easier to select, but it breaks the
  line numbers and links reviewers use and leaves two copies of the input.
- **A summary of the specification written by an agent.** It would be an artifact that no role
  approves, read by every later stage in place of the approved text.

## Consequences

- A Code agent that needs a catalog entry outside the approved `reuses` cannot read how to
  call it. It reports the gap upstream instead of integrating or rebuilding the entry.
- Planning and Stories never see the catalog.
- The functional specification is in the delivery repository's checkout, so reading it by
  section is a discipline of the stage's skill and not a constraint. Planning and Architecture
  read it whole.
- The product imposes a format on functional specifications and refuses a run whose
  specification does not follow it.
- The reference repository carries hand-written index files. They are the only place that
  knows where a catalog entry's files are, so entries can move to their own repositories
  without changing any agent.
