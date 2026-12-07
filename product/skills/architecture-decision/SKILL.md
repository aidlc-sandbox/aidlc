---
name: architecture-decision
description: Decide how a Run's Bounded context is built, as architecture decisions with one Catalog consultation, and propose the repository manifest of its new Targets.
---

# Architecture decisions

An **architecture decision** records one consequential choice: its Context, the Decision, the
Considered options and the Consequences, in prose a reviewer can judge against the Standards. A
**Target** is a repository the Run creates: a `service` (a microservice, which owns its data and
publishes a Contract) or an `app` (a frontend, which consumes Contracts). The **Catalog
consultation** gives every Catalog entry an outcome, so the Architect sees that reuse was
weighed before anything was rebuilt. The **repository manifest** names the new Targets and
nothing about who may touch them: the baseline does that.

In the commands below, `<product_scripts>` is `folders.product_scripts` of `work.json` and
`<reference>` is `folders.reference`, both absolute paths.

## Steps

1. **Read.** Read the specification index, the whole specification, the Plan and every epic.
   Then the Catalog index and every entry's `capabilities.md`, the Standards index and the
   Standards files, and the Devkit index. Done when you can say, for each epic, which business
   objects it changes, what each actor does through which user function, and which Catalog
   capabilities overlap it.
2. **Consult the Catalog.** Give each Catalog entry one outcome:
   - `reused` when a capability serves the Run, citing each capability used (`CAP-n`);
   - `rejected` when a capability overlaps but must not serve this Run, citing the reason,
     usually a bullet of its "When not to use";
   - `not-relevant` when nothing in the Run touches it.
   Reuse what an entry offers rather than rebuilding it. A Catalog entry the Run needs and
   may not use is a Gap. Done when every entry of the index has its outcome.
3. **Choose the Targets.** Draw the fewest Targets that serve every epic: each business object
   owned by exactly one `service`, dependencies between Targets with no cycle, and an `app`
   when the specification gives actors screens. Name each Target in kebab-case after what it
   owns. Done when every epic's behaviour lands on named Targets and every reused Catalog
   entry has the Target that calls it.
4. **Decide.** Write one decision per consequential choice: the Targets and their boundaries,
   the Catalog consultation, how each Target integrates with what it reuses, and each choice
   the Standards leave open. Number them `<code>-AD-001`, `<code>-AD-002`, ... The decision
   that records the reuse carries the `consultation`, and only that one. Every decision:
   - lists in `standards` each Standards rule that shaped it, by identifier;
   - lists in `deviates-from` each rule it cannot follow, names the rule in its Consequences
     and argues the deviation as that Standard's exceptions clause asks;
   - lists in `reuses` the Catalog and Devkit entries it relies on, and in `targets` the
     Targets it concerns;
   - weighs at least one real alternative under Considered options.
   Done when every Target, every reused entry and every deviation has a decision that argues
   it.
5. **Write the Contracts.** Follow the Skill `contract` for each `service`.
6. **Write the manifest.** Write `docs/repositories.yaml` from
   [templates/repositories.yaml](templates/repositories.yaml): one entry per Target, its
   kind, repository name, the scaffolder for its kind from the Devkit index, the Targets whose
   Contracts it consumes, and the decision that motivates it. When the Devkit index lists no
   scaffolder for a kind, report a Gap on the Devkit index, write the name you assume, and
   expect the manifest check to name it until the Devkit has it.
7. **Mark assumptions.** Wherever the specification, the Plan or the Catalog is silent or
   ambiguous and a decision depends on the answer, choose, mark the assumption in the
   decision and keep it for the body's Open questions (Product instructions).
8. **Write.** Write each decision from [templates/decision.md](templates/decision.md).
9. **Self-check.** Walk the self-check below. Fix what fails and walk it again until all of it
   passes.
10. **Body.** Write the pull request body file from
    [templates/pull-request.md](templates/pull-request.md).

## Self-check

- Each of these prints `ok`, run as one command line from the working tree:
  - `node <product_scripts>/architecture.ts decisions <reference>`: identifiers, status,
    sections, and every rule in `standards` and `deviates-from` a rule of the Standards;
  - `node <product_scripts>/catalog-consultation.ts <reference>`: exactly one consultation,
    one row per Catalog entry, and `reused` equal to the decisions' `reuses`;
  - `node <product_scripts>/architecture.ts manifest <reference>`: the manifest's schema, its
    scaffolders, decisions and Contracts. A scaffolder missing from the Devkit index may stay
    reported when a Gap in the body names it.
- Every epic of the Plan is served by the Targets, and every `service` owns business objects no
  other Target owns.
- The dependencies between Targets, `consumes` included, have no cycle.
- Every deviation is argued in its decision's Consequences, naming the rule.
- Every identifier you cite is in the specification index or the Reference material, qualified
  as the Product instructions say.
- Every marked assumption has its Open question with the same number, and every Open question
  points at its marked line.
- The manifest names no permission, team or ruleset, and the decisions no estimate or date.
- You changed only decision files, Contracts and the manifest.
