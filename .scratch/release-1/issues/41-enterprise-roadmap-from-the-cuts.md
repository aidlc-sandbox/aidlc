# Enterprise roadmap from the cuts

Map: [Release 1 map](../map.md)
Type: grilling
Status: open

## Question

How relevant is each cut of release 1 for an enterprise product, and in what order should
the cuts and the Out of scope work be taken up?

The developer wants a detailed document of the cuts, classified by relevance, with
suggestions for progressive improvements that turn the product into an enterprise one.
Decide:

- **Classification.** The levels of relevance and their criteria, for example: blocks
  production use, a risk accepted knowingly, an improvement. Every line of the
  [register of cuts](../cuts.md) gets a level, decided with the developer.
- **Before production.** Which cuts must be taken up before the first real Run in the
  corporate environment, and which **sandbox** cuts return by themselves.
- **Beyond the cuts.** Which items of the map's Out of scope (the evaluation stage,
  integration between Runs, a specification larger than a context window, deployment) enter
  the roadmap, and which "Unverified" items need a check first.
- **Progression.** Steps or waves of improvement, each with its gain and what it depends on.
- **Form and place.** One document, its relation to the register of cuts (which stays the
  index of cuts), and when it is revised (after the vertical slice, after the first corporate
  Run).

## Comments

**2026-12-06, added by the developer before `/to-spec`.** Known so far:

- The register of cuts already says, for every cut, where it was decided and what would have
  to be added to take it up again.

**2026-12-06, from [Production adoption guide](40-production-adoption-guide.md).** The
Adoption guide's acceptance checklist links this roadmap's "before production" list, so the
roadmap needs one. The guide collects every Unverified and Corporate only step; the roadmap
decides which of them need a check before the first corporate Run.
