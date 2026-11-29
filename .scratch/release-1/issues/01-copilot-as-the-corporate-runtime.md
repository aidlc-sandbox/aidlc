# Copilot as the corporate runtime

Map: [Release 1 map](../map.md)
Type: research
Status: resolved

## Question

With Bedrock dropped (ADR-0004), the corporate environment runs the agents on GitHub Copilot
with Copilot-provided models. Which Copilot surface can run a stage agent under PR-only gates,
and what does that force on agent definitions written today for Claude Code?

Compare the Copilot cloud agent (now "Copilot in the cloud"), Copilot CLI headless in GitHub
Actions, and GitHub Agentic Workflows (`github/gh-aw`). For each: how a workflow starts it
without a human, the identity that opens the pull request and whether the person who started
it can still approve, how it reacts to review comments, how a merge can start the next stage,
model choice per agent, session limits, skills, hooks, MCP, transcripts, and billing on GitHub
Enterprise Cloud. End with a parity table against `anthropics/claude-code-action` and the list
of what must be kept portable.

Builds on `docs/research/2026-11-29-platform-and-tooling.md` (section 2 and 3) and
`docs/research/2026-11-29-sandbox-claude-subscription.md` (section 6); do not repeat them.

## Answer

The expected corporate runtime is GitHub Agentic Workflows (`github/gh-aw`) on the Copilot
engine, with plain `copilot -p` in GitHub Actions as the fallback. This is the researcher's
expectation, not a decision: "Agent runtime portability" decides.

Full findings, the parity table against `anthropics/claude-code-action` and the "What must
stay portable" list are on the branch `research/copilot-as-the-corporate-runtime`, commit
`e6fa18f`, never merged:

    git show research/copilot-as-the-corporate-runtime:docs/research/2026-11-29-copilot-as-the-corporate-runtime.md

**Why Agentic Workflows**

- Generally available since 2026-10-28, and GitHub recommends it over calling the CLI directly.
- Versioned in Git; starts on any Actions trigger, including merge and review.
- A GitHub App can open the pull requests, so code owners can approve. Inference is billed to
  the organization through `GITHUB_TOKEN` with `copilot-requests: write`.
- It runs Copilot CLI underneath, so one set of agent files serves both options.

**What blocks each surface under PR-only gates**

- **Cloud agent ("Copilot in the cloud"):** the tasks and issue-assignment APIs take user
  tokens only, and the person who starts a task cannot approve its pull request. Shared
  automations can run from an App token and have merge and "changes requested" triggers, but
  they live outside Git and cannot select a custom agent. Sessions on Actions are capped at
  59 minutes and the APIs are in public preview.
- **Copilot CLI in Actions:** pull request creation and the revision loop must be built by
  hand. App installation tokens for the CLI are preview and unconfirmed.
- **Agentic Workflows:** pull requests are drafts by default and need an App or extra token to
  trigger CI. Agents cannot change protected files without an exclusion: `.github/`,
  dot-folders, `AGENTS.md` and `pom.xml`. One agent job per engine by default, a 20-minute
  default timeout, and one imported agent file per workflow. It rejects
  `CLAUDE_CODE_OAUTH_TOKEN`, so it cannot run in the sandbox.

**Portable core**

- Shared as they are: `.claude/skills/*/SKILL.md` (name and description fields only),
  `AGENTS.md` with no `CLAUDE.md` beside it, plain-Markdown prompts and templates, scripts.
- Generated per runtime: custom agent files, model identifiers (three vocabularies), hooks,
  MCP configuration and the workflow layer.
- A pattern that works on every surface: the agent leaves its changes in the working tree and
  the workflow opens the pull request; a revision is a fresh run.

**Corrections to earlier research**

- Copilot CLI now reads `.claude/agents/`, `.claude/rules/` and `.mcp.json`, and accepts
  Claude-style hook names.
- A `CLAUDE.md` that imports `AGENTS.md` would be loaded twice by the CLI.
- Fable 5.x is generally available in Copilot but off by default.

**Unverified** (ten points, listed in the findings): the ones that bear on later tickets are
whether a bot's `@copilot` comment triggers a revision, whether Copilot CLI accepts App
installation tokens, and whether Agentic Workflows honours repository hooks.

**Portability:** this ticket is about the corporate side only. Nothing here can be exercised
in the sandbox; every claim must be re-checked when the corporate environment exists.
