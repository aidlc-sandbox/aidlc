# Provenance of the Skills

One row per Skill: the sources it was written from, in our own words. A licence notice is added
only where text is copied.

| Skill | Sources | Licence notice |
| --- | --- | --- |
| `plan-and-epics` | Matt Pocock's skills, `to-tickets/SKILL.md` at `255351f0a1d3a3a1b6fcf87200c1110f5e8c5777` (MIT): epics as vertical slices, each usable on its own. AWS AI-DLC, `core/aidlc-common/stages/inception/units-generation.md` at `444b5c5da83cad7d3078f97b3d459ce522147c6d` (MIT-0): unique names, no cycles, dependencies only on declared units. `covers`, `excludes`, the order and the templates are ours | none: no text copied |
| `architecture-decision` | Matt Pocock's skills, `domain-modeling/ADR-FORMAT.md` at `255351f0a1d3a3a1b6fcf87200c1110f5e8c5777` (MIT): the sections Context, Decision, Considered options and Consequences. AWS AI-DLC, `core/aidlc-common/stages/inception/domain-design.md` at `444b5c5da83cad7d3078f97b3d459ce522147c6d` (MIT-0): each business object owned by one component, dependencies without cycles. The front matter, the Catalog consultation and the manifest are ours | none: no text copied |
| `contract` | AWS AI-DLC, `core/aidlc-common/stages/inception/contract-design.md` at `444b5c5da83cad7d3078f97b3d459ce522147c6d` (MIT-0): operations as OpenAPI and events as AsyncAPI, one boundary per service. The steps, the operation identifiers and the templates are ours | none: no text copied |
| `story-with-tasks` | GitHub Spec Kit, `templates/spec-template.md` at `451edb8cbf4cb12cb2971b4de9a0c316ff1d22c9` (MIT): stories an actor can use or verify on their own, with Given/When/Then acceptance scenarios. AWS AI-DLC, `core/knowledge/aidlc-product-agent/user-story-patterns.md` at `444b5c5da83cad7d3078f97b3d459ce522147c6d` (MIT-0): stories split by behaviour, never by layer. Matt Pocock's skills, `to-spec/SKILL.md` at `255351f0a1d3a3a1b6fcf87200c1110f5e8c5777` (MIT): no file paths. The Tasks per Target, their Contract operations, the reading by lines and the templates are ours | none: no text copied |
