# 04: The Retrospective check

**What to build:** a pull request that carries a Retrospective cannot merge while it leaves a recorded problem unexplained. A pure core reads the front matter of `docs/retrospective.md` and the evidence pack committed next to it, and fails, naming each one, on: an event cited by no Finding; a friction Finding with no evidence or with evidence the pack does not hold; a "missed by the Gate" Finding that names no Artifact and rule; an unknown kind or cause; a duplicate identifier; a missing target where the cause requires one; an Improvement on a Finding with no actionable cause; Findings that share an Improvement with different cause or target; a "recurred after" that names no applied Improvement of the pack or one that did not change the Finding's target; a friction Finding that omits "recurred after" although an applied Improvement changed its target before its earliest event. It runs as `checks / retrospective` in every Delivery repository, with no token, passes on a pull request without a Retrospective, and is a required check of new Delivery repositories. It never judges whether a cause is right. See the spec, user stories 44–46; sections "The Retrospective Artifact" and "The Retrospective check".

**Blocked by:** 03

**Status:** resolved

- [x] One test case per failure, one for a complete Retrospective and one for a pull request without one
- [x] The output names every orphan event and every malformed Finding, not only the first
- [x] The baseline of the delivery kind requires the check; the ruleset golden file shows it
- [x] Live on a throwaway branch of the slice's Delivery repository: a hand-written Retrospective with one orphan event fails the check, and passes once a Finding cites it
- [x] Product documentation: the "artifact checks" page

## Comments

**2026-12-11, resolved by PR #76.** The core is `product/scripts/core/retrospective-check.ts`
(`checkRetrospective`), the executor `product/scripts/retrospective-check.ts`, the job
`retrospective` of `delivery-checks.yml`, required as `checks / retrospective` by the delivery
baseline. For ticket 05: the core exports the pack's path, `EVIDENCE_PACK` =
`docs/retrospective/evidence.json`, which the adapter must commit; `target` is a mapping
`{ repository: <owner/name>, path }`, the repository being the Home or the Reference repository
the pack's `improvements.read` names; `breaks` is `{ artifact, rule }`; `recurred-after` is the
trailer form `<delivery repository>#<improvement id>` of `improvements.applied`. Beyond the
spec's list the check also refuses identifiers not of the form `<code>-RETRO`, `<code>-Fnn`,
`<code>-Inn`, a `target` outside the Home and Reference repositories, and a `recurred-after`
applied after the Finding's earliest event (user story 32: "before the Finding's evidence").
Dates compare as instants, since commit dates carry an offset.

Verified live:
- the stub tree, probed from `aidlc-sandbox/probe-79` (`tree.yml` now with two skipped jobs,
  `aidlc.yml` and `delivery-checks.yml` at the branch), was `skipped`, not a `startup_failure`;
- on `aidlc-sandbox/depreciation`, throwaway branch `probe/retrospective-check` with the evidence
  pack of the `evidence` dispatch run 48671606425 (21 events) and a hand-written Retrospective of
  three Findings leaving `review:6281245901` out: draft PR depreciation#7 had
  `checks / retrospective` fail with exactly "event review:6281245901 (changes-requested, …) is
  cited by no Finding", every other check green; after a commit citing it, the check passed.
  The PR was closed without a merge and the branch deleted; the `aidlc` runs it woke ran `guard`
  only. The ruleset of `depreciation` was not touched: the check runs there without being
  required.
