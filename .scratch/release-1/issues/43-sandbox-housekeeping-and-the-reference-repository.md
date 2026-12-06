# 43: Sandbox housekeeping and the Reference repository

**What to build:** the Reference repository `aidlc-sandbox/reference`, public, holding what Agents may read: the content of `synthetic-inputs/` moved there unchanged, the provenance note, and three hand-written index files (Catalog, Standards, Devkit). A CI check in that repository fails when an index row points at a missing file or a folder has no row. The repository gets a first tag, which environment files will pin. In the same pass, the organization-level housekeeping the build needs is done. See the spec, sections "Repositories, identities and environments", "Specification ingestion and Reference material" and "Sandbox housekeeping that is part of the build"; ADR-0008, ADR-0009.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `aidlc-sandbox/reference` exists, public, with the synthetic inputs moved unchanged (functional specifications, Standards, Catalog, design system) and the provenance note
- [ ] Catalog index: per entry, identifier, name, purpose, status and the locations of its two files
- [ ] Standards index: per file, area, group, file and rule prefix
- [ ] Devkit index exists (empty until the Devkit tickets fill it); per row it will hold identifier, kind and path
- [ ] The index CI check runs on every pull request and push there, and is green
- [ ] A tag is pushed and its name noted for the sandbox environment file
- [ ] `synthetic-inputs/` is removed from the home repository; the planted cases' key stays under `.scratch/`; nothing in the home repository still points at the old location
- [ ] Organization Actions retention is 90 days; the agent App has the organization permission Members read; `ANTHROPIC_API_KEY` is absent from every environment; the organization interaction limit is renewed
- [ ] Usage credits are off on the subscription: this one step is checked by hand by the developer and recorded here
