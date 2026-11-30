# Asset card: dummy threats (prototype only)

- Unauthorized read: a user views assets they should not see. Mitigate with per-asset access checks.
- ID enumeration: sequential ids let someone probe for assets. Use opaque ids.
- Stale book value: a cached or outdated value is shown as current. Compute on read.
- Data leakage in errors: 404 vs 403 reveals asset existence. Return a uniform response.
- Injection via asset name: unescaped name rendered in UI. Escape on output.
- All threats are made up for the prototype.
