# The preflight

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved

## Question

What does an environment-independent preflight check before a Run, derived from the environment
file (runtime, engine, Jira, the Apps, environments and secrets, Roles, teams and Proxy
reviewers)? Decide how it reports what it cannot read with its own permissions (never "ok",
always "check by hand"), whether it makes a model request to prove the engine credential, how
it relates to the sandbox's [setup checklist](../../../product/config/environments/setup-checklist.md),
the [Jira checklist](../../../product/config/environments/jira-checklist.md) and the Early
checks of the [Roadmap](../../../docs/roadmap.md#early-checks), and how the sandbox proves it
on itself at no cost before the corporate environment runs it. Raised by
[Spend or not](03-spend-or-not.md). The Product never polls: the preflight runs when someone
starts it.

Design it as the verifying core of a later setup assistant (see the map's Out of scope): its
checks must be callable one at a time, so that a guided step, manual or applied through an API,
can be checked right after it is done, by whoever owns it. Decide the check's unit and its
report with that use in mind; the assistant itself is not decided here.

## Comments

- From [Closing the review window](05-closing-the-review-window.md): the preflight must read the
  live `main` ruleset of every Run repository and report `dismiss_stale_reviews_on_push` missing
  or `false`, since it carries the Gate's integrity; where its permissions cannot read rulesets,
  "check by hand".

## Answer

**The Preflight is the Product's only check of an environment: repeatable, started by someone,
never by a Run, and derived from the environment file.** It comes after the configuration and
follows it: a check applies only when the environment file configures what it verifies. The
Early checks stay a one-time list of the corporate adoption, holding only questions no API can
answer. "Preflight" is in `GLOSSARY.md`.

- **Boundary.** The Preflight reads live settings only: the organization, the Apps, the home
  repository's environments and secrets, rulesets, Jira, credentials. It does not repeat what
  `test` and `npm run check` already check in the home repository's content (the environment
  file's schema, the `gh-aw` locks, the Reference pin). `start-run` does not run it. It is not a
  gate of a Run: it would cost every Run, and a "check by hand" would block one.
- **One concept, not two.** Early check 2 (the engine credential and the model aliases), Early
  check 7 (reusable workflows reachable from private repositories, a setting of the home
  repository) and the parameter half of Early check 10 (`dismiss_stale_reviews_on_push`) become
  Preflight checks and leave the Roadmap's list. GitHub's refusal itself was proven by
  [Early check 10 in the sandbox](04-early-check-10-in-the-sandbox.md), and the first corporate
  Run repeats its two calls. The rest of the list (1, 3, 4, 5, 6, 8, 9, 11) stays Early checks,
  with the procedure that [Spend or not](03-spend-or-not.md) decided. That procedure no longer
  points to the Preflight: no reading has two names. This narrows that answer's "where an Early
  check overlaps it, the procedure points to the preflight".
- **The unit is a check.** Each check has:
  - a stable id (for example `github.workflow-token`, `gate.ruleset-stale-dismissal`);
  - one owner, the person who fixes it (the organization's owner, the Jira administrator, the
    operator…);
  - the step of the Adoption guide or line of the checklist it verifies;
  - one of four outcomes: `ok`, `fail`, `check by hand` and `not configured` (a `null` value in
    the environment file).

  Each check also declares when it applies, from the environment file. Examples:
  - `jira` configured brings the Jira checks;
  - `runtime: gh-aw` brings the `gh-aw` checks;
  - `engine` chooses the model request;
  - a non-null `proxy_reviewer` brings that Proxy reviewer's tokens and team membership;
  - `new_repository_visibility: public` brings the interaction limit and the fork approval.

  There is one catalog in the core and no per-environment list. A check runs alone, by id, by
  owner, or with all the others: the setup assistant checks a guided step right after it is
  done.
- **What it cannot read is never `ok`.** A refusal caused by permissions (403, or a 404 that
  means one) is `check by hand`, with the manual instruction (the command or the path in the
  UI). So is a setting with no API: the subscription's usage credits, and the Jira Automation
  rule's existence and configuration. Overall the Preflight is red when any check is `fail` or
  `not configured`, and green otherwise. `check by hand` does not fail it, but the report lists
  those checks before the `ok`s.
- **Expiries.** A credential or setting that expires (the Proxy reviewer's fine-grained tokens,
  read from GitHub's expiration header; the interaction limit; the Jira token where its expiry
  is readable) is `fail` when it is expired or expires within 30 days. The check gives the date
  and the renewal command. There is no "warn" outcome.
- **One core, two thin executors** (ADR-0017):
  - a **command** run with the caller's token, by each owner for their own checks;
  - a **`preflight` workflow** in the home repository, started by hand. It has one job per
    environment (`agent`, `provisioning`, `jira`, `gate`), so each secret is proven where it is
    used, and the usual actor guard (the operator).

  Both run the same catalog. From the command, a check that needs an environment's secret
  answers `check by hand: run the preflight workflow with <id>`. From the workflow, a check its
  Apps cannot read (for example the organization's Actions policy) answers `check by hand: run
  the command with an owner's token`.
- **The engine credential is proven by a model request.** In the `agent` job, through the
  runtime's CLI, the Preflight makes one minimal request (one line, one turn) per model alias
  the Agents' configuration uses. A secret that only exists would let an expired token pass.
  This is Early check 2. It costs nothing on the subscription and a few premium requests per run
  on Copilot. The command never makes it.
- **What it reads, beyond the organization and the home repository:**
  - the Reference repository;
  - every existing Run repository: Delivery repositories found by their Stub, and their
    Targets. Each repository's live `main` ruleset and environments are compared with the whole
    baseline of `product.yaml`. Any difference is a `fail`, and
    `dismiss_stale_reviews_on_push` is named as the one that carries the Gate's integrity
    ([Closing the review window](05-closing-the-review-window.md)).
- **The Apps' permissions are compared exactly.** An extra permission is a `fail`, for least
  privilege. The implementation removes the provisioning App's Secrets write (setup checklist,
  line 11) before the proof.
- **Jira's configuration reuses `jira-site`'s core.** The check is `ok` when its plan is
  "Nothing to change", otherwise a `fail` that lists the differences. What the scripts' token
  cannot read without `manage:jira-configuration` is `check by hand`. There is no second
  comparison.
- **The checklists.** `setup-checklist.md` and `jira-checklist.md` keep "how to set it". Each
  "Check:" line becomes "Check: preflight `<id>`", and the manual command goes where the check
  is automatic. The Preflight's report is the only complete list. A setting with no API is in
  it too, as `check by hand`.
- **Report:** a Markdown table in the job summary and on stdout, ordered `fail` and
  `not configured`, then `check by hand`, then `ok`. `--json` gives the same result,
  structured, for the setup assistant.
- **Proof in the sandbox, at no cost:**
  1. the Preflight on the sandbox is green, and its only `check by hand` lines are the settings
     with no API;
  2. on one Run repository of `depreciation`, `dismiss_stale_reviews_on_push` is turned off,
     the `fail` is read, and the parameter is restored;
  3. the command with a token that cannot read the organization gives `check by hand`, never
     `ok`;
  4. the command on `corporate.yaml` gives `not configured` throughout and does not break;
  5. the core's tests cover every outcome.

  The model request is proven on the subscription. The Copilot path (`gh-aw` with
  `engine: copilot`) is proven by the first corporate run, said once in the implementation
  ticket.
- **Pages the implementation ticket changes:**
  - the Roadmap: Early checks 2 and 7 leave the list, and Early check 10 keeps only GitHub's
    refusal;
  - the two checklists;
  - the Adoption guide: running the Preflight before the first Run and after any change, and
    its place in the acceptance checklist;
  - `docs/how-it-works/gate.md` (the parameter is verified by the Preflight).

  Pages link the generated reference page rather than repeat values. There is no ADR: the
  choice is easy to reverse, and this answer and the glossary explain it.

**Takes up a Cut:** none. It is a new item, raised by [Spend or not](03-spend-or-not.md).

**Portability:** the catalog reads only the environment file and the APIs of GitHub, Jira and
the engine, so a new environment needs no new check. A minimal profile without Jira or without
a Proxy reviewer runs only the checks that concern it. Another runtime or engine adds its own
model request and its own checks, each declaring the field of the environment file that brings
it.
