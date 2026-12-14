# Adoption guide

How to install and use Northwind AI-SDLC at Northwind Lending: what to provide, how to set up
GitHub, Jira and the Runtime, what each [Role](../../GLOSSARY.md#workflow) does at its
[Gate](../../GLOSSARY.md#workflow), how a Run is operated and how its inputs are written. It
describes the [Corporate environment](../../GLOSSARY.md#environments) only. Where the
[Sandbox](../../GLOSSARY.md#environments) did something else, the table
[What the sandbox did differently](#what-the-sandbox-did-differently) says so; no step below
describes the sandbox.

No Agent reads this guide. It explains no mechanism and repeats no configured value: the
mechanism is in the [Product documentation](../how-it-works/README.md), every value is on its
[reference page](../how-it-works/reference.md), the reasons are in the
[architecture decisions](../adr/), and each term is defined in the [glossary](../../GLOSSARY.md).

## Reading order

Before anything else, whoever leads the move reads the [Early checks](early-checks.md): their
answers can change the design, so they come before the setup is invested in.

| You are | Read |
| --- | --- |
| Installing the Product (GitHub organization and Jira site administrators, DevOps) | [Prerequisites](prerequisites.md), [GitHub](github.md), [Jira](jira.md), [Runtime](runtime.md), then the [acceptance checklist](#acceptance-checklist) |
| Holding a Role | [Roles](roles.md), then [What happens at a Gate](../how-it-works/gate.md) |
| The operator, who starts and follows Runs | [Operating a Run](operating-a-run.md) |
| Writing a specification, a Standard, a Catalog entry or the Devkit | [Writing the inputs](writing-the-inputs.md) |

## The three marks

Every step of a procedure ends with a check a person can make by hand ("Done when") and one
mark:

- **Verified**: proven in the sandbox by one of three end-to-end runs, which the mark links:
  - the [Vertical slice][slice], a whole Run on the Claude Code adapter from the Plan to the
    merge of its last code, with the Planning Gate passed from Jira;
  - the [`gh-aw` proof loop][proof], one gate loop (a proposal, a "Request changes", the merge)
    on the `gh-aw` adapter with `engine: claude`;
  - the [Retrospective of the slice][retro], its Gate and one Improvement carried into the
    home repository with its trailer.
- **Unverified**: expected to work, never proven. The step says what would prove it.
- **Corporate only**: has no counterpart in the sandbox, such as a GitHub Enterprise Cloud
  setting or the Copilot token.

A step proven in the sandbox is proven on the sandbox's free accounts and public repositories.
Doing it again in the corporate environment is still a step, and its "Done when" check still
applies.

## The Preflight

The [Preflight](../how-it-works/preflight.md) checks that the environment is set up as the
environment file and the Product require. Run it before the first Run, and again after any
change to the organization, the Apps, the home repository's environments, Jira or the model
token:

- the operator starts the `preflight` workflow of the home repository, which proves the secrets
  of the home environments, the model token by one request per model alias;
- each owner runs the command with their own token for their checks
  (`--owner organization-owner`, `--owner jira-administrator`, ...), where the workflow's Apps
  are refused.

A `fail` or a `not configured` is fixed before a Run starts. A `check by hand` says what to look
at; the Preflight's report is the only complete list, the settings with no API included.

## Acceptance checklist

The first pass in the corporate environment, in this order. It turns Unverified and Corporate
only marks into Verified ones, and corrects the steps that turn out wrong in the same pull
request as the finding.

1. **The [Early checks](early-checks.md)**, before the setup is invested in: each one whose
   failure would change the design rather than a setting, with its fallback and who decides.
2. **Every Unverified and Corporate only step of this guide:**
   - [Prerequisites](prerequisites.md): steps 1 to 4, and 8;
   - [GitHub](github.md): steps 2, 4, 5, 7 and 9;
   - [Jira](jira.md): steps 2 and 6 to 8;
   - [Runtime](runtime.md): steps 1 to 6;
   - [Operating a Run](operating-a-run.md): steps 1 and 6, and the rows of
     [When something goes wrong](operating-a-run.md#when-something-goes-wrong) marked
     Unverified.

   Then [the Preflight](#the-preflight) is green from both its executors, and its only
   `check by hand` lines are settings with no API, or the Jira site's configuration that the
   administrator's `jira-site.ts plan` covers.
3. **The acceptance pass of the Runtime** (step 4 of
   [ADR-0013's checklist](../adr/0013-release-1-builds-both-runtime-adapters.md#the-move-as-a-checklist)),
   on `gh-aw` with `engine: copilot`:
   1. the same gate loop as the [proof loop][proof]: a proposal, one "Request changes" that
      starts a Revision, the merge, and the next Work item started by the merge; the body and
      the Revision's reply each end with the measured
      [Agent record](../how-it-works/agents-and-runtimes.md#the-agent-record-on-gh-aw), with
      turns, tokens and AI credits and no "Not read" row;
   2. then the Vertical slice with its five planted cases, on the synthetic specification,
      with the report read against the planted cases' key as the [slice][slice] read it. The
      pass reads a copy of the sandbox's Reference repository at its pinned tag, and needs the
      sandbox's `planted_cases` in the corporate environment file for its duration, since the
      report reads them from there ([Measuring](../how-it-works/measuring.md)); both go once the
      pass is over.
4. **Every "unverified on Copilot" row** of the
   [runtime mapping table](../../product/runtime-mapping.md) proven or fixed (step 5 of
   ADR-0013's checklist).
5. **Nothing that must stay the same has changed** (step 6 of ADR-0013's checklist): the Agent
   definitions, the Skills, the Product instruction file, `guard`, `advance`, "next work", the
   revision flow and the reviewers' gestures. A move that had to touch them means the design
   failed.
6. **The sandbox's Blockers come back with the company's Devkit.** The synthetic Devkit left out
   four parts of the quality bar, marked **sandbox** in the
   [register of cuts](../../.scratch/release-1/cuts.md#code-and-checks): static analysis,
   dependency and image vulnerability scanning, the container image build, and coverage of new
   and changed code. Check that a Target created from the company's scaffolders runs each of
   them in its `devkit` check, and that a Target fails when one fails.
7. **The private repositories' reads hold** ([GitHub](github.md), step 9): the first Run reads a
   private Delivery repository, private Targets and a private home repository with no job
   failing, and the `gh-aw` adapter's reads, still a Blocker of the
   [Roadmap](../roadmap.md#blockers-to-build), are built.
8. **The Accepted risks of the Roadmap are signed**, each by the Role the
   [Roadmap](../roadmap.md#accepted-risks) names, with its mitigation.

## What the sandbox did differently

The sandbox ran on free accounts and synthetic inputs, with one person in every Role. None of
these is a step of this guide; the **sandbox** lines of the
[register of cuts](../../.scratch/release-1/cuts.md) return in the corporate environment by
themselves, with its Devkit or its paid seats.

| In the sandbox | In the corporate environment |
| --- | --- |
| GitHub Free: every Run repository public, because Free enforces CODEOWNERS and rulesets only there; an organization interaction limit and an approval for fork pull requests stood in for privacy | GitHub Enterprise Cloud with private repositories, which need the reads of [GitHub](github.md), step 9; the interaction limit and the fork approval fall away |
| One ruleset per repository, created by start-run and provisioning | The same derived rulesets; an organization ruleset targeted by a custom property may add what the company enforces on every repository ([Repositories](../how-it-works/repositories.md#portability)) |
| The home repository's `main` ruleset had an admin bypass: the developer pushed documents directly, and kept "green before merge" for `product/` and `.github/` as a discipline | The bypass goes to a named release role only, so the required `test` binds every change to `product/` ([Testing](../how-it-works/testing.md#portability)) |
| One person held every Role. One approval satisfied several code-owner teams, so a Role was a request, not an enforced separation | Different people hold the Roles, and each `required_reviewers` rule separates their approvals ([Ownership](../how-it-works/ownership.md#portability)) |
| One machine account, the Proxy reviewer of the Functional Expert, was the only member of that team; the Functional Expert's holder was a mail alias on Jira Free. Only Planning was decided from Jira | One machine account per Role decided in Jira, each with a paid seat; the Role's team holds its GitHub holders as well (the **sandbox** Cut "A second Role deciding from Jira") |
| Jira Cloud Free, with its monthly Automation steps and its email limits | Jira Standard or Premium, where those limits do not apply ([Jira](../how-it-works/jira.md#portability)) |
| The Claude Code adapter on a Claude subscription, with usage credits off and the utilization windows as the budget | `gh-aw` on Copilot, with the organization's premium requests as the budget ([Runtime](runtime.md)) |
| The `gh-aw` adapter ran once, with `engine: claude` and an API key that was then deleted | `gh-aw` with `engine: copilot` and the Copilot token, for every Run |
| Synthetic inputs, with five planted cases and their key | Real inputs and no planted cases: the environment file names none, and the run report says so ([Measuring](../how-it-works/measuring.md#portability)) |
| The synthetic Devkit, with five declared deviations from the Standards, among them no authentication in the browser | The company's Devkit and scaffolders ([acceptance checklist](#acceptance-checklist), item 6) |
| The slice's Delivery repository existed before the Product steward Role: its Retrospective fell to the operator, and its required check `checks / retrospective` was added to its ruleset by hand ([Retrospective of the slice][retro]) | Every Delivery repository is created with the Product steward's ownership and the required check |
| Actions retention at the maximum public repositories allow ([reference](../how-it-works/reference.md#baseline-per-kind-of-repository)) | Retention follows company policy, and must outlive the Retrospective's reading of transcripts ([The Retrospective](../how-it-works/retrospective.md#transcripts)) |

## Portability

This guide is the portability work: it describes the corporate environment and marks what the
sandbox could not prove. It moves with the home repository and renders the same on GitHub
Enterprise Cloud. The first corporate setup works through the acceptance checklist, turns
Unverified into Verified, and corrects the steps that turned out wrong.

[slice]: ../../.scratch/release-1/issues/74-run-the-vertical-slice.md
[proof]: ../../.scratch/release-1/issues/73-gh-aw-proof-loop-on-engine-claude.md
[retro]: ../../.scratch/evaluation-stage/issues/08-the-retrospective-of-the-vertical-slice.md
