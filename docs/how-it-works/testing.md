# Testing

The Product is tested only where it can be tested without GitHub, Jira or a model
([ADR-0017](../adr/0017-the-product-is-tested-at-its-deterministic-core.md)). Runs call the
Product at `main`, so a broken `main` breaks a Run in progress; the required workflow `test`
keeps it green.

## Pure cores and thin executors

Every script of the Product is TypeScript, run by Node.js with type stripping, so there is no
build step. Only erasable syntax is allowed: no `enum`, `namespace` or parameter properties,
and imports name their `.ts` file. Each script is split in two:

- a **pure core** that turns a snapshot of what GitHub and Jira returned into a list of
  intended actions;
- a **thin executor** that reads the snapshot and applies the actions.

Tests call the core only, with `node:test` and hand-written fixtures shaped like the answers
the prototypes saw, one case per rule named in a ticket or an ADR. Executors and workflows are
never tested on their own: the Run of the Vertical slice in the sandbox is their only test.

One exception: the Agent record on `gh-aw` is read from files `gh-aw` writes and the sandbox
cannot write again, since it pays for no engine. Its tests read the artifacts of two real runs,
copied unchanged into `checks/fixtures/gh-aw-runs/` before they expired, with the engine's own
transcript to check them against ([Agents and Runtimes](agents-and-runtimes.md#the-agent-record-on-gh-aw)).
They live outside `product/`, whose scripts every Agent's view carries.

The static checks of the home repository follow the same split. Their cores live in `checks/`
and read a snapshot of files; `checks/run.ts` reads the working tree and runs them.

## The workflow `test`

`.github/workflows/test.yml` runs on every pull request and every push to `main`. The ruleset of
`main` requires its job `test`, which holds no secret. A job before it, `reference`, reads the
Reference repository's index files at the tag that the environment of the home repository's
variable `AIDLC_ENVIRONMENT` pins, with the agent App's read-only token narrowed to that
repository, and hands them over as an artifact: the workflow's own token reads no other private
repository. It builds nothing, and it runs in the `agent` environment, which therefore admits
the pull requests' merge refs ([GitHub](../adoption/github.md), step 6).

| Step | What it catches |
| --- | --- |
| `tsc --noEmit` | A wrong field in a snapshot or an action, in scripts, tests and fixtures |
| Unit tests | A core that decides wrongly for a rule |
| `gh-aw` generation | A committed `gh-aw` source or lock file that differs from a fresh generation, for the environment the home repository's variable names, with the pinned `gh-aw`, or that does not compile ([Agents and Runtimes](agents-and-runtimes.md#how-the-gh-aw-adapter-runs-an-agent)) |
| `actionlint` | A malformed home workflow; the generated lock files are left to `gh aw compile` |
| `zizmor` | A security finding of [`zizmor`](https://docs.zizmor.sh/audits/), offline and at the version the workflow pins, in any workflow or action of `.github/` or `product/` (the skeletons' stubs and the generated `gh-aw` lock files included) or in the Dependabot configuration, that its configuration `.github/zizmor.yml` does not accept with a reason |
| Reference index files | Nothing by itself: it puts the index files that `reference` read into `.reference/`, so that the configuration check can read them for the Agent definitions' `reads` |
| Workflow invariants | An Agent job (one that runs an Agent, or holds the `agent` environment for more than minting read-only tokens with the agent App's key) outside the `agent` environment, without the login guard (on `github.actor` and `github.triggering_actor`, with no `||`, and with a status function only next to the job's own guard) or with more than read permissions; `pull_request_target`; a workflow, or a job with steps, that grants the run's token write outside a generated `gh-aw` lock file; a job that calls a generated `gh-aw` workflow without the login guard, or that calls a workflow reaching one and grants other than what its jobs ask for, and any other calling job that grants write; a workflow that, with all it calls, each as often as it is called, passes the size GitHub starts a run within; an action or another repository's reusable workflow not pinned by SHA, also inside local composite actions; a skeleton stub that does not pass `secrets: inherit`; the `gate` environment or the Proxy reviewer's token in any job but the guarded `record` of `review`; a job that GitHub skips because a job before it, a dependency's dependency included, was skipped by a condition that is no login guard, when it neither repeats that condition nor says a status function |
| Reads of private repositories | An `actions/checkout` of another repository than the workflow's own or the home repository with no `token:` or with the workflow's own, and the workflow's own token as `GH_TOKEN` of a Product script that reads another repository; the generated `gh-aw` lock files are not checked yet ([GitHub](../adoption/github.md), step 9) |
| Skill structure | A Skill without numbered steps, a linked template or a self-check |
| Documents for people | A file under `product/` that links to or names the Product documentation, the Adoption guide or the Roadmap |
| Configuration schemas | A `product.yaml`, environment file or Agent definition that breaks its JSON Schema under `product/schemas/`; a missing environment file; an Agent definition whose `name` is not its file name, that names a missing Skill, has a command prefix that cannot become an allow rule, a `writes` glob the [path check](guardrails-and-audit.md#after-the-agent-the-path-check) cannot read, a kind of Reference material no index file defines, or a Planning or Stories definition that reads the Catalog |
| Reference page | A [reference page](reference.md) that differs from what `product/` renders |
| Derived ownership | A golden file of CODEOWNERS or ruleset under `checks/golden/` that differs from what `product/` derives, is missing or is derived from nothing |
| Specification index | A golden [Specification index](specification.md) of the synthetic specification that differs from what the index core builds, or a fixture that no longer conforms |

```mermaid
flowchart LR
  pr[Pull request or push to main] --> reference["job reference (agent): the Reference index files"]
  reference -- artifact --> test[job test, no secret]
  test --> tsc[tsc --noEmit]
  test --> unit[node:test on the cores]
  test --> ghaw[gh-aw generation, no drift]
  test --> lint[actionlint]
  test --> zizmor[zizmor]
  test --> refco[Reference index files into .reference/]
  refco --> checks[checks/run.ts]
  checks --> inv[Workflow invariants]
  checks --> reads[Reads of private repositories]
  checks --> skills[Skill structure]
  checks --> docs[Documents for people]
  checks --> config[Configuration schemas]
  checks --> ref[Reference page]
  checks --> own[Derived ownership]
  checks --> spec[Specification index]
```

Locally, run `npm ci`, then `npm run typecheck`, `npm test` and `npm run check`. Before
`npm run check`, check out the Reference repository into `.reference/` at the tag that
`node checks/reference-pin.ts sandbox` names, with a token that can read it: without it, the configuration check reports every
Agent definition that `reads` Reference material. The `gh-aw` generation, `actionlint` and
`zizmor` run only in CI, unless run by hand.

A new `zizmor` finding is fixed, or accepted in `.github/zizmor.yml` with a reason that names
it and says why it does not apply. A finding in a generated `gh-aw` lock file is accepted there
too, never by editing the lock. A High finding is accepted by its line, so an edit above that
line makes `test` fail until the entry follows it.

## Generated files

The reference page, the golden files of the [ownership](ownership.md) generators and the golden
[Specification index](specification.md) are generated, never written by hand. After a change to `product/`, `npm run generate` writes them
again, and the pull request carries both. A change to an Agent definition, a Skill or the
Product instruction file also changes the `gh-aw` workflows: `npm run generate:gh-aw -- sandbox`
writes and compiles them again, with the `gh-aw` the sandbox environment file pins; `gh aw version`
must be that version. The golden files use the real `product.yaml` and the
sandbox environment file, one CODEOWNERS and one ruleset per kind of repository. The golden index
is built from `checks/fixtures/specification/depreciation.md`, a copy of the synthetic
specification at the Reference repository's first tag; the copy changes only when that tag
does. The schema of the
repository manifest has no file to check in the home repository; its tests check it on
fixtures, and provisioning validates each Delivery repository's manifest against it.

## What is not tested here

- **Agents** are checked only by the planted cases read in the
  [run report](measuring.md#the-other-sections). When a Skill changes, its Stage is run again by
  hand on the slice.
- **The Retrospective's Agent**, the judge, is checked only by `checks / retrospective`, by its
  Gate, and by hand on the Vertical slice against the planted cases' key, in both directions:
  every failed planted case is a Finding, and a planted case that passed produces none. Its view
  is tested at the core: the pack, the two diffs, the Run's transcripts, the whole Product and
every Target's `main`,
  and nothing of the tooling that builds the home repository
  ([`retrospective-work.ts`](../../product/scripts/core/retrospective-work.ts)).
- **The workflow tree's size** is measured by the workflow invariants, but whether GitHub starts
  a run is seen only by starting one: before a change to the home workflows is merged, a
  throwaway repository calls the branch's stubs with every job skipped, and the change is merged
  only if that run is not a `startup_failure`.
- **A step that needs the `agent` environment's secrets** is tried before the merge from a draft
  pull request of the home repository, never merged, that carries a throwaway workflow: the
  environment admits a pull request's merge ref
  ([reference](reference.md)). The trial runs what the Agent's Skills run, the self-check
  included, since a fix that passes the failing command can break the one next to it.
- **A job run by hand** on a developer's machine takes its environment from the `env` of that
  job and step in the workflow, never from what the script reads. A variable the script needs
  and the step does not set is a defect of the workflow, and only such a run shows it.
- **Changes to `product/` and `.github/`** go through a pull request. The admin bypass of the
  ruleset stays for `.scratch/` and `docs/`; for the developer, green before merge on the
  Product is a discipline, since the bypass also passes the check.

## Portability

Nothing here depends on the sandbox. On GitHub Enterprise Cloud the workflow `test` runs the
same, reading the Reference pin of the corporate environment file, and the ruleset bypass goes
to a named release role, so the required check binds every change to `product/`. Its
`reference` job needs the home repository's `agent` environment to admit the pull requests'
merge refs ([GitHub](../adoption/github.md), step 6).
