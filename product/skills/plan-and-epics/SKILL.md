---
name: plan-and-epics
description: Break a functional specification into the Plan of a Run and its epics, each a usable increment covering its rules.
---

# Plan and epics

An **epic** is a usable increment: at its end someone can do or verify something the specification
asks for, through every screen, service and store it needs. It is never a layer ("the data
model", "the screens"). The **Plan** is the index of the Run: the epics in delivery order, what
each needs, and every rule of the specification either covered by an epic or excluded with a
reason. The Plan carries no estimate, date, technology or Target; Architecture decides those.

## Steps

1. **Read.** Read the specification index, then the whole specification. Note the actors and
   user functions, the business objects and their states, the out-of-scope section and every
   rule. Done when you can say, for each section, what someone does with it.
2. **Group.** Group the rules by the behaviour they constrain, and shape each group into an
   epic that ends with something usable or verifiable on its own. A rule that constrains many
   behaviours, such as an access rule or a four-eyes rule, goes into every epic it constrains.
   Prefer fewer, larger epics over many thin ones: an epic is approved and built as one unit.
   Done when every rule sits in at least one epic or is set aside for step 4.
3. **Order.** Number the epics `<code>-E01`, `<code>-E02`, ... in the order they can be
   delivered. Each epic `needs` only epics before it, so the order has no cycle. Done when an
   epic's `needs` lists exactly the earlier epics whose results it uses.
4. **Exclude.** A rule this Run will not deliver, because the specification puts it out of
   scope or another reason holds, goes into the Plan's `excludes` with a reason that cites the
   specification. Excluding is rare: a rule you can place in an epic belongs there.
5. **Mark assumptions.** Wherever the specification is silent, ambiguous or contradicts itself
   and your Plan depends on the answer, choose, mark the assumption in the Artifact and keep it
   for the body's Open questions (Product instructions).
6. **Write.** Write `docs/plan.md` from [templates/plan.md](templates/plan.md) and one file per
   epic from [templates/epic.md](templates/epic.md). `covers` lists every rule identifier one by
   one, and may also cite the examples, user functions and sections the epic realises. The
   template's Clarifications section is written only by an Amendment that answers a gap in the
   specification (Product instructions, "Amendments").
7. **Self-check.** Walk the self-check below. Fix what fails and walk it again until all of it
   passes.
8. **Body.** Write the pull request body file from
   [templates/pull-request.md](templates/pull-request.md).

## Self-check

- The coverage check passes. Run it as one command line, from the working tree:
  `node <product_scripts>/coverage.ts plan`, with `<product_scripts>` replaced by the absolute
  path `folders.product_scripts` of `work.json`. It prints `ok` when every rule is covered by an
  epic or excluded with a reason, and names each problem otherwise.
- The Plan's `epics` lists every epic file, in delivery order, and every epic file is listed.
- Every `needs` names only epics earlier in the order.
- Every epic's goal says what someone can do or verify at its end.
- Every identifier you cite is in the specification index, qualified by the code.
- Every marked assumption has its Open question with the same number, and every Open question
  points at its marked line.
- The Artifacts name no technology, Target, estimate or date.
- You changed only `docs/plan.md` and the epic files.
