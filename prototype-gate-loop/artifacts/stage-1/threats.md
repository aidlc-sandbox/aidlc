# Threats (dummy)

1. Unauthorised read: a user fetches a card for an asset they may not see. Mitigate with per-asset authorisation.
2. ID enumeration: sequential ids let callers probe for assets. Use opaque ids and uniform 404s.
3. Stale book value shown as current. Display an "as of" timestamp.
4. Injection via asset name rendered in the UI. Escape output.
5. Excessive request rate against the upstream register. Apply rate limiting.

Ownership: the asset card team owns these threats and their mitigations (dummy assignment).
