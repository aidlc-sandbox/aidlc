# Recount the slice's model requests

Map: [Sandbox before production map](../map.md)
Type: task
Status: resolved

## Question

How many model requests did each execution of the Vertical slice and of its Retrospective make,
counted as `agent-record.ts` now counts them (ticket 81), next to the CLI's `num_turns` and the
`max_turns` it ran under? AFK. The transcripts are artifacts named `transcript-*` of
`aidlc-sandbox/depreciation`, `depreciation-service` and `depreciation-app`; they expire on
**2027-01-09**. Write the table as an asset of this map and link it from the answer, with the
maximum per Agent.

## Answer

Counted on 2026-12-11 with `agentRecord` over all 22 executions of the Run `DEP` that left a
transcript: Planning, Architecture with its Amendment, Stories, Design, 13 Code executions and 4
of the Retrospective. The table, with the run of each execution, is the asset
[Model requests of the Vertical slice and of its Retrospective](../assets/08-model-requests-of-the-slice.md).

- **Every execution ran under the old limits.** The agent jobs' `MAX_TURNS` was 100 for
  Planning, Architecture, Stories and Design and 200 for Code and the Retrospective. aidlc#72
  (Code 300, Architecture 150) merged after the last execution of the slice.
- **The maximum per Agent, in model requests:** planning 17, architecture 43, stories 16,
  design 35, code-service 115, code-app 130, retrospective 81. The highest share of a limit is
  65% (code-app, DEP-E01-S02, 130 of 200). The limit never fired and no execution came near it.
- **`num_turns` is 1.4 to 2.4 times the requests.** That gap alone made the two Code executions
  read "214 of 200" and "207 of 200" before ticket 81. Every execution ended `success`
  `end_turn`, with one result, no subagent and no usage-limit stop.
- **Left out:** the Planning execution of 2026-12-07 (an earlier Run), the probes of ticket 79,
  and one code-service job that failed before the Agent ran and left no transcript.

**Portability:** the count reads the Claude Code CLI's stream-json transcript, so it holds for
`gh-aw`'s `engine: claude` only if that engine keeps the transcript in the same form. That is
unverified, as ticket 81 says. `engine: copilot` counts on its own terms.
