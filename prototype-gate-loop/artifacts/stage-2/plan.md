# Asset card: dummy delivery plan (prototype only)

1. Build `AssetRepository` (read-only) per `prototype-gate-loop/artifacts/stage-1/architecture.md`.
2. Build `AssetCardService` with straight-line book value calculation (architecture.md).
3. Build `AssetCardView` with escaped output and a "not found" state.
4. Add per-asset access checks and opaque ids (`prototype-gate-loop/artifacts/stage-1/threats.md`, items 1-2).
5. Use generic error messages; source acquisition date from the system of record (threats.md, items 5-6).
6. Test depreciation maths and escaping (threats.md, items 3-4).
