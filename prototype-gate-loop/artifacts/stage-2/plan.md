# Delivery plan (dummy)

1. Build the GET `/assets/{id}/card` endpoint per `prototype-gate-loop/artifacts/stage-1/architecture.md`.
2. Build the thin read-only UI component and its error states (404, retry).
3. Add per-asset authorisation, opaque ids and uniform 404s (`prototype-gate-loop/artifacts/stage-1/threats.md`, items 1-2).
4. Add an "as of" timestamp, output escaping and rate limiting (threats 3-5).
5. Add the request log line with asset id and latency.
6. Roll out behind a flag; the asset card team owns follow-up.
