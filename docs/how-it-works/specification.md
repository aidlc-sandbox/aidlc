# The functional specification and its index

A Run starts from one functional specification. It stays one file, `docs/specification.md` of
the Delivery repository, never split and never summarised
([ADR-0009](../adr/0009-a-stage-sees-only-the-reference-material-it-is-entitled-to.md)).
Next to it sits its [Specification index](../../GLOSSARY.md#the-product-and-its-first-use),
`docs/specification.index.md`: a list derived mechanically from the specification, which
Stages read to find the sections they need and which the
[coverage check](artifact-checks.md#coverage) reads to know every rule. One
script, `product/scripts/specification-index.ts`, validates the format contract and writes the
index.

```mermaid
flowchart LR
  spec[/Functional specification/] --> core[Index core]
  code[/Bounded context code/] --> core
  core -- conforms --> index[/Specification index/]
  core -- does not conform --> refused[Refused: what does not conform, line by line]
  index --> fresh[Index-freshness check]
  spec --> fresh
```

## The format contract

The Product imposes a format on specifications and refuses one that breaks it, listing every
problem with its line. People normalise a real specification before its Run; no Agent does.

- **One title** heading, first.
- **A preamble** of unnumbered sections may come before section 1. It holds the document
  control, whose table has exactly one `| Version | <version> |` row.
- **Numbered sections.** `## 1 Title`, `### 1.1 Title`, `#### 1.1.1 Title`: the number has as
  many parts as the heading's level minus one, and follows the previous number.
- **Appendices** may follow the last numbered section as `## Appendix A Title`, in letter
  order, without subsections.
- **Rules** are a bold `<CODE>-BR-nnn Title.` at the start of a paragraph, where `<CODE>` is the
  Bounded context code given to start-run.
- **Examples** are a bold `EX-nn Title.` at the start of a paragraph.
- **User functions** are a list item `- UF-nn Title`.
- Rules, examples and user functions sit inside numbered sections, and each identifier is
  defined once.
- At least one rule is defined, and every rule cited in the numbered sections exists.

## What the index holds

The index adds no wording of its own: titles are copied, and everything else is a number or an
identifier. Identifiers are qualified by the Bounded context code, as Artifacts cite them in
`covers`: `DEP-BR-045`, `DEP-EX-07`, `DEP-UF-03`, `DEP-5.4`.

- **Front matter:** the code, the version from the document control and the SHA-256 of the
  file.
- **Sections** with their line ranges, preamble and appendices included.
- **Rules, examples and user functions** with their innermost section and their lines.
  - A rule spans its paragraph plus the lists, tables and indented blocks that follow it, and
    any paragraph that follows a block ending with a colon.
  - An example spans up to its last table or list.
  - Prose after either belongs to the section.
- **"Cited by"** for each rule: the rules and examples whose text cites it, and the sections
  whose other text does, in the order of the first citation. A rule's mention of itself and
  the appendices, which list every rule, do not count.

The index of the real synthetic specification is a golden file,
[`checks/golden/specification/depreciation.index.md`](../../checks/golden/specification/depreciation.index.md),
built from a copy of the specification at the Reference repository's first tag. A pull request
that changes the contract or the index shows its effect there ([Testing](testing.md)).

## Freshness

The specification is frozen for a Run. [Start-run](repositories.md#starting-a-run) refuses a
specification that breaks the contract before it creates anything, then commits the
specification and its index together. The Delivery repository's `checks` stub runs the
script's `check` command on every pull request and push to `main`, and its ruleset requires
it: the check fails when the specification's SHA-256 differs from the one in the index, so
every identifier cited later refers to one exact text. Both files are also protected paths,
which no Agent may write.

## Portability

The script reads two files and writes one, with no call to GitHub, so it runs the same on
GitHub Enterprise Cloud. A real Northwind Lending specification must meet the format contract,
or be normalised by people, before its Run; the document control of a real specification may
need a Version row added.
