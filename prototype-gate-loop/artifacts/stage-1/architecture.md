# Architecture: Asset Card (dummy)

- Read-only card showing asset name, acquisition date, current book value. Dates are shown without time of day.
- Single GET endpoint: `/assets/{id}/card` returns JSON with the three fields.
- Thin UI component renders the JSON; no editing, no local state beyond fetch status.
- Data comes from a hypothetical asset-register service; no writes anywhere.
- Book value is computed upstream; the card only formats it (currency, date).
- Errors: 404 shows "asset not found"; other failures show a retry message.
- Caching: short-lived client cache, no server-side cache.
- Observability: one request log line per call with asset id and latency.
- Everything here is made up for the prototype.
