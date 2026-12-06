---
status: accepted, supersedes ADR-0002
---

# Model access follows the environment; Bedrock is dropped

The product is built and proven first in a private sandbox owned by one developer, and only
then proposed to the company. In the sandbox the agents run on Claude Code inside GitHub
Actions, paid for by a personal Claude Max subscription. In the corporate environment they
will run on GitHub Copilot with Copilot-provided models. Amazon Bedrock is no longer required
in either place: the subscription is already paid for, Copilot is the company's strategic
platform, and Bedrock added a third provider that neither environment needs.

## Consequences

- The agent runtime differs between the two environments, so agent definitions must stay
  portable. Skills (`SKILL.md`) and `AGENTS.md` load in both runtimes as they are; custom
  agents, hooks and MCP configuration have to be translated or generated.
- The Copilot runtime is not exercised in the sandbox. It is validated only after the move to
  the corporate environment.
- The Copilot cloud agent, which ADR-0002 ruled out, is a candidate again for the corporate
  environment. ADR-0006 later left it out: it is not designed for.
- The subscription is personal. It is not a path for company use, its consumer terms carry a
  non-commercial clause whose reach over a prototype meant for an employer is unresolved, and
  CI runs draw on the same usage allowance as interactive work. See
  `docs/research/2026-11-29-sandbox-claude-subscription.md`.
