# Spend or not

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved
Blocked by: 01, 02

## Question

Does the developer spend a little to bring corporate-only checks into the sandbox, and on
what? Decide from [What a small spend would buy](02-what-a-small-spend-would-buy.md) and from
what [`awf` without an engine](01-awf-without-an-engine.md) already makes free. The answer
graduates or rules out the map's fog on the Agent record on `gh-aw`, Early checks 1 and 3 and
the turn count on `gh-aw`.

## Answer

**Nothing is spent.** No API credit, no Copilot plan, no GitHub Team: every item only a paid
engine or plan could settle moves to the corporate environment, and the sandbox stays at zero
cost. What the move asks in return is that the corporate start be clear and checked before any
setup is invested in.

- **To the corporate environment, because the sandbox has no paid engine:** Early check 1 (the
  gate loop on `engine: copilot`); Early check 3 on `gh-aw`'s real path (a Code execution whose
  build reaches a container engine); the turn count on `gh-aw`; the Agent record verified on a
  real `gh-aw` run. All four fall to the acceptance pass.
- **To the corporate environment, because the sandbox has no paid plan:** the negative case of
  [Reads of private repositories](07-reads-of-private-repositories.md), a workflow token that
  cannot read a private repository. That ticket proves on the sandbox's own repositories what it
  can, at no cost, and says what the first corporate Run proves.
- **Still built or run in the sandbox, at no cost:**
  - [Probe `awf` without an engine](14-probe-awf-without-an-engine.md), so that Early check 3
    starts from a probed route (A, B or neither) rather than from reading.
  - **The Agent record on `gh-aw`** (the Blocker "A complete Agent record on the `gh-aw`
    adapter"), built from the logs and usage of ticket 73's runs and tested on the core; its run
    on a real `gh-aw` execution is the acceptance pass's. The artifacts are those of runs
    48430425404 and 48502076608 of `aidlc-sandbox/aidlc` (`*-agent`, `*-usage`, `*-detection`),
    which expire on 2027-03-09 and 2027-03-10; the throwaway repositories `gh-aw-proof` and
    `gh-aw-proof-2` are gone.
  - **The Early checks as a procedure.** Each Early check of the Roadmap becomes a procedure of
    the Adoption guide, read before anything else: what to do, "Done when", and on failure which
    fallback or promoted Cut applies and who decides. Today a check is one line and its fallback
    is scattered over the Roadmap, the ADRs and the register of cuts.
- **A preflight, in every environment.** The developer asked for a check of the preconditions
  before a Run, not only for the corporate start: which tools and services an environment uses,
  and how they must be configured, follows from its environment file. The sandbox already has a
  manual one, the "Check:" lines of `product/config/environments/setup-checklist.md`, bound to
  `aidlc-sandbox`. Whether and how it becomes one environment-independent check, proven on the
  sandbox first, is a new ticket: [The preflight](15-the-preflight.md). Where an Early check
  overlaps it (Early check 2, the aliases; Early check 6, Jira's call), the procedure points to
  the preflight. "Preflight" enters `GLOSSARY.md` only once that ticket fixes its boundary.

**Portability:** nothing here was bought, so nothing has to be undone; the preflight and the
Early checks' procedure are written for any environment file, and the corporate one is the
first to need them.
