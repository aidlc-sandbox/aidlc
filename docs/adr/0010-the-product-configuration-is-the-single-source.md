# The product configuration is the single source; derived files are never committed

Who approves what, and how each agent runs, used to be written in several places: CODEOWNERS
lines, `required_reviewers` ruleset rules and runtime-specific agent files. These places had to
agree and named sandbox teams inside the product. We decided that the product configuration
under `product/` of the home repository is the only place where they are written. Everything a
runtime or GitHub needs is derived from it when it is needed and is never committed:

- the provisioning workflow generates CODEOWNERS and the `required_reviewers` rules of a new
  repository from the approval matrix and the environment's role-to-team mapping;
- the runtime adapter turns an agent definition into the runtime's flags or files at the start
  of the agent's job.

## Considered options

- **CODEOWNERS and rulesets written by hand in the skeletons.** This was quicker to write. But
  the three-role gate would exist twice, once in CODEOWNERS and once in the ruleset, and the
  sandbox team names would sit in the product. Rejected for the drift between the two copies.
- **Generated runtime files committed with a drift check.** This makes them visible in review,
  but costs a generator, a check and a `.claude/` folder next to the product. Rejected. The
  `gh-aw` workflows are the one exception (ADR-0013). A `workflow_call` callee must be a
  committed file, so they are generated, committed and checked for drift.

## Consequences

- No delivery skeleton or target overlay carries a CODEOWNERS file. A repository's owners can
  be read only from the repository itself, after provisioning.
- Changing the approval matrix does not reach existing repositories. Release 1 has one run
  and accepts this.
- Sandbox and corporate environment are two files with one schema, selected by the home
  repository's `AIDLC_ENVIRONMENT` variable. Only the environment files name teams,
  organizations, sites and pinned versions.
- The agent sees `product/` through a sparse checkout that lists what to include: `AGENTS.md`,
  `scripts/` and `schemas/`, plus the Skills its definition names, which the adapter copies
  in. It never sees `agents/`, the other Skills, `config/`, `skeletons/` or
  `runtime-mapping.md` (amended on 2026-12-06). A new folder of dev tooling therefore stays
  out of its view without any change.
- Agent definitions also carry `writes`, `timeout`, `max_turns` and an optional `effort`
  (`low`, `medium`, `high`; amended on 2026-12-06), and `product.yaml` the
  protected paths, the repositories' baseline settings for public repositories and the Actions
  retention (ADR-0012, amended on 2026-12-05).
- Generation runs only in the home repository's provisioning and agent jobs, except for the
  `gh-aw` workflows, which the developer generates and commits (ADR-0013, amended on
  2026-12-05). A broken
  configuration is caught by a schema check on every push to the home repository, not by a
  failed run.
