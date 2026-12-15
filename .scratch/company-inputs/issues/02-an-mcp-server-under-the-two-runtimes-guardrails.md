# An MCP server under the two Runtimes' guardrails

Map: [Company inputs map](../map.md)
Type: research
Status: open

## Question

If an Agent of the Product were given one read-only MCP server, what would each Runtime need,
what could each still guarantee, and what would be recorded? The decision that waits is
[How an Agent gets the Reference material](04-how-an-agent-gets-the-reference-material.md).

Today no Agent has one:
[ADR-0006](../../../docs/adr/0006-agents-are-defined-once-only-the-claude-code-adapter-is-built.md)
leaves MCP servers out of release 1 and asks a later decision that adds one to write its
Copilot translation into [the mapping table](../../../product/runtime-mapping.md);
[ADR-0012](../../../docs/adr/0012-guardrails-limit-what-an-agent-can-reach-not-what-it-can-run.md)
and [Guardrails and audit](../../../docs/how-it-works/guardrails-and-audit.md) say how the
Claude Code adapter denies MCP and what the Agent record keeps.

Read this repository first (the two adapters' workflows and generator, the pins in
`product/config/environments/sandbox.yaml`), then primary sources at the pinned versions: the
`gh-aw` documentation and repository, Claude Code's documentation, the Copilot CLI's. For each
Runtime (Claude Code CLI; `gh-aw` on the Copilot engine and on the Claude engine; `copilot -p`
as the fallback), each claim with its source:

- **Declaring the server.** Where a workflow declares GitHub's MCP server, remote or local;
  what `gh-aw` mounts by default and what our generated workflows mount today; how the server
  is limited to named toolsets, to named tools and to read-only.
- **The credential.** Which token the server gets, where it sits while the Agent runs, and
  whether the Agent's own commands can read it. Whether it can be an App's installation token
  narrowed to named repositories, as the token of today's checkout is.
- **The network.** What the Runtime's firewall or sandbox must admit for the server, and
  whether that opens anything else.
- **What can still be guaranteed.** Whether the Runtime can limit calls to named repositories,
  paths or refs, or whether only the credential limits them. Whether an Agent can be kept from
  a file its Stage is not entitled to when the file is in a repository its credential reads.
- **The record.** What is kept of each call (the tool, its arguments, its result), where, and
  for how long; whether it can enter the Agent record as "which inputs it was given and where
  each came from".
- **The smallest opening.** For the Claude Code adapter, the least change to today's denial
  that admits one server's named tools and nothing else.
- **Unverified on Copilot.** What can be run in the sandbox on the Claude engine and what
  waits for the Corporate environment.

Mark what the documentation does not say, and what only a run would settle. Start no run.
