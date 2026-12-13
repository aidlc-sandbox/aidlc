# 01: A security analyzer of workflows (`zizmor`)

**What to build:** the home repository's workflow `test` runs `zizmor` over every workflow and
action of the home repository, `.github/` and `product/` alike, generated `gh-aw` locks
included, and fails on a finding. The tool is pinned like the Product's other tools. Its
findings on today's workflows are triaged once, in this ticket. Each is either fixed, or
suppressed in the tool's configuration with a one-line reason that names the finding and why
it does not apply. No finding is left unexplained. It comes first so that every later ticket
of this feature changes workflows under the check. See the register of cuts' row "A security
analyzer of workflows (`zizmor`)"
([How the product itself is tested](../../release-1/issues/38-how-the-product-itself-is-tested.md))
and the map [Sandbox before production](../../sandbox-before-production/map.md), "Ready to hand
off".

**Takes up a Cut:** "A security analyzer of workflows (`zizmor`)". The Roadmap moves it from
the Blockers to build to Taken up, and the register of cuts marks it, in the same pull request.

**Blocked by:** none

**Status:** resolved

- [x] `test` runs the pinned `zizmor` over every workflow and action, and a planted finding makes it fail
- [x] Every finding on `main` is fixed or suppressed with its reason, recorded below
- [x] The generated `gh-aw` locks pass, or their findings are suppressed at the source the generator owns, never by editing a lock
- [x] Product documentation: the page on how the Product is tested names the check; the Roadmap and the register of cuts

## Triage

`zizmor` 1.33.1, offline, over `.github/` and `product/`: 68 findings on `main` at ddb0bb6.
The reasons are in `.github/zizmor.yml`, one per rule and one per line entry.

| Audit | Where | Count | Decision |
| --- | --- | --- | --- |
| `dependabot-cooldown` | `dependabot.yml`, both ecosystems | 2 | Fixed: a cooldown of 7 days |
| `github-app` (High) | the agent App's read-only tokens in `agent`, `evaluate`, `evidence`, `jira-mirror`, `report`, `review`; the provisioning App's tokens in `provisioning` and `start-run` | 13 | Accepted by line: the Run's repositories are named only at runtime, and provisioning creates them with the App's set (ADR-0008) |
| `unpinned-uses` (High) | the four skeleton stubs, `@main` | 4 | Accepted by line: the stubs call the Product at `main` (ADR-0008); a pinned tag is its own Cut |
| `dangerous-triggers` (High) | the two `aidlc.yml` stubs, `issue_comment` | 2 | Accepted by line: a comment starts a Revision; the home jobs guard on the login (workflow invariants) |
| `secrets-inherit` | `agent`, `aidlc`, `evaluate`, `retrospective`, `start-run`, the stubs | 14 | Accepted by file: environment secrets arrive only through `inherit`, and no other secret exists (ADR-0008) |
| `self-repository` | the job-level `./` calls of home workflows | 14 | Accepted by file: GitHub takes them from the caller's commit; `$/` would change how every Run resolves the Product |
| `adhoc-packages` | `agent.yml` and the seven `gh-aw` locks, `npm install -g` of the pinned CLI | 15 | Accepted by file: a global install cannot lock; in the locks the `gh-aw` compiler writes it |

The 83 findings the `gh-aw` locks already suppress inline, which the compiler writes, stay as they are.

## Comments

- **Verified live, in [pull request 90](https://github.com/aidlc-sandbox/aidlc/pull/90).**
  683fe7a planted `.github/workflows/planted.yml`, a checkout that keeps its credentials
  (`artipacked`): [`test` failed](https://github.com/aidlc-sandbox/aidlc/actions/runs/49160374011)
  at "zizmor on every workflow and action" only, exit 13, every earlier step green. 44721bc
  reverted it and [`test` passed](https://github.com/aidlc-sandbox/aidlc/actions/runs/49160480069).
  The binary's SHA256 matches the release's own asset digest.
- **The locks' findings live in `.github/zizmor.yml`, not in the generator.** The `gh-aw`
  compiler writes the CLI's install itself, so nothing the generator owns can carry the
  suppression. No lock is edited, and a fresh generation keeps passing.
- **Offline, by choice.** The online audits fail on the skeletons' `__HOME_REPOSITORY__`
  placeholder and would tie the required check to the GitHub API and to advisories published
  after a merge. Run online on `.github/` with a token, they found nothing more. SHA pinning is
  already a workflow invariant, and Dependabot proposes the updates.
- **Collection.** `zizmor .` collects only the root `.github/`, so the step names `.github` and
  `product`. `product/` has no `action.yml`, only the skeletons' stubs.
- **Line entries are brittle on purpose.** An edit above an accepted High finding makes `test`
  fail until the entry follows it. The next tickets that touch `agent.yml`, `provisioning.yml`
  or `start-run.yml` will meet it; the testing page says so.
- **Not built:** a unit test. Nothing in `checks/` or `product/scripts/` changed.
