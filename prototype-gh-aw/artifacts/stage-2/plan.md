# Delivery plan (dummy)
Based on `prototype-gh-aw/artifacts/stage-1/architecture.md` and `prototype-gh-aw/artifacts/stage-1/threats.md`.
1. Create the made-up `assets` table and `AssetRepository` (read-only query).
2. Add `AssetService` with the straight-line book value rule.
3. Add `GET /assets/{id}` with auth and non-sequential IDs (threats.md: viewing, enumeration).
4. Use parameterised queries and generic 404/500 errors (threats.md: injection, verbose errors).
5. Add the `AssetCard` component with an "as of" timestamp (threats.md: stale value).
6. Test each step, then release.
