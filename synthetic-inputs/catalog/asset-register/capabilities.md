# Asset Register: capabilities

## 1. Purpose

The Asset Register is the system of record for the fixed asset master of every legal entity
in the group. It answers the question "which tangible and intangible assets do we own, what
did they cost, where are they and in what state are they?" and announces every change to that
master as an event, so that other services can keep their own views up to date without
polling.

The register records facts about an asset. It does not value assets after acquisition, does
not calculate depreciation or impairment, and does not book anything in the general ledger.

## 2. Owned data

| Data | Description |
| --- | --- |
| Asset | One record per asset, identified by `assetId` in the format `FA-` followed by 8 digits (for example `FA-00012345`). The identifier is assigned at capitalisation and never reused. |
| Legal entity | The legal entity that owns the asset (`legalEntityId`, for example `LE01`). An asset never changes legal entity; an intra-group sale is a disposal in one entity and a capitalisation in the other. |
| Description | Free text, up to 200 characters. |
| Asset category | The category code of the asset (`categoryCode`). |
| Acquisition cost | The capitalised cost as a decimal amount with its currency. It changes only through a cost adjustment. |
| Dates | Acquisition date and in-service date. The in-service date may be later than the acquisition date (for example, machinery awaiting installation). |
| Cost centre and location | The cost centre that bears the asset and the site where it is physically held. |
| Status | `IN_SERVICE`, `OUT_OF_USE` or `DISPOSED`. |
| Quantity | Number of identical units recorded under one asset (for example, 40 office chairs). |
| Asset categories | The list of asset categories: code and name only. |

The list of asset categories is a classification. It carries no useful lives, rates, methods
or other valuation parameters; services that need such parameters keep them themselves, keyed
by category code.

## 3. Capabilities

- **CAP-1 Capitalise an asset.** Asset accountants create an asset with its master data. The
  register validates the legal entity, category, cost centre and dates, assigns the
  `assetId`, sets the status to `IN_SERVICE` and publishes `AssetCapitalised`.
- **CAP-2 Adjust the acquisition cost.** A later invoice, credit note or correction changes
  the acquisition cost by a delta with an effective date and a reason. The register publishes
  `AssetCostAdjusted`.
- **CAP-3 Take out of use and return to use.** An asset that is idle (for example under
  long repair or mothballed) is marked `OUT_OF_USE` with a date and a reason, and later
  returned to `IN_SERVICE` with a date. The register publishes `AssetTakenOutOfUse` and
  `AssetReturnedToUse`.
- **CAP-4 Dispose of an asset, fully or partially.** A full disposal sets the status to
  `DISPOSED`. A partial disposal reduces the quantity and the cost pro rata and leaves the
  status unchanged. The register publishes `AssetDisposed` with the disposed quantity and
  cost.
- **CAP-5 Transfer within the legal entity.** A change of cost centre or location, with an
  effective date. The register publishes `AssetTransferred`.
- **CAP-6 Look up and search assets.** Get one asset by `assetId`; search assets by legal
  entity, category and status, with paging.
- **CAP-7 List asset categories.** The full list of category codes and names, for
  validation and for drop-down lists in user interfaces.
- **CAP-8 Publish the asset event stream.** Every change above is published on
  `assets.asset-events.v1`, keyed by `assetId`, in the order in which it was committed.

## 4. When to use

- You need the master data of an asset (cost, dates, cost centre, status, quantity) and must
  not keep your own copy as the source of truth.
- You maintain a derived view of assets (valuation, insurance, maintenance planning,
  reporting) and need to react to capitalisations, cost changes, status changes, disposals
  and transfers as they happen.
- You need to validate an asset category code or show the list of categories.

## 5. When not to use

- **Not for valuation.** The register holds no net book value, accumulated depreciation,
  impairment or revaluation, and does not compute them. Those belong to the services that own
  the valuation of assets.
- **Not for valuation parameters.** Do not ask for useful lives, depreciation methods or rates
  to be added to asset categories. Categories are code and name only, by design.
- **Not for leased assets.** Right-of-use assets under lease contracts are not capitalised
  here.
- **Not for inventory or consumables.** Stock items, spare parts held for consumption and
  low-cost consumables are managed by inventory systems.
- **Not for ledger postings.** The register books nothing. Postings arising from asset events
  are the responsibility of the consuming service.
- **Not as a bulk extract source.** Do not page through the whole register over REST to
  rebuild a local copy; consume the event stream instead, and use the search operation only
  for interactive or targeted queries.

## 6. Owner team

Asset Master Data team, Finance Platforms.

## 7. Status

Production. API version `v1` (service release 3.4). Event topic `assets.asset-events.v1`,
payload schema version 1.
