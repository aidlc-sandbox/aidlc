# Asset card: dummy architecture (prototype only)

- Read-only card showing asset name, acquisition date and current book value.
- Components:
  - `AssetCardView`: renders the three fields.
  - `AssetCardService`: fetches one asset by id and computes book value.
  - `AssetRepository`: read-only data access, no writes.
- Flow: request (asset id) -> service -> repository -> view model -> card.
- Book value = cost minus straight-line depreciation up to today.
- No caching, no editing, no export in this dummy version.
- Errors: unknown id returns a "not found" card state.
- Everything here is made up for the prototype.
