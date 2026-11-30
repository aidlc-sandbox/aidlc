# Asset card architecture (dummy)

- Feature: read-only "asset card" showing name, acquisition date, current book value.
- UI: a single card component rendering three labelled fields.
- API: `GET /assets/{id}` returns `{ name, acquiredOn, bookValue }`.
- Service: `AssetService.get(id)` reads from the asset repository; no writes.
- Storage: existing assets table (dummy); book value is a stored column, not computed.
- Formatting: dates in ISO 8601, currency with two decimals.
- Errors: unknown id returns 404; the card shows a "not found" state.
- Auth: any authenticated user may read (dummy assumption).
