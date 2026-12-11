# 81: An execution ends `success` above its turn limit

**What to build:** an Agent's `max_turns` either stops an execution at that number, or the Agent record stops showing the two numbers as one measure. Found in the Run of the Vertical slice (ticket 74), on the Claude Code adapter.

- **What the Run shows.** Two code executions ended `success` above the limit of 200 their definitions gave: "214 of 200 turns" on `depreciation-service#3` and 207 on `depreciation-app#3`. Each transcript (artifact `transcript-code-DEP-E01-S02-1` of run 48595885275 of `depreciation-service` and of run 48605088599 of `depreciation-app`) holds one `result`, with `subtype: success`, `stop_reason: end_turn` and that `num_turns`. The adapter passed `--max-turns 200` to the pinned CLI (`claude-code-flags.ts`).
- **What is not known.** Whether the CLI counts for `--max-turns` something other than the `num_turns` of its result, for example without the turns of a subagent, or does not apply the flag in this mode. Its documentation and code were not read.
- **Why it matters.** The record's "N of M turns" and the report's turns per Stage are what the limits are tuned from: aidlc#72 raised them from these figures. The failure cause "the Agent's `max_turns`" (`agents-and-runtimes.md`) may never fire.

**Blocked by:** none

**Status:** ready-for-agent

- [ ] The ticket says what the pinned CLI counts for `--max-turns`, from its documentation or code and from a probe run with a small limit
- [ ] The Agent record compares like with like, or names the two numbers apart
- [ ] Product documentation: `agents-and-runtimes.md` and `measuring.md` say what the limit stops and what the record counts

## Comments
