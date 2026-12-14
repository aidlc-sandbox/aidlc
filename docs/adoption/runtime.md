# Runtime

The corporate environment runs every Agent through the `gh-aw` adapter on the Copilot engine.
The move from the sandbox's Claude Code adapter is a checklist of settings: the corporate
environment file, one secret, and the regenerated `gh-aw` workflows, committed
([ADR-0013](../adr/0013-release-1-builds-both-runtime-adapters.md#the-move-as-a-checklist)). No
Agent definition, Skill, Product instruction file, evaluation or reviewer's gesture changes. How
the adapter runs an Agent is on [Agents and Runtimes](../how-it-works/agents-and-runtimes.md#how-the-gh-aw-adapter-runs-an-agent),
and what is proven of each of its parts is the
[runtime mapping table](../../product/runtime-mapping.md).

Do [GitHub](github.md) first. The marks are explained in the
[guide's README](README.md#the-three-marks).

## Procedure

### 1. The corporate environment file

`product/config/environments/corporate.yaml` already names `runtime: gh-aw` and
`engine: copilot`. Give every `null` a value, through a pull request:

- `versions.gh_aw`: the `gh-aw` release to pin. `versions.claude_code_cli` is read only on
  `engine: claude`;
- `threat_detection`: on, as `gh-aw`'s default, or off. Detection runs the engine once more
  after each execution, with the Agent's model: in the proof loop it cost 0.37 USD after a
  proposal of 1.81, and 0.33 after a Revision of 0.65 ([proof loop][proof], Cost). It opens no
  issue of its own, and the path
  check, not detection, is what stops a change;
- the `github`, `roles` and `jira` values that [GitHub](github.md) and [Jira](jira.md) produce.

`planted_cases` stays `null`: the inputs are real.

- **Done when:** `npm run check` passes, and `npm run generate` shows no _unknown_ on the
  [reference page](../how-it-works/reference.md#environments) for the corporate environment.
- **Corporate only.**

### 2. The Copilot token

Signed in as the Copilot token's account ([Prerequisites](prerequisites.md), step 2), create a
fine-grained personal access token owned by the user account, with the account permission
Copilot Requests set to Read and nothing else. `gh-aw` refuses an OAuth token and a GitHub App's
token for this secret. Put it, as `COPILOT_GITHUB_TOKEN`, in the home repository's `agent` and
`provisioning` environments ([GitHub](github.md), step 6). Start-run and provisioning write it
into the `agent` environment of every Run repository they create from then on. It gives model
access only: every pull request stays the agent App's.

A Run repository created before the switch holds the Claude token instead. Switch between Runs,
or put the Copilot token in each such repository's `agent` environment by hand.

- **Done when:** `gh api repos/<organization>/<home>/environments/agent/secrets -q '.secrets[].name'`
  and the same for `provisioning` list `COPILOT_GITHUB_TOKEN`, and the token's account shows an
  active Copilot licence.
- **Corporate only.** `gh-aw`'s documentation also describes a workflow permission,
  `copilot-requests: write`, that bills Copilot to the organization with no personal token. The
  generator does not use it; whether the pinned `gh-aw` supports it is not known. It is an
  [Unscheduled](../roadmap.md#unscheduled) Cut of the Roadmap, promoted before production if the
  company forbids personal tokens.

### 3. Generate the `gh-aw` workflows and commit them

With the `gh-aw` release the environment file pins installed, from the root of the home
repository:

```sh
npm run generate:gh-aw -- corporate
```

It writes one source per Agent definition, `.github/workflows/aidlc-agent-<agent>.md`, compiles
each into its lock file, and updates `gh-aw`'s `actions-lock.json`. Commit all of them, with the
corporate values of step 1, in one pull request. The home repository's `test` regenerates them
for the environment `AIDLC_ENVIRONMENT` names, with no secret, and fails on any difference or
compile error ([How the Product is tested](../how-it-works/testing.md)).

- **Done when:** `test` passes on the pull request with `AIDLC_ENVIRONMENT` set to `corporate`,
  and a stub's whole tree starts: a Run repository's workflow that calls the branch's `aidlc`
  workflow with every job skipped (`if: false`) has no startup failure.
- **Unverified.** The proof loop generated, compiled and ran these workflows with
  `engine: claude` ([proof loop][proof]); with `engine: copilot` they have been compiled by
  neither `test` nor a person. The home repository's `test` also names the sandbox's Reference
  pin, which [GitHub](github.md), step 9, lists among the reads to change.

### 4. Models, effort and the budget

Each Agent definition names `opus` or `sonnet`, and an effort; on `engine: copilot` the alias is
resolved against the organization's Copilot catalog, and the effort becomes a `?effort=` suffix
on it ([reference](../how-it-works/reference.md#agent-definitions)). The budget is the
organization's premium requests, which replace the subscription's usage limit: a stopped Agent's
"Work item stopped" comment says that the compiled workflow failed and points to the run and to
`gh aw audit` ([The Run and "next work"](../how-it-works/run-and-next-work.md#portability)).

After the first Run's Planning and Architecture, read their usage in their Agent records and
the organization's Copilot usage, extrapolate Code, and tune model, effort, `max_turns` and
`timeout` once, by hand, through a pull request, as the slice did from its report
([slice][slice], "the tuning"). On `gh-aw` the run report reads duration, turns and tokens
from the Agent record, measured after each run; the cost in AI credits is in each record, not
in the report ([Measuring](../how-it-works/measuring.md#portability)).

- **Done when:** a proposal of each of the two models runs on Copilot with the model its record
  names, and the tuning's pull request is merged.
- **Unverified.** The [Preflight](../how-it-works/preflight.md)'s `engine.model-request` for the aliases; the effort
  suffix, `max_turns` and the message of the premium-request limit are "unverified on Copilot"
  rows of the [mapping table](../../product/runtime-mapping.md).

### 5. The acceptance pass

The gate loop of the proof loop, then the Vertical slice with its five planted cases, on
`engine: copilot`: item 3 of the guide's
[acceptance checklist](README.md#acceptance-checklist).

- **Done when:** the gate loop's three executions publish as they did with `engine: claude`, and
  the slice's report shows all five criteria and the planted cases read against their key.
- **Unverified.** The proof loop ran this gate loop with `engine: claude`: a first proposal
  that published nothing until the adapter was fixed, a proposal, a Revision and a merge that
  started the next Work item ([proof loop][proof]). The slice ran only on the Claude Code
  adapter ([slice][slice]).

### 6. The mapping table's unverified rows

Turn every "unverified on Copilot" row of the [runtime mapping table](../../product/runtime-mapping.md)
into a proven one, or fix the adapter: model aliases, effort, `max_turns`, denials, the
transcript. Each row the acceptance pass proves changes its state in the same pull request as
this guide's mark.

- **Done when:** no row of the table reads "unverified on Copilot".
- **Unverified.** Step 5 of ADR-0013's checklist.

### 7. Nothing else changed

Compare the home repository at the move's last commit with the released tag it started from.

- **Done when:** the comparison shows no change to `product/agents/`, `product/skills/`,
  `product/AGENTS.md`, `guard`, `advance`, "next work", the revision flow or the reviewers'
  gestures: only the environment file, the generated workflows and the pages that show them.
- **Verified** ([proof loop][proof]) with `engine: claude`: each of the loop's three windows was
  a pair of pull requests that changed `runtime` and the generated reference page, nothing else.
  The fixes the loop found (#59, #64) went into the adapter before the switch, never into the
  definitions or Skills.

## Portability

The Claude Code adapter stays on `main` as the sandbox's test bench and is not ported. The
`copilot -p` fallback is a row of the mapping table and a Cut, promoted before production only
if the gate loop on `gh-aw` with `engine: copilot` fails
([Early check 1](early-checks.md#1-the-gate-loop-on-copilot)).

[slice]: ../../.scratch/release-1/issues/74-run-the-vertical-slice.md
[proof]: ../../.scratch/release-1/issues/73-gh-aw-proof-loop-on-engine-claude.md
