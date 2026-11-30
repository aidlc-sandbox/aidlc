# Threats (dummy)

Note: this is the second loop.

- Information disclosure: a user reads the book value of an asset they should not see.
- Tampering: a client alters the id parameter to enumerate assets.
- Injection: an unsanitised asset name rendered in the card (XSS).
- Denial of service: unbounded requests to the read endpoint.
- Stale data: the displayed book value lags the source of truth.
- Rounding errors: the book value is rounded or truncated inconsistently, so the displayed figure differs from the true value.
