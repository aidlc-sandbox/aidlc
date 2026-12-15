# A specification with identifiers of its own

Map: [Company inputs map](../map.md)
Type: grilling
Status: open
Blocked by: 06

## Question

How does a Run start from a functional specification that already exists and names its rules
its own way? Today the
[format contract](../../../docs/how-it-works/specification.md#the-format-contract) is fixed in
the index script, start-run refuses a specification that breaks it, and people normalise one
before its Run.

Say first whether it is needed, what it costs for good and what happens without it: a person
normalises each specification by hand, once, and the identifiers the company already uses
elsewhere are replaced by the Product's.

Then decide, on the shape
[What the colleague hands over](06-what-the-colleague-hands-over.md) recorded:

- **The contract as configuration.** Which parts become patterns a company sets (the
  headings' numbering, the identifiers of rules, examples and user functions) and which stay
  fixed because the Specification index, the coverage check and the Artifacts' `covers` need
  them. Where the patterns live, with today's contract as their default.
- **Or an Agent that normalises,** the
  [Cut](../../release-1/cuts.md#specification-and-reference-material) the
  [Roadmap](../../../docs/roadmap.md) already names: its proposal approved by the Functional
  Expert before the Run, the approved text becoming the input. What it costs next to the
  patterns, and whether both are ever needed.
- **What is never done:** changing a word of the specification without a Role's approval.
- **The file format,** if the real one is not Markdown: who converts it, and what proves that
  nothing was lost.
- **The proof in the sandbox:** a second synthetic specification with other identifiers, and
  what its golden index shows.

Add "format contract" to `GLOSSARY.md` if the answer keeps the term.
