# `max_turns`

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved
Blocked by: 08

## Question

Are the `max_turns` tuned on 2026-12-10 (Code 300, Architecture 150, from `num_turns` read as
turns) kept, put back to 200 and 100, or set from the model requests
[Recount the slice's model requests](08-recount-the-slices-model-requests.md) measured, with a
margin? The limit should stop a runaway execution and stay a signal; a limit that never fires
is neither.

## Answer

Decided on 2026-12-11, from the table of
[Recount the slice's model requests](08-recount-the-slices-model-requests.md) and the durations
of four of its transcripts.

- **Code goes back to 200 and Architecture to 100; the other limits stay** (Planning, Stories
  and Design 100, the Retrospective 200). The raise of aidlc#72 was read from `num_turns`, not
  from the requests `--max-turns` counts. The old limits held all 22 executions with at least
  1.5 times the largest count (code-app 130 of 200; Planning 17 of 100). Lowering the roomy ones
  now (Planning, Stories, Design: one execution each, on a small slice) would risk stopping the
  first corporate Run for nothing.
- **The two limits stop different things.** The `timeout` stops slow work; `max_turns` stops a
  fast loop of short requests before the `timeout` does. Paces seen: code-service 115 requests in
  17.6 min (about 9 s each), code-app 130 in 36.4 min (about 17 s), Architecture 43 in 17.9 min
  (about 25 s), the Retrospective 81 in 9.4 min (about 7 s). At code-app's pace 200 requests take
  about 57 minutes, so a higher limit would only hand the stop to the 60-minute `timeout`.
  Architecture and code-app used about 60% of their `timeout`: a fact to watch, not to change on
  a small slice.
- **One tuning rule, written in `measuring.md`, applied after the first corporate Run and after
  each Run since:** an Agent's `max_turns` is twice its largest count of requests, rounded up to
  the next 50; its `timeout` is 1.5 times its longest execution, rounded up to the next 10
  minutes; and `max_turns` stays below the requests the `timeout` would allow at the fastest pace
  seen for that Agent, so that on a loop it fires first.
- **No new warning.** The Agent record's "N of M turns" and the `error_max_turns` stop with its
  "Work item stopped" comment are the signal; a limit tuned by the rule is one that fires on a
  loop.
- **Implementation (one ticket for the ordering ticket):** `max_turns` 200 in `code-service.md`
  and `code-app.md`, 100 in `architecture.md`; `npm run generate:gh-aw -- sandbox`; the rule in
  `measuring.md`, and the pages that state the raise. It takes up no Cut.

**Portability:** the rule reads the Agent record's requests and durations, so it holds wherever
the record counts requests: the Claude Code adapter today, `gh-aw`'s `engine: claude` once its
Agent record is built (it passes the same `--max-turns`); `engine: copilot` counts on its own
terms, unverified in the runtime mapping table.
