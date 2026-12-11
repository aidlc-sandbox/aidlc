# 76: Adoption guide

**What to build:** `docs/adoption/`, the guide to installing and using the Product at Northwind Lending, describing the corporate target state only. Pages: README, prerequisites, github, jira, runtime, roles, operating a Run, writing the inputs. Numbered procedures with a "done when" check per step, each step marked Verified, Unverified or Corporate only. An acceptance checklist that absorbs step 4 of ADR-0013 and links the Roadmap's Wave 0. A table "What the sandbox did differently". For input authors, the rules of each kind of input (specification, Standard, Catalog entry, Devkit description) with its checking command and a worked example linking the Reference repository's copies. See the spec, section "Documents for people" (Adoption guide), "Further Notes" (Portability); user stories 129–130.

**Blocked by:** 73, 74

**Status:** resolved

- [x] Every page listed exists; every step has a "done when" check and a mark
- [x] Marks reflect the slice and the `gh-aw` proof loop (Verified only for what ran)
- [x] The move to Copilot reads as a checklist of settings: the corporate environment file, one secret, the regenerated `gh-aw` workflows
- [x] Nothing names the real company; nothing under `product/` names the guide

## Comments

**2026-12-08, from the Retrospective spec.** This ticket is best run after the tickets of the
[Retrospective](../../evaluation-stage/spec.md), and is not blocked by them. If the Product
steward Role exists by then (ADR-0018), the guide says who holds it, what it does at the
Retrospective's Gate and how an Improvement is carried into the Home or Reference repository.

**2026-12-08, from ticket 58.** Ticket 40 has the guide written "from the Portability lines of
the tickets". The implementation tickets (42 onwards) carry no Portability line. They record
what the corporate environment needs in two places:
- the **Portability section of each `docs/how-it-works/` page**;
- the **"Known limits" of their Comments**.

Read both, as well as `.scratch/release-1/cuts.md` (lines marked **sandbox**) and the Portability
section of `product/config/environments/setup-checklist.md`. One example: in the corporate
environment the repositories are private, and every `validate` job that reads with the home
repository's `GITHUB_TOKEN` cannot read them. That holds for start-run (the Reference
repository), provisioning and `scope` (the Delivery repository), and each needs a read-only App
token there. See the Portability sections of `repositories.md` and `run-and-next-work.md`.

**2026-12-08, from ticket 64.** The `agent` environment of a Run repository admits
`refs/pull/*/merge`, so any workflow file in a pull request from the same repository runs with
the App's key. Ticket 64's probe used exactly that for a fixture. It needs push access to the
repository, which already allows much more. Still, the corporate setup should admit only `main`
and the reusable workflows' own refs, or require the operator's approval on the environment.
Say so in the guide's setup.

**2026-12-11, resolved.** aidlc#85 (`72bc284`), then aidlc#86 (`cc9086c`).

**A defect found on the way, fixed in aidlc#85.** Start-run and provisioning wrote only
`CLAUDE_CODE_OAUTH_TOKEN` into the `agent` environment of every new Run repository, and failed
without it. On `gh-aw` the Agent's job in a Run repository reads `ANTHROPIC_API_KEY` or
`COPILOT_GITHUB_TOKEN` there. The proof loop (ticket 73) had set its API key by hand in its
proof repositories. Without the fix, the move to Copilot was not "settings only": start-run
would fail with no Claude token, and every Run repository would need the Copilot token by hand.
- `agentSecrets(environment)` in `core/repository-plan.ts` now names the model token from
  `runtime`, then from `engine` for `gh-aw`. Three tests.
- `start-run.yml` and `provisioning.yml` pass all three tokens.
- Updated: `repositories.md`, the Portability section of `agents-and-runtimes.md`, ADR-0013
  step 2 (amended).
- The stub tree was probed from `aidlc-sandbox/probe-79` (`tree.yml` at the branch, run
  48791427240): `skipped`, no startup failure.

**The marks.** Verified only for what one of three runs proved, read from their Comments:
- the slice (ticket 74): start-run run 48518364405; the `review` run 48524655801 dispatched by
  the Jira rule; the Jira mirror's run 48662294010; the report run 48662402602; the re-runs, red
  drafts, the Amendment and the tuning;
- the proof loop (ticket 73): the windows that changed only `runtime`, and the detection cost;
- the Retrospective (evaluation-stage 08): `depreciation#9`, its Revision, report run
  48775641776, and DEP-I06 carried as aidlc#83 and listed by `evidence` run 48783631850.

The Jira rule's error-email test (Jira checklist, step 9) was done on the sandbox before the
slice, by none of the three runs, so it is marked Unverified. So are:
- the `retrospective` dispatch's claim: its refusal was seen live in evaluation-stage 01;
- the revision limit and the usage limit, which the slice never reached.

**The Product steward.** `roles.md` says who should hold it and what it decides at the
Retrospective's Gate. Its "Looks at" links the Skill template's row, as every Role's does: ticket
40 asks for the per-Role checks to be linked, never copied. `operating-a-run.md`, step 9, is the
procedure for carrying an Improvement, as DEP-I06 was: `git apply --check`, the commit with its
trailer, regeneration in a second commit, a merge commit, and the `evidence` dispatch that lists
it as applied.

**Found for the Roadmap,** recorded on [ticket 77](77-roadmap.md):
- the reads private repositories need (`github.md`, step 9);
- one review token per Proxy reviewer;
- the `agent` environment's branch policy (ticket 64);
- `copilot-requests: write`;
- the home repository's `test`, which names the sandbox's Reference pin.

The Roadmap does not exist yet: the guide links `docs/roadmap.md` with no anchor, for its
Wave 0, its Early checks and its Accepted risks.

**How it was checked.**
- Every relative link and anchor of the eight pages resolves, except `docs/roadmap.md`.
- No configured value is repeated: values are linked to the reference page. The Roles' checks
  are linked, not copied.
- `grep` finds neither the real company name nor a person's name.
- `npm run typecheck`, `npm test` (740 pass) and `npm run check` passed locally, and `test`
  passed on both pull requests.

**Cut for speed**, as ticket 40 decided: templates for the inputs, a script that checks the
corporate setup, screenshots of the administration screens, and a translated version. All four
are already rows of the register of cuts.
