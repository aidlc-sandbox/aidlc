# GitHub-native orchestration, not AWS AI-DLC

We evaluated AWS AI-DLC (awslabs/aidlc-workflows 2.11.5) as the lifecycle engine and rejected
it. Its approval gate needs a human chat turn by design: headless runs cannot approve, and
there is no way to turn a PR review into an approval. Our approvals are PR reviews only
(ADR-0001), and GitHub already provides the state, gates and audit that AI-DLC's engine would
duplicate. The workflow is therefore orchestrated with GitHub primitives (Actions, PRs,
CODEOWNERS, rulesets). Methodology content — stage prompts, personas, templates — may still
be borrowed from AI-DLC (MIT-0), GitHub Spec Kit, or Matt Pocock's skills.

## Considered options

- **AI-DLC engine with a bridge:** Copilot CLI in Actions plus a bypass of the presence guard
  and a PR-to-audit bridge. Rejected as fragile, because it works against AI-DLC's design.
- **AI-DLC inside the Copilot cloud agent:** not a supported AI-DLC surface, and incompatible
  with ADR-0002.
