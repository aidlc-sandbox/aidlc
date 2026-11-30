# Asset card: dummy architecture (prototype only)

- Feature: read-only "asset card" showing name, acquisition date, current book value.
- Layers: UI card component -> thin read API -> asset repository (read-only).
- UI: stateless component; renders three labelled fields, no editing controls.
- API: single `GET /assets/{id}` returning `{name, acquiredOn, bookValue}`.
- Repository: one query by id; no writes exposed.
- Book value: computed server-side from cost and a straight-line depreciation rule.
- Dates: stored UTC, rendered in the viewer's locale.
- Errors: unknown id -> 404 and an "asset not found" card state.
- Caching: none in v1; revisit if reads become hot.
- Book value caching: the value is not cached in v1 (computed on each read); if cached later, invalidate on cost or depreciation-rule change.
- Everything here is made up for the prototype.
