# 81: An execution ends `success` above its turn limit

**What to build:** an Agent's `max_turns` either stops an execution at that number, or the Agent record stops showing the two numbers as one measure. Found in the Run of the Vertical slice (ticket 74), on the Claude Code adapter.

- **What the Run shows.** Two code executions ended `success` above the limit of 200 their definitions gave: "214 of 200 turns" on `depreciation-service#3` and 207 on `depreciation-app#3`. Each transcript (artifact `transcript-code-DEP-E01-S02-1` of run 48595885275 of `depreciation-service` and of run 48605088599 of `depreciation-app`) holds one `result`, with `subtype: success`, `stop_reason: end_turn` and that `num_turns`. The adapter passed `--max-turns 200` to the pinned CLI (`claude-code-flags.ts`).
- **What is not known.** Whether the CLI counts for `--max-turns` something other than the `num_turns` of its result, for example without the turns of a subagent, or does not apply the flag in this mode. Its documentation and code were not read.
- **Why it matters.** The record's "N of M turns" and the report's turns per Stage are what the limits are tuned from: aidlc#72 raised them from these figures. The failure cause "the Agent's `max_turns`" (`agents-and-runtimes.md`) may never fire.

**Blocked by:** none

**Status:** resolved

- [x] The ticket says what the pinned CLI counts for `--max-turns`, from its documentation or code and from a probe run with a small limit
- [x] The Agent record compares like with like, or names the two numbers apart
- [x] Product documentation: `agents-and-runtimes.md` and `measuring.md` say what the limit stops and what the record counts

## Comments

- **Triage, 2026-12-11:** `ready-for-agent`, built in aidlc#89.
- **What the pinned CLI counts (2.1.337, read from its bundled code).** `--max-turns` counts the
  model's requests: after the tools of a request run, the query loop yields
  `max_turns_reached` when `turnCount + 1 > maxTurns`, and the result is `error_max_turns` with
  `num_turns` = the limit + 1. A `success` result's `num_turns` is something else: it starts at 1
  and adds one per `user` message of the loop, and each tool result is one. So parallel tool
  calls push it above the limit, which never fired. Subagents play no part: the adapter denies
  `Task`.
- **The Run's two transcripts, read again.** `depreciation-service#3`: 115 requests (distinct
  `message.id` of the Agent's `assistant` events), 213 tool results, `num_turns` 214.
  `depreciation-app#3`: 130 requests, 206 tool results, `num_turns` 207. Both stayed well under
  200. The limits aidlc#72 raised from these figures (Code to 300) were raised from the wrong
  measure. They are left as they are: lowering them is a tuning decision for the corporate Run.
- **Probe on the adapter, at no cost** (draft aidlc#88, never merged and closed with its branch;
  run 48806081029). It ran the arguments of `claudeCodeInvocation` with the pinned CLI on
  `sonnet` and the sandbox's subscription token, with rounds of parallel `Read`:
  - `--max-turns 2`: 2 requests, 6 tool results, `error_max_turns` "Reached maximum number of
    turns (2)", `num_turns` 3;
  - `--max-turns 3`: 3 requests, 8 tool results, `success` `end_turn`, `num_turns` 9. This is the
    Run's case in small.
  The new record read 2 and 3 turns there, and 115 and 130 on the Run's transcripts.
- **The record.** `agent-record.ts` counts turns as the model's requests in the Agent's own
  session (no `parent_tool_use_id`, not `<synthetic>`), so "N of M turns" compares like with
  like. A transcript cut short keeps its count. Only a session the CLI resumed after a
  background command can exceed the limit, by the requests of the resumed part, which has a
  limit of its own. The Vertical slice's pull requests keep `num_turns`, and `measuring.md` says
  so.
- **Documentation.** `guardrails-and-audit.md` (the command line and the Agent record),
  `agents-and-runtimes.md` (When a job fails) and `measuring.md` (Agent usage per Stage, and
  Departures from the spec).
- **Not verified:** the same count on `gh-aw`. `engine: claude` passes the same flag, and
  `engine: copilot` stays unverified in the runtime mapping table.
