# Agents are defined once; only the Claude Code adapter is built in release 1

The product runs on Claude Code in the sandbox and on GitHub Copilot in the corporate
environment (ADR-0004), and the Copilot side cannot be run until the company adopts the
product. Each agent is therefore written once as a runtime-neutral agent definition, and a
runtime adapter per runtime turns it into the files, workflow steps, tokens and limits that
runtime needs. Release 1 builds only the Claude Code adapter. The Copilot side is protected by
a written mapping table and by keeping agent definitions to the fields and behaviours both
runtimes share, not by code that nothing in the sandbox could test.

The intended corporate runtime is GitHub Agentic Workflows (`gh-aw`) on the Copilot engine,
with `copilot -p` in GitHub Actions as the fallback. The Copilot cloud agent is not designed
for: its task APIs take user tokens only and the person who starts a task cannot approve its
pull request.

## Considered options

- **Write the Copilot generator now:** custom agent files, hooks and a `gh-aw` workflow
  generated alongside the Claude Code ones. Rejected for speed: none of it can run in the
  sandbox, so it would arrive untested and probably wrong.
- **Write agents for Claude Code only and port later:** fastest today, but Claude-only fields
  and behaviours would spread through every agent and make the move a rewrite.

## Consequences

- Agents never commit, push or open pull requests. They leave changes in the working tree with
  a pull request body file, and the adapter opens the pull request as the App. A revision is a
  fresh run, never a resumed session.
- A product agent never loads the tooling used to build this repository (`.claude/skills/`,
  the root `CLAUDE.md`) and never reads `.scratch/`; the adapter gives it a view with product
  files only, and a single product instruction file, `product/AGENTS.md`. Each adapter
  delivers that file where its runtime reads it. The Claude Code adapter appends it to the
  system prompt. A Copilot adapter would place it as `AGENTS.md` ("Product configuration",
  amended on 2026-12-03).
- Release 1 agents use no hooks, no MCP servers and no subagents. A later decision that adds
  one also writes its Copilot translation into the mapping table.
- Agent definitions name the model by family alias (`opus`, `sonnet`, `haiku`), which both
  runtimes accept.
- Every Copilot-side behaviour stays unverified until the corporate environment exists.
