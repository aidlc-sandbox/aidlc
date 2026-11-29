# Exposing standards and the catalog to agents

Map: [Release 1 map](../map.md)
Type: research
Status: resolved

## Question

Northwind Lending's standards and catalog are many Markdown files spread over several repositories.
Which mechanisms can put the right part of them in front of an agent, in both runtimes, and
what does each cost?

The catalog holds two kinds of information per entry: capabilities (what it offers, when to
use it and when not, the typical flow) and integration specifications (references to the
capabilities, code snippets, OpenAPI). Stages need different kinds: choosing what to reuse
needs capabilities only, writing code needs the integration specification of the chosen
entries only. An agent must never have to read all of either.

Northwind Lending is evaluating GitHub Copilot Spaces, mainly to aggregate documents from several
repositories, and found the access exposed over MCP limited: little space, no indexing, no
retrieval logic. Verify those limits against the current documentation, then compare the
alternatives: checking out several repositories in the workflow (full, sparse, submodules),
index files with on-demand reads, Agent Skills with progressive disclosure, the GitHub MCP
server's search tools, a self-hosted documentation MCP server, and anything else the two
runtimes offer natively.

For each: whether it works in Claude Code inside GitHub Actions and in GitHub Agentic
Workflows or Copilot CLI on the Copilot engine, how it spans repositories, how an agent
selects by kind of information and by entry, size limits, freshness, setup and running cost,
and what must be maintained by hand. End with a comparison table and a shortlist. The choice
itself belongs to "Spec ingestion and catalog consultation".

Builds on the answer of "Copilot as the corporate runtime"; do not repeat it.

## Comments

**2026-11-29, from the developer.** The five Copilot Spaces the company has sketched, given
as the shape of the material rather than as a chosen design:

- `catalog`: the capabilities of all microservices
- `standards-backend`: coding, technology, integration, observability, delivery
- `standards-frontend`: coding, technology, observability, delivery
- `devkit-backend`: libraries and a Maven archetype
- `devkit-frontend`: libraries, design system components and an app scaffolder

Where the integration specifications of the microservices live is not known yet.

## Answer

Three mechanisms are worth choosing between; Copilot Spaces is not one of them. The choice
belongs to "Spec ingestion and catalog consultation". Nothing was run: every finding comes from
documentation and source repositories.

Full findings, the comparison table and the sources are on the branch
`research/exposing-standards-and-the-catalog-to-agents`, commit `72585a0`, never merged:

    git show research/exposing-standards-and-the-catalog-to-agents:docs/research/2026-11-29-exposing-standards-and-the-catalog-to-agents.md

**The company's three observations on Copilot Spaces over MCP**

- **Little space:** the documentation confirms that a limit exists and that only part of the
  content is processed, but gives no figure.
- **No indexing:** true over MCP only. On github.com an attached repository is searched; over
  MCP "repository context and uploaded files are not supported", so the one searched source
  type is the one that is dropped.
- **No retrieval logic:** confirmed. The toolset has two tools, list and get, and neither takes
  a query. The unit of selection is the whole space.
- Also: the toolset is remote-only and off by default, sources follow `main` with no pinning,
  and headless use is documented for neither runtime.

**Shortlist**

- **Sparse checkout of the source repositories plus index files read on demand.** Behaves the
  same in Claude Code, GitHub Agentic Workflows and Copilot CLI, needs no MCP, and reproduces
  "collection plus area" exactly as a path. Cost: a token, and an index someone keeps true.
- **Agent Skills, one per collection.** `SKILL.md` loads unchanged in both runtimes. A skill is
  one directory, so content from several repositories needs a copy step or pointers into
  checkouts. One skill per microservice would not scale.
- **GitHub MCP server file reads driven by the same index files.** No clone and always current.
  Cost: one call per file and a separate token for private repositories.

Not shortlisted: a documentation MCP server with search (a service and an index to refresh;
revisit if a collection outgrows an index file), repository indexing, path-scoped instructions
and Copilot Memory.

**Facts for later tickets**

- A space is the only mechanism with a native "collection drawn from several repositories".
  Everywhere else the grouping must be written down, and the only area selector that works in
  both runtimes is a file path.
- `GITHUB_TOKEN` reads only the workflow's own repository. Reading another private repository
  needs a fine-grained token or a GitHub App installation token with `Contents: read`.
- In GitHub Agentic Workflows the agent cannot fetch at run time: everything is checked out
  before it starts or read through the GitHub tools with their own token.
- Code search through the GitHub MCP server is lexical only and rate limited; Copilot's
  semantic index is not documented for Copilot CLI or Agentic Workflows.
- Submodules are the only checkout form that pins content.
- Seventeen points are unverified and listed in the findings. Two are Northwind Lending facts only the
  developer can supply: where the integration specifications live, and whether the source
  repositories lay out areas as directories.

**Portability:** in the sandbox all synthetic inputs can sit in the product's own repository,
so none of the cross-repository cost appears. It appears in the corporate environment: a token
or App with read access to each source repository, the "MCP servers in Copilot" policy if any
MCP route is chosen, and a recompile of Agentic Workflows when pinned sources change.
