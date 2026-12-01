# Deployment notes (dummy)
- Deploy the API first, then the UI.
- Roll out to staging, then to production.
- No caching in v0, so nothing to warm up.
- Check that unauthenticated requests get rejected.
- Rollback: redeploy the previous version; no data migrations to undo.
