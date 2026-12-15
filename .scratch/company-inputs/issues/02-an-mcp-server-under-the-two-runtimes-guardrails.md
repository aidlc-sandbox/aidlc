# An MCP server under the two Runtimes' guardrails

Map: [Company inputs map](../map.md)
Type: research
Status: resolved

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

## Answer

An Agent can be given GitHub's MCP server read-only and limited to named tools on both
Runtimes, but neither Runtime can keep it from a file of a repository its credential reads:
only the choice of repositories limits it. Read from this repository, from the `gh-aw` source
at the pinned tag `v1.2.2` and from the Claude Code, GitHub MCP server and Copilot CLI pages
as they stood on 2026-12-15. Nothing was run.

Findings on the branch `research/an-mcp-server-under-the-two-runtimes-guardrails`, commit
`d2781c6`, never merged:

    git show research/an-mcp-server-under-the-two-runtimes-guardrails:docs/research/2026-12-15-an-mcp-server-under-the-two-runtimes-guardrails.md

| | Claude Code CLI | `gh-aw`, either engine |
| --- | --- | --- |
| Today | `mcp__*` is a fixed denial, no server is configured, and every GitHub token is revoked before the Agent starts | the generator writes `tools.github: false`; only `safeoutputs` is mounted |
| One read-only server, named tools | `--mcp-config` with one http server, an allow rule per tool, the server's read-only and tool limits as headers; `mcp__*` leaves the fixed denials | `tools.github` with `allowed:`; read-only is always on. Without `allowed:` the whole default list is admitted, so it is always written |
| The credential | In the environment of the Agent's step: the first GitHub credential alive while an Agent runs. Whether the Agent's commands can read it is proven only for the subscription token | In the gateway's container, beside the Agent and not in it; an App's token narrowed to named repositories is documented |
| What limits a call | The token alone. No allow rule matches a tool's parameters | The token, and the gateway's `allowed-repos`. No path, no ref |
| The record of a call | Expected in the 30-day transcript, unconfirmed; the Agent record keeps none | `gateway.jsonl` and `rpc-messages.jsonl`, with the full payloads, in the `agent` artifact |

What this means for
[How an Agent gets the Reference material](04-how-an-agent-gets-the-reference-material.md):

- **The selection per Stage survives only by repository.** `catalog.integration.approved`, a
  file-level right, cannot be kept by a server: an Agent that reads a service's repository
  reads all of it. The sparse checkout of
  [ADR-0009](../../../docs/adr/0009-a-stage-sees-only-the-reference-material-it-is-entitled-to.md)
  is stronger, and `gh-aw`'s own documentation recommends a sparse `checkout:` to read another
  repository.
- **The pinned version is the Agent's discipline,** not a guarantee: nothing fixes the ref of
  a call.
- **The Claude Code adapter pays most:** a live GitHub credential during the Agent, where
  today there is none on purpose.
- **Public repositories get `min-integrity: approved` by default** on `gh-aw`, which may
  filter content in the sandbox: set the field on purpose.

**Left open by the documentation,** each settled by one run in the sandbox (one `gh-aw` run on
`engine: claude`, one `claude -p` run): whether GitHub's remote server accepts an App's
installation token; whether `--mcp-config` expands a variable in a header, and how the CLI's
scrub of the environment treats a new variable; whether the transcript shows a call's
arguments and result; whether the firewall must admit `api.github.com`. Whether `copilot -p`
can narrow its built-in GitHub server is not documented.

**Portability:** the gateway is the same code under both engines of `gh-aw`, so a run on
`engine: claude` proves its part. What is specific to the Copilot engine, and to the
company's hosts, stays Unverified until the Corporate environment exists.
