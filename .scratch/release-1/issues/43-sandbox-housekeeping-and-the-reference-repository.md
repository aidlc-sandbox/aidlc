# 43: Sandbox housekeeping and the Reference repository

**What to build:** the Reference repository `aidlc-sandbox/reference`, public, holding what Agents may read: the content of `synthetic-inputs/` moved there unchanged, the provenance note, and three hand-written index files (Catalog, Standards, Devkit). A CI check in that repository fails when an index row points at a missing file or a folder has no row. The repository gets a first tag, which environment files will pin. In the same pass, the organization-level housekeeping the build needs is done. See the spec, sections "Repositories, identities and environments", "Specification ingestion and Reference material" and "Sandbox housekeeping that is part of the build"; ADR-0008, ADR-0009.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] `aidlc-sandbox/reference` exists, public, with the synthetic inputs moved unchanged (functional specifications, Standards, Catalog, design system) and the provenance note
- [x] Catalog index: per entry, identifier, name, purpose, status and the locations of its two files
- [x] Standards index: per file, area, group, file and rule prefix
- [x] Devkit index exists (empty until the Devkit tickets fill it); per row it will hold identifier, kind and path
- [x] The index CI check runs on every pull request and push there, and is green
- [x] A tag is pushed and its name noted for the sandbox environment file
- [x] `synthetic-inputs/` is removed from the home repository; the planted cases' key stays under `.scratch/`; nothing in the home repository still points at the old location
- [x] Organization Actions retention is 90 days; the agent App has the organization permission Members read; `ANTHROPIC_API_KEY` is absent from every environment; the organization interaction limit is renewed
- [x] Usage credits are off on the subscription: this one step is checked by hand by the developer and recorded here

## Comments

**2026-12-07, built in `aidlc-sandbox/reference` PR #1 (merged as 52c155e) and home PR #13
(merged as 9675782).** Verified live:

- `aidlc-sandbox/reference` exists, public. Its first commit is `git subtree split` of
  `synthetic-inputs/`, so the content keeps its history. 23 of the 25 files are byte-identical
  to the home copy (blob hashes compared). Two changed: `README.md`, whose tables became links
  to the index files (as ticket 10 asked), and one sentence of `PROVENANCE.md`, which now says
  where the inputs were written and that they moved unchanged.
- Index files: `catalog/index.yaml` (`id`, `name`, `purpose`, `status`, `capabilities`,
  `integration`), `standards/index.yaml` (`area`, `group`, `file`, `prefix`) and
  `devkit/index.yaml` (`id`, `kind`, `path`; `entries: []`). Each holds one key, `entries`.
  Paths are relative to the repository root.
- The `index` workflow (job `index`, GitHub Actions) ran green on PR #1 and on the push of the
  merge to `main`. Probe PR #2 pointed a Catalog row at a missing file and added a Devkit folder
  with no row. `index` failed with exactly those two findings, and the PR showed as `BLOCKED`.
  It was closed without merging. Besides missing files and missing rows, the check also refuses
  unknown or missing fields, repeated identifiers, prefixes and group-area pairs, and a
  Standards file that defines rules under another prefix. It is a pure core with 10 unit tests,
  plus a thin executor over `git ls-files`.
- Rulesets on `reference`:
  - `main` requires a pull request with one approval and the `index` check (integration 15368),
    with no force push and no deletion. The admin role can bypass, as on the home repository.
  - "tags are immutable" blocks updating and deleting any tag, with no bypass. Live check: the
    admin's `git push --delete origin v0.1.0` was rejected (GH013).
- **Tag `v0.1.0`** (annotated, on 52c155e), for `sandbox.yaml` (ticket 44).
- Home repository: `synthetic-inputs/` is removed, and `test` ran green on PR #13 and on `main`.
  The pointers that future work follows now name the Reference repository: ticket 40, its line
  in `map.md` and the docstring of `worked_examples.py`. Resolved tickets (04, 09, 20), the
  writers' bible and the spec keep the old path as history. The planted cases' key stays in
  ticket 20.
- Organization:
  - Actions retention went from 3 to 90 days for the organization. It is also 90 days on
    `aidlc` and `reference`, which were at 3; `proto-r-delivery` was already at 90.
  - The interaction limit `collaborators_only` was renewed and now expires on 2027-06-07; the
    old expiry was 2027-05-30.
  - `ANTHROPIC_API_KEY` is in no environment of `aidlc` (`agent`, `provisioning`) or
    `proto-r-delivery` (`agent`). `reference` has no environment, and no repository or
    organization secret exists.
- Agent App: Members read was added in the App's settings and accepted on the organization's
  installation. The installation now reports `members: read`, along with contents, issues and
  pull requests write and metadata read. Accepting the permission needed sudo mode (done by the
  developer) and the developer's explicit go-ahead.
- **Usage credits (checked by hand):** the developer said they were off. Claude then looked at
  claude.ai → Settings → Usage on 2026-12-07 and found the "Usage credits" switch **on**, with a
  €0 balance, a €0 monthly limit and auto-reload off, so nothing could have been spent. At the
  developer's request it was turned off, and the switch now shows off.

Left for other tickets:

- The provisioning App's installation also has `secrets: write`, which ADR-0008 says it does
  not need ("Environment secrets need Environments, never Secrets"). Ticket 57 should remove it
  once provisioning has run without it.
- Granting `functional-expert` write where it must count as code owner is left to ticket 45.
  The organization-level setup checklist next to `sandbox.yaml` is left to ticket 44.
- The Standards `group` follows the folders: the six top-level files are `backend` even though
  delivery and security also cover frontend applications. A frontend Agent definition that
  needs them reads `standards.backend.delivery` and `standards.backend.security` (ticket 44 or
  50).
