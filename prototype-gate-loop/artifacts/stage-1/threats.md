# Asset card: dummy threats (prototype only)

1. Unauthorised access: a user views an asset they should not see (check per-asset access).
2. ID enumeration: sequential asset ids let users probe for assets (use opaque ids).
3. Stale or wrong book value: depreciation miscalculated, misleading finance users.
4. Injection: asset name rendered unescaped in the view (escape output).
5. Information leak: error messages reveal whether an id exists.
6. Stale acquisition date: an outdated or wrong acquisition date skews depreciation and book value (source the date from the system of record).
