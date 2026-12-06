# Model and effort per stage, and the usage budget

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved

## Question

Which model does each Agent use, with which limits, and does a full pass of the vertical
slice fit in the subscription's usage allowance?

Decide:

- **The model of each of the six agent definitions.** Only `opus` or `sonnet` (ADR-0013);
  `sonnet` for all until decided.
- **Effort,** if the agent definition should carry it and how each runtime adapter maps it.
- **`timeout` and `max_turns`.** They start at 30 minutes and 100 turns for document Agents
  and 60 and 200 for code Agents.
- **The budget of a full pass.** How many Agent executions the slice needs, Revisions
  included, and an estimate against the allowance that CI shares with the developer's own
  work.
- **What happens at the limit.** A run that hits it fails until the reset. Whether the slice
  is paced by hand, and what the developer does not run meanwhile.
- **How the values are tuned** once real executions exist, and from which numbers of the run
  report.

## Comments

**2026-12-06, graduated from the map's "Not yet specified".** Known so far:

- The values land in the `model` field of each agent definition ("Product configuration"),
  next to `timeout` and `max_turns` (ADR-0012, "When an agent cannot converge").
- The run report sums the Agent records per Stage ("Measuring the success criteria").
- Floor measured by the walking skeleton: a dummy Sonnet run is about 30 seconds and 120k to
  170k mostly cached tokens. The limit was not reached in about 18 runs in two hours.
- On the slice at most three Agents run at once, plus Revisions, and nothing limits them
  globally ("Stage orchestration").

## Answer

Planning and Architecture run on `opus` with high effort; every other Agent runs on `sonnet`
with medium effort. The budget of a full pass is counted now and measured on the first two
Stages, never guessed as a percentage. Nothing paces the slice but the Gates. Decided with the
developer on 2026-12-06; nothing here was run. No glossary change. No new ADR: every value is
one line of an agent definition. ADR-0010, ADR-0012 and ADR-0013 gain one amendment line
each.

**Facts this rests on** (checked on 2026-12-06)

- The developer's subscription is Max 5x. Anthropic publishes no absolute numbers for it.
- Opus 5.5 and Sonnet 5.5 default to `medium` effort. The CLI takes `--effort` or
  `CLAUDE_CODE_EFFORT_LEVEL` (low, medium, high, xhigh, max).
- `gh-aw` has no effort field. On `engine: claude` it can be passed through `engine.env` or
  `engine.args` (unverified). On `engine: copilot` an `?effort=` suffix on the model alias
  becomes `--reasoning-effort`.
- `claude -p --output-format stream-json` emitted a `rate_limit_event` with the five-hour and
  seven-day utilization and their `resetsAt`, far from the limit. Seen on one run;
  undocumented.
- The account reports `overageStatus: rejected` (`out_of_credits`), so a run at the limit
  stops. No CLI flag forbids usage credits.

**Model and effort per agent definition**

| Agent | `model` | `effort` | `timeout` (minutes) | `max_turns` |
| --- | --- | --- | --- | --- |
| `planning` | `opus` | `high` | 30 | 100 |
| `architecture` | `opus` | `high` | 30 | 100 |
| `stories` | `sonnet` | `medium` | 30 | 100 |
| `design` | `sonnet` | `medium` | 30 | 100 |
| `code-service` | `sonnet` | `medium` | 60 | 200 |
| `code-app` | `sonnet` | `medium` | 60 | 200 |

- Planning and Architecture read the whole specification, cut the epics and make the catalog
  consultation, once per run: judgment matters most there and costs least. Code is most of the
  executions and the most turns, and the Standards and CI checks bound its quality.
- A Revision uses its Agent's values.
- **The `effort` field** is new and optional in the front matter: `low`, `medium` or `high`,
  `medium` when absent. `xhigh` and `max` are refused: Copilot may lack them and they spend
  the allowance fastest.
  - Claude Code adapter: `--effort <value>`.
  - `gh-aw` generator: `CLAUDE_CODE_EFFORT_LEVEL` in `engine.env` with `engine: claude`, and
    `?effort=<value>` on the model alias with `engine: copilot`.
  - `product/runtime-mapping.md` gets its row: proven on the CLI once the adapter runs it,
    unverified on Copilot.

**Subscription utilization in the Agent record**

- The Claude Code adapter reads the last `rate_limit_event` of each execution and writes into
  the Agent record the five-hour and seven-day utilization at the end of the run, with their
  `resetsAt`.
- The event is undocumented: when it is missing the fields stay empty and the job does not
  fail. On `gh-aw` the fields do not exist, as ADR-0013 already accepts for the Agent record.
- The run report's "Agent usage per Stage" ("Measuring the success criteria") adds the
  utilization deltas between consecutive executions, summed per Stage. Interactive work in
  the same window also moves the numbers, so a delta is an upper bound.

**The budget of a full pass**

- Count: Planning 1, Architecture 1, Stories 1, Design 1, and one Code Work item per story and
  Target. With an epic of about five stories, three or four of them with a user interface,
  that is about 8 Code Work items and **about 12 proposals**. With one Revision per Work item
  on average, **about 24 executions**.
- Floor: a dummy Sonnet execution took about 30 seconds and 120k to 170k mostly cached tokens,
  and about 18 of them in two hours did not reach the limit.
- Code is expected to dominate: most executions, the longest, with builds and tests in the
  loop.
- No percentage is estimated in advance. After the Planning and Architecture executions the
  developer reads their utilization deltas and extrapolates Code before approving the
  Architecture pull request. Nothing else changes with the result: the slice may simply span
  several five-hour windows.

**Pace and the limit**

- The product sets no pace and no global limit (the cut of "Stage orchestration" stays). The
  Gates already pace the run: a Stage starts only after a merge.
- The peak is Code: up to three Agents at once plus Revisions. While Code runs the developer
  starts no heavy interactive session, for example a wayfinder session on Opus; light work
  stays possible.
- At the limit the job fails and its Work item is stopped with "re-run after the reset"
  ("When an agent cannot converge"). Recovery is the manual re-run.
- **Usage credits stay closed.** In the sandbox prerequisites: claude.ai Settings > Usage has
  usage credits off, or a monthly spend limit of 0, checked once by hand, because the CLI
  cannot enforce it. Otherwise a run at the limit could continue on paid credits.

**How the values are tuned**

Once, by hand, after the slice, from "Agent usage per Stage" of the run report and from
**First-pass approval** per Work item type. No automatic tuning.

- `timeout` or `max_turns` goes up when an execution stopped on it while converging.
- It goes down to about twice the highest observed value when no execution came near it.
- A Stage moves from `sonnet` to `opus`, or its effort goes up, when its First-pass approval
  is low and its Revisions ask for substance, not form.
- Planning or Architecture moves down to `sonnet` if their utilization deltas turn out to
  weigh on the budget and their First-pass approval is high.

**Nothing was cut for speed.**

**Portability:** the agent definitions move unchanged. On Copilot the `opus` and `sonnet`
aliases resolve against the Copilot catalog and effort becomes `--reasoning-effort` through
the alias suffix, unverified until the move. The subscription utilization fields do not exist
there; premium requests are counted and capped by the organization, and the corporate
environment decides its budget. The usage-credit prerequisite is sandbox-only.
