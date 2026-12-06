# 48: Claude Code adapter core: definition to flags and the path check

**What to build:** the deterministic core of the Claude Code adapter, tested without GitHub or a model. (1) The definition-to-flags translation: `tools` to `--tools` (`read` to Read, `search` to Glob and Grep, `edit` to Edit and Write, `execute` to Bash), one `--allowedTools "Bash(<prefix> *)"` per command prefix, the fixed `--disallowedTools "mcp__*" WebFetch WebSearch Task` that no definition can lift, `--strict-mcp-config`, `--permission-mode dontAsk`, `--model`, `--effort`, `--max-turns`, the output flags, and `timeout` as the job's `timeout-minutes`. (2) The path check: `writes` with placeholders resolved from the Work item's identity, minus the protected paths; and the refusal of a checkout holding agent configuration at any depth. (3) The Agent record built from the `stream-json` output: model, duration, turns, tokens, five-hour and seven-day utilization from the last `rate_limit_event` (empty when absent), permission denials. See the spec, section "The Claude Code adapter (ADR-0007, ADR-0012)" and "Testing Decisions" (modules 2 and 3); ADR-0007, ADR-0012.

**Blocked by:** 44

**Status:** ready-for-agent

- [ ] Flags translation tested per field, including the fixed denials surviving any definition
- [ ] Path check tested: allowed path, path outside `writes`, path inside each protected path, placeholder resolution, agent configuration (`.claude/**`, `.mcp.json`, `CLAUDE.md`, `AGENTS.md`, `.github/copilot-instructions.md`) at any depth
- [ ] On violation the core returns the list of offending files
- [ ] Agent record core tested on hand-written `stream-json` fixtures, with and without `rate_limit_event`
- [ ] Product documentation: the "guardrails and audit" page started, ending with Portability
