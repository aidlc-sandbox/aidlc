# 42: Product skeleton and the required `test` workflow

**What to build:** the empty Product that every later ticket builds into. A pull request to the home repository runs the `test` workflow, and `main` cannot take a change to `product/` or `.github/` unless it is green. `test` runs with no secret and no environment: unit tests on `node:test`, `tsc --noEmit` over scripts, tests and fixtures, `actionlint` on every home workflow, the workflow invariants script, the Skill structure check and the "no Agent-visible file names a document for people" invariant. The same pull request starts the Product documentation (`docs/how-it-works/` with its README index, an overview and the testing page), the root `README.md`, and the `CLAUDE.md` rule that a pull request changing `product/` or `.github/` updates the affected documentation pages. See the spec, sections "Product configuration", "Testing Decisions" and "Documents for people"; ADR-0010, ADR-0017.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] `product/` exists with the layout the spec names (instruction file, definitions, Skills, config, schemas, scripts, skeleton, overlay, mapping table), even where a folder is still empty
- [x] TypeScript on Node.js 24 with type stripping and erasable syntax only (no `enum`, `namespace`, parameter properties; `.ts` imports); one sample core with a `node:test` test proves the setup
- [x] The "type stripping on `setup-node` 24 and Octokit's types under erasable syntax" unverified item is settled and recorded in this ticket
- [x] The invariants script checks every Agent job uses environment `agent`, carries the login guard and minimal `permissions`; no `pull_request_target`; actions pinned by SHA; stubs pass `secrets: inherit` (vacuously green while no workflow exists, with tests on fixtures)
- [x] The Skill structure check requires steps, a template and a self-check per Skill (tested on fixtures)
- [x] The invariant fails when anything under `product/` links to or names `docs/how-it-works/`, `docs/adoption/` or `docs/roadmap.md`
- [x] The home `main` ruleset requires `test`; the admin bypass stays for `.scratch/` and `docs/`
- [x] Root `README.md`: one paragraph and links to the Product documentation, Adoption guide, Roadmap, ADRs and glossary (links to pages not yet written are fine)
- [x] `docs/how-it-works/` README index, overview and testing page exist; pages never repeat a configured value and end with Portability
- [x] `CLAUDE.md` carries the documentation rule

## Comments

**2026-12-07, built in PR #11, merged as 6c83cce.** Verified live:

- The workflow `test` ran green on the pull request with no secret and no environment: `setup-node` installed Node.js v24.22.3, and the 31 `node:test` tests ran on the `.ts` files with type stripping and no build step; `tsc --noEmit`, actionlint 1.7.12 (downloaded and checked by SHA-256) and `checks/run.ts` passed. The check run is named `test`, from GitHub Actions (integration 15368). It ran green again on the push of the merge to `main`.
- The `main` ruleset now has a `required_status_checks` rule for `test` (integration 15368). The pull request and code-owner rules and the admin bypass (repository role "admin") are unchanged, so `.scratch/` and `docs/` still go straight to `main`.
- **Unverified item settled:** type stripping works on the Node.js 24 that `setup-node` installs (above). Octokit's types work under erasable syntax: `@octokit/rest` 22.0.1 passes `tsc` 7.0.2 with `erasableSyntaxOnly`, `verbatimModuleSyntax` and `skipLibCheck: false`, and an import of `Octokit` runs under type stripping. This was checked in a scratch project, since no script needs Octokit yet.

Decisions made while building:

- The static checks of the home repository are dev tooling. They live in `checks/` (a pure core per check over a snapshot of files, plus the `checks/run.ts` executor), not in `product/scripts/`. The sample core under `product/scripts/core/` parses Artifact identifiers.
- Layout under `product/`: `AGENTS.md`, `agents/`, `skills/` (with `PROVENANCE.md`), `config/`, `schemas/`, `scripts/`, `skeletons/delivery/`, `skeletons/target-overlay/`, `runtime-mapping.md`.
- An Agent job is a job that uses the `agent` environment, runs `claude` (as a command, by path or as `@anthropic-ai/claude-code`), or uses an action whose name contains `claude-code` or `adapter`. Ticket 48 should name the adapter so that this rule matches it. The login guard must check `github.actor` and `github.triggering_actor` with no `||` and no status function, either on the job itself or on a job it needs. Only skeleton workflows count as stubs and may call `@main`; a home workflow must pin another repository's reusable workflow by SHA. Local composite actions are checked for pinning.
- Not checked yet: whether `container:` and `services:` images are pinned.
