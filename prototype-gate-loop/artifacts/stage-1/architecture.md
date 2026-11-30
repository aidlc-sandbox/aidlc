# Asset card: dummy architecture (prototype only)

- Read-only card showing asset name, acquisition date and current book value.
- `AssetCardView` renders the fields; `AssetCardService` fetches an asset by id and computes book value.
- `AssetRepository` is read-only data access.
- Flow: request (asset id) -> service -> repository -> view model -> card.
- Book value = cost minus straight-line depreciation up to today.
- No caching, editing or export; unknown id returns a "not found" state. All made up.
