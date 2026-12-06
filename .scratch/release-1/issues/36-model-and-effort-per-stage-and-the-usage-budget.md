# Model and effort per stage, and the usage budget

Map: [Release 1 map](../map.md)
Type: grilling
Status: open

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
