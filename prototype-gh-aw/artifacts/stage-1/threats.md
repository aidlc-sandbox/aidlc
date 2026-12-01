# Threats (dummy)
- Unauthorised viewing of asset values: require auth on the endpoint.
- ID enumeration via `/assets/{id}`: use non-sequential IDs.
- Stale book value shown as current: show an "as of" timestamp.
- Injection via the id parameter: use parameterised queries.
- Verbose errors leaking internals: return generic messages.
