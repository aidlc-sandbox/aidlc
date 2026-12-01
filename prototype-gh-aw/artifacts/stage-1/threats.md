# Asset card: dummy threats (prototype only)

- Unauthorised viewing of another team's asset values (mitigate: per-asset access check).
- ID enumeration via sequential asset IDs (mitigate: opaque IDs, rate limits).
- Stale or wrong book value shown (mitigate: show computed-at timestamp).
- Cached book value goes stale after a cost or depreciation change (mitigate: short TTL, invalidate on change, show computed-at timestamp).
- Verbose errors leaking internals (mitigate: generic error responses).
