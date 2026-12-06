# 42: Product skeleton and the required `test` workflow

**What to build:** the empty Product that every later ticket builds into. A pull request to the home repository runs the `test` workflow, and `main` cannot take a change to `product/` or `.github/` unless it is green. `test` runs with no secret and no environment: unit tests on `node:test`, `tsc --noEmit` over scripts, tests and fixtures, `actionlint` on every home workflow, the workflow invariants script, the Skill structure check and the "no Agent-visible file names a document for people" invariant. The same pull request starts the Product documentation (`docs/how-it-works/` with its README index, an overview and the testing page), the root `README.md`, and the `CLAUDE.md` rule that a pull request changing `product/` or `.github/` updates the affected documentation pages. See the spec, sections "Product configuration", "Testing Decisions" and "Documents for people"; ADR-0010, ADR-0017.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `product/` exists with the layout the spec names (instruction file, definitions, Skills, config, schemas, scripts, skeleton, overlay, mapping table), even where a folder is still empty
- [ ] TypeScript on Node.js 24 with type stripping and erasable syntax only (no `enum`, `namespace`, parameter properties; `.ts` imports); one sample core with a `node:test` test proves the setup
- [ ] The "type stripping on `setup-node` 24 and Octokit's types under erasable syntax" unverified item is settled and recorded in this ticket
- [ ] The invariants script checks every Agent job uses environment `agent`, carries the login guard and minimal `permissions`; no `pull_request_target`; actions pinned by SHA; stubs pass `secrets: inherit` (vacuously green while no workflow exists, with tests on fixtures)
- [ ] The Skill structure check requires steps, a template and a self-check per Skill (tested on fixtures)
- [ ] The invariant fails when anything under `product/` links to or names `docs/how-it-works/`, `docs/adoption/` or `docs/roadmap.md`
- [ ] The home `main` ruleset requires `test`; the admin bypass stays for `.scratch/` and `docs/`
- [ ] Root `README.md`: one paragraph and links to the Product documentation, Adoption guide, Roadmap, ADRs and glossary (links to pages not yet written are fine)
- [ ] `docs/how-it-works/` README index, overview and testing page exist; pages never repeat a configured value and end with Portability
- [ ] `CLAUDE.md` carries the documentation rule
