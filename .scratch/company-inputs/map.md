# Company inputs map

Label: wayfinder:map

## Destination

Nothing is left to decide about how the Product runs on a company's inputs as they are: the
company changes none of them, and nothing of one company's arrangement enters the Product.
There are four fits. A Gate is decided from Jira in a site whose project schemes are a standard
no project may change. The Reference material is listed by Copilot Spaces, and part of it lives
in the repositories of the services it documents. The functional specification has identifiers
of its own. The Devkit is made of Maven archetypes and of libraries served by a registry. Each
fit ends in a decision, with what it changes in the environment file, and the map ends with an
ordered list of implementation tickets, each ready for an agent. "Design ready, not built" is a
valid end for any fit.

## Notes

**Read first:** the [Setup assistant map](../setup-assistant/map.md), which waits on this one;
[ADR-0009](../../docs/adr/0009-a-stage-sees-only-the-reference-material-it-is-entitled-to.md),
which already lets a Catalog entry's files live in a repository of their own;
[ADR-0006](../../docs/adr/0006-agents-are-defined-once-only-the-claude-code-adapter-is-built.md)
and
[ADR-0012](../../docs/adr/0012-guardrails-limit-what-an-agent-can-reach-not-what-it-can-run.md),
which keep MCP servers out of release 1 without forbidding them;
[ADR-0014](../../docs/adr/0014-a-gate-decided-in-jira-is-recorded-as-a-review-by-a-proxy-reviewer.md)
and [ADR-0015](../../docs/adr/0015-what-comes-from-jira-only-wakes-the-workflow.md); the pages
[Jira](../../docs/how-it-works/jira.md),
[The functional specification and its index](../../docs/how-it-works/specification.md) and
[What an Agent reads of the Reference repository](../../docs/how-it-works/agents-and-runtimes.md#what-an-agent-reads-of-the-reference-repository);
the Adoption guide's [Writing the inputs](../../docs/adoption/writing-the-inputs.md). Use
`GLOSSARY.md`'s terms.

**Skills:** grilling tickets call `grilling` and `domain-modeling`; a task ticket that hands
the developer a gesture can use `wizard`.

**This map plans, it does not build.** Each answer decides; the building is a later effort
made of the tickets the last ticket of this map orders. Research is the only work done here.

**Standing preferences**

- **Is it needed?** Every grilling ticket answers first, in plain words: what the fit is for,
  what it costs for good, and what happens without it.
- **Agnostic.** Each fit is a value of the Product configuration or of the environment file,
  and today's behaviour stays one valid value, so the sandbox runs unchanged. The Product may
  know a general feature of GitHub or Jira (a Space, an MCP server, a project of another kind);
  it never knows how one company arranged it. No adapter in code for a single case.
- **The company's material never enters this repository**, not even a git-ignored folder: the
  repository is public. The developer keeps it outside the working tree and names its path in
  the session. An answer records its shape only, in neutral words: a heading pattern, an
  identifier pattern, the names of a workflow's statuses.
- **Who it serves.** The Corporate environment. A colleague's trial stays on the Synthetic
  inputs, as the Setup assistant map says; this map comes first only because it fixes the shape
  of the environment file that the assistant fills.
- **Zero cost.** Each fit is proven in the Sandbox on synthetic stand-ins shaped like the
  company's inputs: a Jira project the Product may not reshape, Reference material divided over
  several repositories, a specification with other identifiers. What only the Corporate
  environment can prove stays Unverified in the Adoption guide, with what would prove it.
- Every answer ends with a **Portability** line. All repository content is in English; the
  company is Northwind Lending. The Product never polls.

**What the developer reported on 2026-12-15**, none of it seen yet;
[What the colleague hands over](issues/06-what-the-colleague-hands-over.md) confirms it:

- **Jira.** The project's task workflow is a company standard. A project dedicated to the
  Product will be asked for and may be refused. The colleague holds the standard workflow's
  description and will share it at a date not known.
- **Reference material.** One documentation repository holds the Standards and each service's
  overview with its capabilities. It also holds the integration details and the OpenAPI
  files, which will soon move to the repositories of the services they document. Five Copilot
  Spaces give access to it: two for the Standards (backend, frontend), one for the Catalog and
  two for the Devkit (backend libraries and Maven archetypes; the frontend design system's
  component libraries and the application scaffolder). A Space lists the files it refers to
  and carries instructions that describe its content, how to use it and how to reach the
  integration details with the GitHub MCP server's file tool. The Spaces' own MCP tools are
  two: one lists the Spaces, one returns a Space. Indexes may exist already, of a form not
  known. Reading through the Spaces is not required by the company; the developer thinks it
  the right way, because a Space stays the one trusted place that gathers several
  repositories.
- **The functional specification** comes from an agentic reverse engineering of a legacy
  system followed by a redesign in bounded contexts, so it should carry identifiers of its
  own.

**Terms to settle** where their ticket decides, with `domain-modeling`: **Reference
repository**, defined as the one repository that holds the Reference material, once part of
the material lives elsewhere; "format contract", used by the pages and absent from the
glossary; "Copilot Space", absent too.

## Decisions so far

- [What GitHub's MCP server and Copilot Spaces allow](issues/01-what-githubs-mcp-server-and-copilot-spaces-allow.md): a Space is a list of references with instructions, holding no content, following `main` and granting no access; a script reads the list through REST with a person's credential, and the files it names are read like any other, at any commit; whether an App's installation token reads a Space is not documented
- [An MCP server under the two Runtimes' guardrails](issues/02-an-mcp-server-under-the-two-runtimes-guardrails.md): both Runtimes can give an Agent GitHub's server read-only with named tools, but only the choice of repositories limits what it reads, never a path or a ref; on `gh-aw` the credential stays beside the Agent, on the Claude Code adapter it would be the first GitHub credential alive while an Agent runs
- [A Jira decision without the shared schemes](issues/03-a-jira-decision-without-the-shared-schemes.md): a dedicated company-managed project still adds the type, the statuses, the workflow, the screen and the groups to the whole site; a team-managed project keeps them to itself and guards each transition, with the required comment undocumented; in a project left as it is, no gesture is both guarded and signed by its author

## Not yet specified

- **A Jira decision on the company's standard workflow**, if a dedicated project is refused:
  which of its statuses or other gestures carries Approve and Request changes, and what is
  lost. Waits on [What the colleague hands over](issues/06-what-the-colleague-hands-over.md),
  on [A Jira decision without the shared schemes](issues/03-a-jira-decision-without-the-shared-schemes.md)
  and on the company's answer to the request.
- **The shape the Product requires of the Reference material's documents** and the real ones
  may lack: rule identifiers in a Standards file, `CAP-n` capabilities, the two files of a
  Catalog entry, a row per file in an index. Whether the company's own indexes serve as they
  are. The same problem as the specification's, seen once the material is. Waits on
  [What the colleague hands over](issues/06-what-the-colleague-hands-over.md) and on
  [How an Agent gets the Reference material](issues/04-how-an-agent-gets-the-reference-material.md).
- **The Devkit as it is.** Provisioning runs a scaffolder's rename script from the Reference
  repository and installs the libraries from it at the pinned tag; the company has Maven
  archetypes, an application scaffolder and libraries in a registry the runners must reach.
  Waits on [What the colleague hands over](issues/06-what-the-colleague-hands-over.md).
- **Where a real specification waits for its Run**, and who brings it there: the glossary puts
  it in the Reference repository. Waits on
  [A specification with identifiers of its own](issues/07-a-specification-with-identifiers-of-its-own.md).
- **What the fits change in the environment file, taken together,** and what that changes for
  the Setup assistant map's tickets that wait on this map. Waits on the three grilling tickets.

## Out of scope

- Asking the company to rewrite or move its inputs: the premise of the map is that it does not.
- Sources outside GitHub, such as a wiki: nothing reported is kept there.
- A colleague's trial on the company's real inputs: a free organization cannot reach them and
  they must not be copied to one.
- More Roles deciding from Jira, and the other Jira Cuts of the
  [Roadmap](../../docs/roadmap.md)'s Wave 2.
- The Spaces as a tool for people: the reviewers at a Gate and the authors of the inputs use
  them as they do today.
- The setup assistant itself, which has its own map.
