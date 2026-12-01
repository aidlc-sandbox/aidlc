# Asset card: dummy architecture (prototype only)

- A read-only card showing asset name, acquisition date and current book value.
- UI: one card component, no editing controls.
- API: `GET /assets/{id}` returns name, acquisition date, book value.
- Service: reads from the asset register; no writes.
- Book value is computed server-side from cost and depreciation.
- Caching: the computed book value is cached per asset with a short TTL and invalidated when cost or depreciation changes.
- Data store: existing asset table, read replica preferred.
- Auth: caller must be allowed to view the asset.
- Observability: request count and latency metrics.
- Everything here is made up.
