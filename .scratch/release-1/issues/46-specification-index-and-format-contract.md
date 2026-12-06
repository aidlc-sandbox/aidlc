# 46: Specification index and format contract

**What to build:** the index script that validates a functional specification against the format contract and writes its Specification index. The format contract: numbered sections; rules as a bold `<CODE>-BR-nnn Title.` at a paragraph's start; examples `EX-nn` and user functions `UF-nn`; unique identifiers. The index is deterministic and never summarises: sections with their line ranges; rules, examples and user functions with their section; "cited by" for each rule; the document version and the file hash. A check usable as a required check in a delivery repository fails when the specification changed without its index. See the spec, section "Specification ingestion and Reference material (ADR-0009)"; ADR-0009.

**Blocked by:** 42

**Status:** ready-for-agent

- [ ] Run on the real synthetic specification (depreciation), it produces an index; the output is a golden file
- [ ] Non-conforming fixtures are refused, each with a message saying what does not conform (missing numbering, malformed rule heading, duplicate identifier, …)
- [ ] "Cited by" lists, for each rule, the sections, rules and examples that cite it
- [ ] The index-freshness check fails when the specification's hash differs from the index's
- [ ] Pure core plus thin executor; tests call the core only
