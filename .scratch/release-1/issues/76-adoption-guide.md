# 76: Adoption guide

**What to build:** `docs/adoption/`, the guide to installing and using the Product at Northwind Lending, describing the corporate target state only. Pages: README, prerequisites, github, jira, runtime, roles, operating a Run, writing the inputs. Numbered procedures with a "done when" check per step, each step marked Verified, Unverified or Corporate only. An acceptance checklist that absorbs step 4 of ADR-0013 and links the Roadmap's Wave 0. A table "What the sandbox did differently". For input authors, the rules of each kind of input (specification, Standard, Catalog entry, Devkit description) with its checking command and a worked example linking the Reference repository's copies. See the spec, section "Documents for people" (Adoption guide), "Further Notes" (Portability); user stories 129–130.

**Blocked by:** 73, 74

**Status:** ready-for-agent

- [ ] Every page listed exists; every step has a "done when" check and a mark
- [ ] Marks reflect the slice and the `gh-aw` proof loop (Verified only for what ran)
- [ ] The move to Copilot reads as a checklist of settings: the corporate environment file, one secret, the regenerated `gh-aw` workflows
- [ ] Nothing names the real company; nothing under `product/` names the guide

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
