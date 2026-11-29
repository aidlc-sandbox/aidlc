---
status: superseded by ADR-0004
---

# Amazon Bedrock as model provider

The product's agents call models through Amazon Bedrock, not through GitHub Copilot's own
model hosting or the Anthropic API directly. As a consequence, the GitHub Copilot cloud agent
cannot be used as-is: as of 2026-11-29 it offers only Copilot-provided models, and
bring-your-own-key is documented for Copilot Chat, CLI and IDEs only. See
`docs/research/2026-11-29-platform-and-tooling.md`.

## Consequences

Agent runtimes must support a Bedrock endpoint, for example Copilot CLI with BYOK (still to
validate with a spike) or Claude Code with native Bedrock support. Revisit this ADR if the
Copilot cloud agent gains Bedrock support, or if Bedrock becomes negotiable.
