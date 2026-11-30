# Asset card: dummy threats (prototype only, all made up)

- Unauthorized access: unauthorized reads, id enumeration, 404 vs 403 leaks. Use per-asset access checks, opaque ids, uniform errors.
- Stale book value: a cached or outdated value shown as current. Compute on read.
- Injection via asset name: unescaped name rendered in UI. Escape on output.
