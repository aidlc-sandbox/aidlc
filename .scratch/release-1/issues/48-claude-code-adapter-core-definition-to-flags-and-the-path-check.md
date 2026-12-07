# 48: Claude Code adapter core: definition to flags and the path check

**What to build:** the deterministic core of the Claude Code adapter, tested without GitHub or a model. (1) The definition-to-flags translation: `tools` to `--tools` (`read` to Read, `search` to Glob and Grep, `edit` to Edit and Write, `execute` to Bash), one `--allowedTools "Bash(<prefix> *)"` per command prefix, the fixed `--disallowedTools "mcp__*" WebFetch WebSearch Task` that no definition can lift, `--strict-mcp-config`, `--permission-mode dontAsk`, `--model`, `--effort`, `--max-turns`, the output flags, and `timeout` as the job's `timeout-minutes`. (2) The path check: `writes` with placeholders resolved from the Work item's identity, minus the protected paths; and the refusal of a checkout holding agent configuration at any depth. (3) The Agent record built from the `stream-json` output: model, duration, turns, tokens, five-hour and seven-day utilization from the last `rate_limit_event` (empty when absent), permission denials. See the spec, section "The Claude Code adapter (ADR-0007, ADR-0012)" and "Testing Decisions" (modules 2 and 3); ADR-0007, ADR-0012.

**Blocked by:** 44

**Status:** resolved

- [x] Flags translation tested per field, including the fixed denials surviving any definition
- [x] Path check tested: allowed path, path outside `writes`, path inside each protected path, placeholder resolution, agent configuration (`.claude/**`, `.mcp.json`, `CLAUDE.md`, `AGENTS.md`, `.github/copilot-instructions.md`) at any depth
- [x] On violation the core returns the list of offending files
- [x] Agent record core tested on hand-written `stream-json` fixtures, with and without `rate_limit_event`
- [x] Product documentation: the "guardrails and audit" page started, ending with Portability

## Comments

**2026-12-07, built in PR #18, merged as 204961f.** Verified live:

- The workflow `test` ran green on the pull request: 185 unit tests, and every static check
  `ok`.
- On Claude Code 2.1.337, run locally with no project instruction files, on `sonnet` with
  effort `low`:
  - The CLI accepted the arguments `claudeCodeInvocation` produced unchanged, `--tools`,
    `--effort`, `--strict-mcp-config`, `--append-system-prompt-file` and `--add-dir`
    included.
  - The `init` event listed only the definition's tools and `mcp_servers: []`.
  - `echo` ran through `Bash(echo *)`, and Write created its file. `touch` was denied and
    appeared in `permission_denials`.
  - The appended instruction file was followed. A planted `CLAUDE.md` in the working folder
    was not, with `CLAUDE_CODE_DISABLE_CLAUDE_MDS=1`. This was a local run: the CI canary
    is still to do.
  - `agentRecord` read that transcript: model `claude-sonnet-5-5`, turns, duration, tokens,
    the denial, and both utilization windows.
- Found live and corrected in the same PR:
  - In `dontAsk`, a Write call is denied unless `Write` is in `--allowedTools`. Before the
    fix, no Agent could have written anything. Every tool except Bash is now an allow rule,
    and ADR-0012 and the spec are amended.
  - With `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` the CLI prints "Permission mode forced to
    default". In `-p` it still denies, and records, every call that no rule allows.
  - The subagent tool is still called `Task`.
  - `rate_limit_event` carries both windows in `rate_limit_info.unifiedWindows.five_hour` and
    `.seven_day`, each with `utilization` (a fraction) and `resetsAt` (epoch seconds). The
    fixtures follow that shape.
- Left to ticket 50:
  - Git does not report writes under `.git/`, such as hooks or `core.hooksPath`. The executor
    must commit with hooks and the repository's own configuration ignored.
  - It must also feed the path check the paths from `git status -z`.
