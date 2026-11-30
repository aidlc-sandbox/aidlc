# Deployment notes (dummy)

- Deploy the card service and UI component together behind a feature flag.
- Stage in a test environment first; smoke-test one asset id and one unknown id (expect 404).
- Enable rate limiting before any wider exposure.
- Rollback: switch the flag off; no data migrations involved.
- Everything here is made up for the prototype.
