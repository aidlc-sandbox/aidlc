# 46: Specification index and format contract

**What to build:** the index script that validates a functional specification against the format contract and writes its Specification index. The format contract: numbered sections; rules as a bold `<CODE>-BR-nnn Title.` at a paragraph's start; examples `EX-nn` and user functions `UF-nn`; unique identifiers. The index is deterministic and never summarises: sections with their line ranges; rules, examples and user functions with their section; "cited by" for each rule; the document version and the file hash. A check usable as a required check in a delivery repository fails when the specification changed without its index. See the spec, section "Specification ingestion and Reference material (ADR-0009)"; ADR-0009.

**Blocked by:** 42

**Status:** resolved

- [x] Run on the real synthetic specification (depreciation), it produces an index; the output is a golden file
- [x] Non-conforming fixtures are refused, each with a message saying what does not conform (missing numbering, malformed rule heading, duplicate identifier, …)
- [x] "Cited by" lists, for each rule, the sections, rules and examples that cite it
- [x] The index-freshness check fails when the specification's hash differs from the index's
- [x] Pure core plus thin executor; tests call the core only

## Comments

**2026-12-07, built in PR #16, merged as a1bb3ca.** Verified live:

- The workflow `test` ran green on the pull request and on the push of the merge to `main`;
  `checks/run.ts` reported `ok` for the new check `Specification index` next to the six earlier
  checks. 115 unit tests pass, 29 of them new.
- The executor run on `functional-specs/depreciation.md` of `aidlc-sandbox/reference` at
  `v0.1.0`:
  - `write <spec> DEP <index>` wrote an index byte-identical to the golden file: 86 sections,
    123 rules, 15 examples, 12 user functions, version 2.3. `DEP-BR-027` is cited by
    `DEP-BR-097` only, as checked by hand for ticket 10;
  - `check <spec> <index>` exited 0; after one space was appended to the specification it
    exited 1 and named both hashes;
  - with `DEP-BR-012` written with two digits and section 7 unnumbered, `write` exited 1 with
    five problems, each with its line, and wrote nothing.
- The first run on the real specification found two things a naive contract gets wrong, both
  fixed before the pull request: paragraphs that start with "EX-03 shows …" are prose, not
  malformed examples, so only a bold heading is a candidate; the change-history table's
  `| Version | Date | … |` header is not the version, so only a two-column `Version` row is.

Decisions made while building:

- Core `product/scripts/core/specification-index.ts`: `indexSpecification(text, code)` returns
  the index or every problem; `renderIndex()` writes `docs/specification.index.md`;
  `checkIndexFreshness()` compares the SHA-256 in the index's front matter with the
  specification's. Executor `product/scripts/specification-index.ts` with `write` and `check`.
- The contract also requires: one title heading first; unnumbered sections only in a preamble
  before section 1, which holds exactly one `| Version | … |` row; appendices
  `## Appendix A Title` after the last numbered section, in letter order, without subsections;
  rules, examples and user functions only inside numbered sections; no citation of an
  undefined rule; at least one rule. Section numbers must follow their predecessor and have as
  many parts as the heading level minus one.
- The index qualifies every identifier with the code (`DEP-BR-045`, `DEP-EX-07`, `DEP-UF-03`,
  `DEP-5.4`), as Artifacts cite them. Preamble sections are listed without an identifier,
  appendices as `Appendix A`.
- Extents: a rule is its paragraph plus following lists, tables and indented blocks, and a
  paragraph after a block ending with a colon. An example runs to its last table or list
  before the next heading, rule or example. Prose after either belongs to the section.
- "Cited by": the rule or example holding the citation, otherwise the innermost section; a
  rule's own heading and the appendices (Appendix A lists every rule) do not count.
- The golden fixture is a verbatim copy of the specification at `reference@v0.1.0` in
  `checks/fixtures/specification/`; it changes only with that tag.
- Left to ticket 47: calling `write` in start-run before anything is created, and running
  `check` as a required check of the Delivery repository.
