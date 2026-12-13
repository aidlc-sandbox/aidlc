# Reads of private repositories

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved
Blocked by: 03

## Question

How does every job that reads another repository with the workflow's own token get a
read-only App token instead, and how much of it can the sandbox prove? The jobs are listed in
the Adoption guide, [GitHub](../../../docs/adoption/github.md) step 9, the home repository's
`test` included. On GitHub Free, private repositories have no environments, so a whole Run in
private repositories is not free; a repository that needs none (the Reference repository, for
example) could be made private for the proof. [Spend or not](03-spend-or-not.md) bought no
GitHub Team: the proof stays on the sandbox's own repositories, and the negative case (a
workflow token that cannot read a private repository) is the first corporate Run's.

## Answer

**Every such read takes a narrowed token of the agent App; no job that runs the Run's code
holds a secret; the sandbox proves it by making the Reference repository private for the proof
only.** It takes up the Cut "The reads that private repositories need" (a Blocker): its
implementation ticket revises the Roadmap and the register of cuts.

- **The credential.** No new App. Each read mints a token of the agent App narrowed to the
  repositories it reads (`repositories:`) with `permission-contents: read`, and checks out with
  `persist-credentials: false`. The App's key is an environment secret, so a job that mints
  takes `environment: agent`. Facts at the time of the answer: both sandbox Apps are installed
  on every repository; the agent App already has Contents read; `advance` already mints an
  `owner`-wide read token, which the narrowing also tightens where it can.
- **A job that runs the Run's code holds no secret.** `target-checks`' `devkit` and the run
  report's `coverage` build a Target, that is, run code the Agent wrote; such code can read the
  runner's memory and with it every secret the job references. A preceding job, with
  `environment: agent` and no build, mints, checks out and hands the content over as an
  artifact; the build job downloads it and holds nothing. This replaces "minted in a step that
  is over before the build runs the Run's code" in the Adoption guide (GitHub, step 9) and in
  [Measuring](../../../docs/how-it-works/measuring.md), and extends ADR-0012's "no secret in the
  agent's process" to the Run's code in the checks: the implementation ticket amends ADR-0012
  rather than adding an ADR. Which other check jobs run the Run's code is the implementation
  ticket's to classify.
- **`test` reads the pin of the environment it checks:** `reference-pin.ts` takes
  `vars.AIDLC_ENVIRONMENT` instead of a fixed `sandbox`.
- **A static check against regressions,** in `npm run check`, a pure core over the workflows'
  YAML: it refuses an `actions/checkout` of another repository with no `token:`, and a
  `GH_TOKEN: ${{ github.token }}` handed to a script that reads another repository. It covers
  the Delivery, Target and home reads the sandbox cannot prove at run time.
- **The proof in the sandbox, at no cost.** The Reference repository is made private **for the
  proof only**: `test` on the `main` before the change fails at its checkout (the negative case,
  for the Reference reads only), the change makes it pass, and a whole Run then reaches its
  Retrospective with no read failing. The Reference repository is made public again afterwards,
  its two rulesets intact. Reference reads cover start-run's and provisioning's `validate`,
  `target-checks`' `devkit` and `catalog-reuse`, three Delivery checks, `coverage`'s Devkit, the
  Retrospective and `evidence`, and `test`.
- **The rule for the sandbox's visibility,** written in the setup checklist: a sandbox
  repository is public when the Product needs its rulesets or environments, which GitHub Free
  gives only to public repositories; a repository that needs neither may be private. The
  sandbox stays readable as a whole from outside, so the Reference repository returns public.
- **To the first corporate Run:** the reads of a private Delivery repository (`scope`'s and
  `retrospective`'s `validate`, `target-checks`' Delivery reads), of private Targets
  (`coverage`), and of a private home repository (the Product's scripts and the reusable
  workflows' access setting). The same mechanism as the proven Reference reads; step 9 stays
  "Corporate only" for them, said once.

**Portability:** the narrowed token and the no-secret split are the same in every environment;
only the environment file's repositories change. In the corporate environment every repository
is private, so the first Run exercises every read the sandbox could prove only on the Reference
repository.

## Comments

- From [Order of the sandbox work](13-order-of-the-sandbox-work.md) (2026-12-13): the proof
  narrows. No whole new Run is needed. `test` is shown red, then green, with the Reference
  repository private, and the Reference repository stays private through the grown Run DEP,
  which proves `target-checks`, the Delivery checks and `coverage` at run time.
