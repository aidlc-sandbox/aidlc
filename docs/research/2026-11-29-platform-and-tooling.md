# Research: platform and tooling options (2026-11-29)

These findings were gathered by research agents on 2026-11-29 from official docs and repos.
Claims marked **unverified** were not confirmed against a primary source. Re-check
fast-moving facts (model lists, preview features) before relying on them.

## 1. AWS AI-DLC (awslabs/aidlc-workflows 2.11.5)

Source: repository docs at https://github.com/awslabs/aidlc-workflows (paths below are relative
to that repo).

### Approval gate
- An approval is accepted only after a `HUMAN_TURN`, which is minted by a harness
  prompt-submit hook. Headless runs cannot approve by design (`docs/guide/harnesses/cursor.md`,
  `docs/guide/07-interaction-modes.md`).
- There is no mechanism to approve from a PR review, a webhook or a CLI. Even
  `aidlc unit gate --decision approve` requires a typed human turn
  (`docs/guide/12-cli-commands.md`).
- The only lever is the bypass `AIDLC_SKIP_HUMAN_PRESENCE_GUARD=1`
  (`docs/guide/13-customization.md`).

### Copilot harness
- Supports Copilot CLI and VS Code.
- "Copilot cloud agent is outside this release's supported AI-DLC surface"
  (`docs/guide/harnesses/copilot.md`).
- No per-agent model policy on Copilot, and worker personas cannot use MCP.

### Artifact mapping

| What we need | AI-DLC artifact |
| --- | --- |
| Epics | `intent-backlog.md` / units |
| Stories | `stories.md` |
| Planning | `bolt-plan.md` |
| ADRs | `decisions.md` in Domain Design (one log) |
| Code | Code Generation output |

### Extensibility and footprint
- Extended through plugins; there is no Jira integration.
- Weight: about 400 files per project, 33 stages.

## 2. GitHub Copilot cloud agent

### Custom agents
- Defined in `.github/agents/NAME.agent.md`. Organization and enterprise levels go in the
  `.github` / `.github-private` repo.
- Frontmatter fields: `tools`, `model`, `mcp-servers`.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/custom-agents-configuration

### Models
- Only Copilot-provided models are available in the picker (including Claude Opus 5.5; Claude
  Fable 5.2 is rolling out).
- BYOK (including Amazon Bedrock) is documented for Copilot Chat, CLI and IDEs. The cloud agent
  is not listed.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/administer-copilot/manage-for-organization/enable-custom-models

### Environment
- A GitHub cloud sandbox by default. The GitHub Actions environment is required for
  `copilot-setup-steps.yml`, larger runners and self-hosted runners.
- Sessions are capped at 59 minutes.
- Network goes through a firewall allowlist.
- Only "Agents" secrets are passed to the agent.
- MCP: tools only, and no remote servers that use OAuth.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/use-copilot-agents/cloud-agent/customize-the-agent-environment
- https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/extend-cloud-agent-with-mcp

### Hooks and skills
- Hooks in `.github/hooks/*.json`.
- Skills from `.github/skills`, `.claude/skills` or `.agents/skills`.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/hooks-reference
- https://docs.github.com/en/copilot/concepts/agents/about-agent-skills

### Triggering
- Issue assignment, `@copilot` on PRs.
- REST `POST /agents/repos/{owner}/{repo}/tasks` (public preview), which takes user-to-server
  tokens only.
- It pushes only to `copilot/*` branches, and the requester cannot approve their own PR.
- https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-via-the-api

### Third-party agents (Claude, Codex) on GitHub
- Public preview, running on the Copilot subscription. No customer model provider is
  documented.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agents/about-third-party-agents

## 3. Headless runtimes inside GitHub Actions

### Copilot CLI
- Run as `copilot -p "<prompt>" --no-ask-user --allow-tool=...`.
- Authenticate with a PAT that has the "Copilot Requests" permission, or `GITHUB_TOKEN` under an
  org policy.
- https://docs.github.com/en/copilot/how-tos/copilot-cli/automate-copilot-cli/automate-with-actions
- BYOK provider types are `openai`, `azure` and `anthropic`.
- **Unverified:** whether it works against Bedrock's Anthropic-compatible endpoint. A spike is
  needed.
- https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-cli/customize-copilot/use-byok-models

### anthropics/claude-code-action
- Native Bedrock support via `use_bedrock`, with AWS OIDC.
- https://github.com/anthropics/claude-code-action/blob/main/docs/cloud-providers.md

## 4. Spec-driven toolkits (methodology layer candidates)

### GitHub Spec Kit
- https://github.com/github/spec-kit — MIT.
- Stages: constitution → specify → plan → tasks → implement.
- First-class Copilot support (`.github/skills`, `.github/agents`).
- "Presets" can enforce organisational standards.
- No epics or ADRs in the core. Community extensions exist (epic, adr, jira) but are small and
  unaudited.

### OpenSpec
- https://github.com/Fission-AI/OpenSpec — MIT.
- The lightest of the serious options, brownfield-first.
- CI-friendly CLI (`validate --strict --json`).
- No epics, ADRs or Jira.

### BMAD Method
- Broad artifact coverage including epics, but heavy and conversational.
- Copilot is not listed among supported tools.

### Kiro specs and Agent OS
- Kiro: proprietary to AWS, no Copilot support.
- Agent OS: now only does standards discovery and injection.

### github/awesome-copilot
- https://github.github.com/awesome-copilot
- A parts bin of agents and skills: `breakdown-epic-pm`, `adr-generator`,
  `create-implementation-plan`, Java/Spring skills, `atlassian-requirements-to-jira`
  (interactive).

### Atlassian Rovo MCP server
- https://github.com/atlassian/atlassian-mcp-server
- Supports headless use with service-account API tokens, if an admin enables it.

## 5. Matt Pocock's skills

- https://github.com/mattpocock/skills — MIT. Vendored here at commit `255351f`; see
  `.claude/skills/PROVENANCE.md`.
- Main flow: `grill-with-docs` → `to-spec` → `to-tickets` → `implement`/`implement-spec`
  (`tdd`) → `code-review` → `pr` → `retro`. Use `wayfinder` for large, foggy efforts.
- GitHub-native: issues, sub-issues, native blocking, labels.
- Lightweight, composable and forkable. Standard `SKILL.md` format, which Copilot also loads.
- Gaps for our product:
  - Jira is out of scope upstream.
  - Specs and ADRs are written to issues or files, not proposed through PRs.
  - No multi-role approvals and no traceability IDs.
  - TypeScript-oriented defaults.
  - Upstream refuses enterprise features (`SCOPE.md`), so adapting them means forking.
