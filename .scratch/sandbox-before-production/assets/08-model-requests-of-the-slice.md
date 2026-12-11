# Model requests of the Vertical slice and of its Retrospective

Asset of [Recount the slice's model requests](../issues/08-recount-the-slices-model-requests.md).
Counted on 2026-12-11 by `agentRecord` of `product/scripts/core/agent-record.ts` (ticket 81: the
distinct `message.id` of the Agent's own `assistant` events, not a subagent's, not `<synthetic>`)
over every `transcript-*` artifact of the Run `DEP`, from the pinned CLI 2.1.337 on the Claude
Code adapter. `num_turns` is the CLI's `result` field, which the Agent record printed as "turns"
until ticket 81. `max_turns` is the `MAX_TURNS` the agent job ran under, read from its log: every
execution ran before aidlc#72 (merged 2026-12-10 22:38 UTC) raised Code to 300 and Architecture
to 150. The artifacts expire on 2027-01-09 and 2027-01-10.

## Every execution

| Agent | Stage, job | Subject | Repository of the run | Run | Requests | `num_turns` | `max_turns` | Requests of the limit |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| planning | planning, start-run | DEP | aidlc | 48518364405 | 17 | 32 | 100 | 17% |
| architecture | architecture, evaluate | DEP | depreciation | 48525287358 | 43 | 86 | 100 | 43% |
| architecture | amend, evaluate-again | depreciation-service-1 | depreciation | 48545844453 | 20 | 28 | 100 | 20% |
| stories | stories, evaluate | DEP-E01 | depreciation | 48540656994 | 16 | 31 | 100 | 16% |
| design | design, evaluate | DEP-E01 | depreciation | 48543483288 | 35 | 54 | 100 | 35% |
| code-service | code, evaluate | DEP-E01-S01 | depreciation | 48545844453 | 72 | 147 | 200 | 36% |
| code-service | code, revise | DEP-E01-S01 | depreciation-service | 48549948460 | 24 | 58 | 200 | 12% |
| code-service | code, revise | DEP-E01-S01 | depreciation-service | 48562679613 | 12 | 17 | 200 | 6% |
| code-service | code, evaluate (Contract) | depreciation-service-1 | depreciation | 48592070436 | 8 | 17 | 200 | 4% |
| code-service | code, evaluate | DEP-E01-S02 | depreciation-service | 48595885275 | 115 | 214 | 200 | 58% |
| code-service | code, evaluate | DEP-E01-S03 | depreciation-service | 48605928009 | 57 | 129 | 200 | 29% |
| code-service | code, evaluate | DEP-E01-S04 | depreciation-service | 48616471038 | 54 | 91 | 200 | 27% |
| code-app | code, evaluate | DEP-E01-S01 | depreciation | 48546396848 | 50 | 78 | 200 | 25% |
| code-app | code, revise | DEP-E01-S01 | depreciation-app | 48549951628 | 8 | 14 | 200 | 4% |
| code-app | code, evaluate (Contract) | depreciation-service-1 | depreciation | 48592070436 | 8 | 12 | 200 | 4% |
| code-app | code, evaluate | DEP-E01-S02 | depreciation-app | 48605088599 | 130 | 207 | 200 | 65% |
| code-app | code, evaluate | DEP-E01-S03 | depreciation-app | 48616975241 | 43 | 65 | 200 | 22% |
| code-app | code, evaluate | DEP-E01-S04 | depreciation-app | 48659521302 | 37 | 62 | 200 | 19% |
| retrospective | retrospective, evaluate | DEP | depreciation | 48758367479 | 52 | 93 | 200 | 26% |
| retrospective | retrospective, revise | DEP | depreciation | 48760174874 | 11 | 19 | 200 | 6% |
| retrospective | retrospective, evaluate | DEP | depreciation | 48768880140 | 81 | 114 | 200 | 41% |
| retrospective | retrospective, revise | DEP | depreciation | 48772130829 | 25 | 47 | 200 | 13% |

The runs are in `aidlc-sandbox/<repository>`. Every execution ended `success` with `stop_reason:
end_turn`, one `result` each, no subagent events, no usage-limit stop. Planning, Architecture and
the Retrospective ran on `claude-opus-5-5`, the others on `claude-sonnet-5-5`.

## The maximum per Agent

| Agent | Executions | Most requests | Its `num_turns` | `max_turns` then | `max_turns` now | Most requests of the limit then |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| planning | 1 | 17 | 32 | 100 | 100 | 17% |
| architecture | 2 | 43 | 86 | 100 | 150 | 43% |
| stories | 1 | 16 | 31 | 100 | 100 | 16% |
| design | 1 | 35 | 54 | 100 | 100 | 35% |
| code-service | 7 | 115 | 214 | 200 | 300 | 58% |
| code-app | 6 | 130 | 207 | 200 | 300 | 65% |
| retrospective | 4 | 81 | 114 | 200 | 200 | 41% |

No execution used two thirds of its limit: the highest is code-app's DEP-E01-S02, 130 of 200.
`num_turns` runs 1.4 to 2.4 times the requests (parallel tool calls), which is why the two Code
executions read "214 of 200" and "207 of 200" before ticket 81.

## Left out

- The Planning execution of 2026-12-07 (run 47844361355 of `aidlc`): an earlier Run, before the
  Vertical slice.
- The probes of ticket 79 (`transcript-probe-79*` of `aidlc`): not executions of the Run.
- The code-service job of run 48543483288 of `depreciation`: it failed at "Refuse agent
  configuration, then build the Agent's view", before the Agent ran, and left no transcript.
