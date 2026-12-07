# Functional specification: Depreciation

Fixed asset management, bounded context Depreciation.

## Document control

| Item | Value |
| --- | --- |
| Document | Functional specification, bounded context Depreciation |
| Domain | Fixed asset management |
| Version | 2.3 |
| Status | Approved |
| Approval date | 2026-10-21 |
| Approved by | Fixed asset accounting (business owner), General Accounting, Internal Control |
| Prepared by | Business analysis team, fixed asset modernisation programme |
| Supersedes | Version 2.2 of 2026-07-14 |
| Classification | Internal |

Change history:

| Version | Date | Status | Summary of changes |
| --- | --- | --- | --- |
| 0.1 | 2025-11-03 | Draft | First outline from the analysis of the legacy programs and tables. |
| 0.4 | 2026-01-19 | Draft | Methods, first-year convention and rounding rewritten after workshops with fixed asset accounting. |
| 1.0 | 2026-03-02 | Approved | First approved version. Statutory book only. |
| 1.1 | 2026-04-10 | Approved | Category account mapping moved into Depreciation. |
| 2.0 | 2026-06-01 | Approved | Boundaries aligned with the domain decomposition; aggregates and events added (section 18). |
| 2.1 | 2026-06-23 | Approved | Four-eyes release made mandatory. Catch-up rule added. |
| 2.2 | 2026-07-14 | Approved | Partial disposal and cost adjustment completed; examples recalculated; rounding rule changed (5.6). |
| 2.3 | 2026-10-21 | Approved | Volumes updated with the 2026 inventory; retention aligned. Editorial corrections. |

Conventions:

- Business rules are identified as `DEP-BR-nnn`. A rule is binding; text outside rules explains or gives background.
- Worked examples are identified as `EX-nn`; every amount in them is an expected result, to the cent.
- Amounts are in the functional currency of the legal entity (EUR for every legal entity in the examples) with two decimals. Dates are ISO 8601. Fiscal periods are written `YYYY-Pnn`, for example `2026-P05` for period 5 of fiscal year 2026.
- The words "shall" and "shall not" state requirements. "May" states a permission.
- References to legacy programs and tables (`FA-...`, `FADR...`) are background, not requirements.

## 1 Purpose and scope

### 1.1 Purpose

This document specifies the functions of the Depreciation bounded context of fixed asset management. It is the business reference for the replacement of the legacy depreciation programs, which have run as a monthly batch since the original fixed asset system was introduced and have been modified many times since. The document states what the target solution shall do, not how it shall be built.

Depreciation is the systematic allocation of the depreciable amount of a tangible fixed asset over its useful life. In the organisation, depreciation is calculated monthly for every asset in service, posted to the general ledger of each legal entity, and reported to fixed asset accounting, General Accounting and the auditors. Accuracy to the cent, repeatability and a complete audit trail matter more than speed of change.

### 1.2 Scope

The Depreciation bounded context covers:

- the depreciation profile of every asset: the method, the useful life, the residual value and the depreciation calculated so far;
- the depreciation parameters per legal entity and asset category, and the mapping of each category to general ledger accounts;
- the calculation of depreciation per fiscal period by the methods in section 5;
- the periodic depreciation run of each legal entity, its review and release, and the posting requests sent to the general ledger;
- the effect on depreciation of events that happen to the asset: entry into service, cost adjustments, transfers, taking out of use and return to use, full and partial disposal;
- changes in estimate decided by fixed asset accounting;
- inquiries on depreciation and projections of future depreciation.

### 1.3 Out of scope

The following are outside the Depreciation bounded context:

- the maintenance of asset master data and the recording of disposals, which belong to the Asset Register (19.1);
- the list of asset categories; Depreciation owns only the parameters attached to a category;
- the booking of journals and the chart of accounts (19.2);
- proceeds, gains and losses on disposal, recorded by General Accounting;
- tax depreciation and any book other than the statutory book. The legacy tax book (`FA-DEPPRF` record type `T`) is unused and not migrated;
- leased and right-of-use assets, which are not fixed assets of the register;
- revaluation and impairment, recorded by General Accounting by manual journal; where an impairment changes future depreciation, a change in estimate is recorded (section 11);
- foreign currency: every asset is held in the functional currency of its legal entity.

### 1.4 Legal entities and the statutory book

The organisation has twelve legal entities, `LE01` to `LE12`, each with its own general ledger and fiscal calendar. Depreciation is calculated in the statutory book only, in the functional currency of the legal entity. Every legal entity currently uses the calendar year as fiscal year, but the rules refer to fiscal years and periods, never to calendar months. Every worked example uses `LE01`; period 5 of fiscal year 2026 is May 2026.

### 1.5 Relation to the legacy system

The legacy system consists of the screens `FA10` to `FA45`, the monthly batch FADR100 (calculation), FADR110 (catch-up), FADR200 (general ledger interface file `GLIF01`) and FADR300 (overnight projections). Its relevant tables are:

| Legacy table | Content |
| --- | --- |
| `FA-DEPPRF` | depreciation profile per asset and book |
| `FA-CATPARM` | depreciation parameters per legal entity and category |
| `FA-ACCMAP` | general ledger accounts per legal entity and category (held in the interface library) |
| `FA-PERIODS` | fiscal periods per legal entity, with their dates and status |
| `FA-DEPHIST` | depreciation calculated per asset and period |
| `FA-RUNCTL` | control record of each monthly run |

Where this specification deliberately departs from the legacy behaviour, the departure is noted.

## 2 Terms

| Term | Meaning |
| --- | --- |
| Accumulated depreciation | Depreciation calculated for an asset since entry into service, less any derecognised on partial disposal (DEP-BR-012). |
| Acquisition cost | The capitalised cost held by the Asset Register, including cost adjustments. Also called cost. |
| Asset | A fixed asset of the register, identified by `FA-` and eight digits; it may represent a quantity of identical items. |
| Asset category | The classification of an asset, for example `MACH` Machinery and equipment. |
| Catch-up | Depreciation of an earlier period, calculated in a later run (DEP-BR-047). |
| Depreciable base | Acquisition cost less residual value. |
| Depreciation profile | The record of how an asset is depreciated and what has been depreciated so far (section 4). |
| Entry into service | The moment the asset is ready for use; its date is the in-service date. |
| First fiscal year | The fiscal year that contains the in-service date. |
| Fiscal period | One of the twelve periods of a fiscal year of a legal entity, plus an optional period 13 for year-end adjustments. Also called period. |
| Net book value (NBV) | Acquisition cost less accumulated depreciation. |
| Period amount | The depreciation of an asset for one period. |
| Planned end period | The last fiscal period in which depreciation of an asset is planned (DEP-BR-028). |
| Remaining depreciable amount | Depreciable base less accumulated depreciation. |
| Remaining periods | The number of periods from a given period up to and including the planned end period, period 13 excluded. |
| Residual value | The amount expected from the asset at the end of its useful life, net of disposal costs. |
| Run | The calculation, review, release and posting of the depreciation of one legal entity for one period (section 9). |
| Segment | Consecutive periods of one fiscal year over which one amount is allocated evenly (DEP-BR-016). |
| Useful life | The period, in whole years, over which the asset is expected to be used. |
| Year amount | The amount allocated to a fiscal year or to a segment of it, before division into period amounts. |

## 3 Actors and user functions

### 3.1 Actors

Three roles use Depreciation. Other bounded contexts interact with it through notices and requests (section 19).

**Fixed asset accountant.** Member of the fixed asset team of one or more legal entities. Proposes category parameters, account mappings and changes in estimate, reviews new profiles, prepares runs and resolves their exceptions.

**Accounting supervisor.** Senior member of fixed asset accounting or General Accounting. Approves what accountants propose and releases runs. A supervisor may prepare a run, which another supervisor must then release.

**Auditor.** Internal or external auditor. Reads everything, including the audit trail; changes nothing.

**DEP-BR-001 Roles.** The system shall support the three roles fixed asset accountant, accounting supervisor and auditor, and shall allow each user function only to the roles listed for it in 3.3. A user may hold more than one role; each action is checked against the role it requires.

**DEP-BR-002 Access by legal entity.** A user shall see and act on the data of only those legal entities for which the user is authorised. Inquiries, projections, run lists, exports and reports shall contain only data of those legal entities, and a request that names a legal entity the user is not authorised for shall be refused.

**DEP-BR-003 Four-eyes principle.** Where a function requires preparation and approval, the user who approves or releases shall not be the user who prepared, and the system shall enforce this whatever roles the user holds. This applies to the release of a run (DEP-BR-050), to changes of category parameters and account mapping (DEP-BR-033) and to changes in estimate (DEP-BR-072).

**DEP-BR-004 Auditor access.** The auditor role shall have read access to every function and every record of Depreciation for the authorised legal entities, including the audit trail and past runs, and shall have no function that changes data or starts a run, a posting or a projection that is stored.

In the legacy system any user with update rights could release a run on `FA-RUNCTL`; Internal Control requires the system to enforce the principle.

### 3.2 Screens and their information content

This section describes what each screen shows and allows. It does not prescribe layout, navigation or visual design.

**Profile list.** The profiles of a legal entity, filtered by category, cost centre, state, method and in-service period, searchable by asset identifier: asset identifier, description, category, cost centre, method, useful life, in-service and planned end period, cost, accumulated depreciation, NBV and state. Profiles `PENDING` or `HELD` can be listed on their own.

**Profile detail.** One profile: the asset data received from the Asset Register; the depreciation data (the attributes of 18.1.1); the current values (accumulated depreciation, NBV, remaining depreciable amount, remaining periods); the state and, if suspended or held, since when and why; the period-by-period history with the run of each amount; the changes applied and the notices received. From here the accountant amends the profile before its first depreciation (DEP-BR-009), proposes a change in estimate and resolves a hold.

**Schedule view.** For one profile, posted periods and projected future periods up to the planned end period, with year subtotals.

**Category parameters.** Lists the category parameters of a legal entity with their versions, and lets the accountant propose a new version and the supervisor approve or reject it (section 7).

**Account mapping.** Lists the category account mapping of a legal entity with its versions, and lets the accountant propose and the supervisor approve or reject a new version (section 10).

**Run list.** The runs of a legal entity by period, with state, version, preparer, releaser, dates, number of assets, total, exceptions and posting result.

**Run detail.** One run with its report (DEP-BR-049) and posting batches. The accountant recalculates, discards or submits the run here; the supervisor releases or returns it.

**Changes in estimate.** The proposals with their state, before and after values and simulation (DEP-BR-109); the supervisor approves or rejects them here.

**Projection.** Request and results of projections (section 17) by year or period, by category, cost centre or asset.

**Audit trail.** Lists the changes to profiles, parameters, mappings, changes in estimate and runs, filtered by object, user, function and date (DEP-BR-118).

### 3.3 User functions

- UF-01 View profiles, schedules and history: all roles.
- UF-02 Amend a profile before its first depreciation: accountant, supervisor.
- UF-03 Resolve a pending or held profile: accountant, supervisor.
- UF-04 Propose category parameters or account mapping: accountant, supervisor.
- UF-05 Approve or reject category parameters or account mapping: supervisor.
- UF-06 Propose a change in estimate, single or by selection: accountant, supervisor.
- UF-07 Approve or reject a change in estimate: supervisor.
- UF-08 Prepare, recalculate, discard or submit a run: accountant, supervisor.
- UF-09 Release or return a run: supervisor.
- UF-10 View runs, run reports and posting results: all roles.
- UF-11 Request and view projections; simulate a change in estimate: accountant, supervisor; the auditor views only.
- UF-12 View the audit trail and export results: all roles.

The auditor may view projections that others have requested and may request a projection whose results are shown on screen and not stored.

## 4 Depreciation profile

### 4.1 Purpose of the profile

Every capitalised asset has one depreciation profile, the successor of the legacy record `FA-DEPPRF` (book `S`). It holds how the asset is depreciated, what has been depreciated so far and the state of depreciation, with a copy of the few master data items needed for calculation and posting, refreshed from the notices of the Asset Register.

**DEP-BR-005 One profile per asset.** The system shall hold exactly one depreciation profile for each capitalised asset, identified by the asset identifier. A second capitalisation notice for an asset that already has a profile shall not create another profile; it shall be recorded and reported to the accountant as an exception.

**DEP-BR-006 Creation on capitalisation.** When the Asset Register notifies that an asset has been capitalised, the system shall create its depreciation profile with the legal entity, category, cost centre, acquisition cost, quantity and in-service date of the notice.

**DEP-BR-007 Parameters taken from the category.** At creation, the system shall copy into the profile the method, useful life, declining-balance rate and residual value percentage of the category parameters of the asset's legal entity and category that are valid at the in-service date (DEP-BR-033). After creation the profile keeps these values; later versions of the category parameters do not change it (DEP-BR-034).

**DEP-BR-008 Pending profile.** If no category parameters or no account mapping are valid for the asset's legal entity and category at the in-service date, the system shall create the profile in state `PENDING`, shall not depreciate it, and shall list it as an exception in every run of the legal entity until the parameters or the mapping exist and the accountant has resolved the profile. When the profile is resolved, depreciation of the periods already passed is calculated as catch-up (DEP-BR-047).

**DEP-BR-009 Amendment before the first depreciation.** Until the first run that depreciates the asset has been posted, the accountant may amend the method, the useful life, the declining-balance rate and the residual value of the profile, for example when an asset of a category needs a shorter life than the category default. After that run, these values may be changed only by a change in estimate (section 11). Every amendment is recorded in the audit trail.

The legacy screen `FA21` allowed profile parameters to be overwritten at any time, restating the history; this caused audit findings and is not retained.

### 4.2 Amounts of the profile

**DEP-BR-010 Depreciable base.** The depreciable base of an asset shall be its acquisition cost less its residual value. The depreciable base shall not be negative; a residual value greater than the cost shall be refused.

**DEP-BR-011 Residual value.** At creation, the residual value shall be the acquisition cost multiplied by the residual value percentage of the category parameters, rounded half-up to two decimals. The accountant may set the residual value of a profile individually (DEP-BR-009, DEP-BR-067); the profile then records that the residual value was set individually, and the percentage no longer applies to it.

**DEP-BR-012 Accumulated depreciation and net book value.** The system shall hold for each profile the accumulated depreciation, the sum of the period amounts calculated in posted runs less any accumulated depreciation derecognised on partial disposal, and shall derive the NBV as acquisition cost less accumulated depreciation. The depreciation of a run that is not yet posted shall be shown separately and shall not be included in accumulated depreciation until the run is posted.

**DEP-BR-013 Remaining depreciable amount.** The remaining depreciable amount at the start of a period shall be the depreciable base less the accumulated depreciation at the end of the previous period. Depreciation stops when it reaches zero.

### 4.3 States of the profile

**DEP-BR-014 Profile states.** A profile shall be in exactly one of the following states.

| State | Meaning | Depreciated by the run |
| --- | --- | --- |
| `PENDING` | Created, but parameters or account mapping are missing, or awaiting review by the accountant. | No |
| `ACTIVE` | In service and being depreciated. | Yes |
| `SUSPENDED` | The asset is out of use (section 14). | No |
| `HELD` | Held for review by the accountant because of an inconsistency (for example DEP-BR-079). | No |
| `FULLY_DEPRECIATED` | The remaining depreciable amount is zero; the asset is still in the register. | No |
| `NOT_DEPRECIATED` | The category is not depreciated (DEP-BR-035). | No |
| `CLOSED` | The asset has been fully disposed of and its disposal has been posted. | No |

The allowed transitions are:

| From | To | Trigger |
| --- | --- | --- |
| (none) | `PENDING`, `ACTIVE` or `NOT_DEPRECIATED` | Creation on capitalisation (DEP-BR-006, DEP-BR-008, DEP-BR-035) |
| `PENDING` | `ACTIVE` | Resolution by the accountant |
| `ACTIVE` | `SUSPENDED` | Asset taken out of use (DEP-BR-084) |
| `SUSPENDED` | `ACTIVE` | Asset returned to use (DEP-BR-087) |
| `ACTIVE` | `HELD` | Inconsistency detected (DEP-BR-048, DEP-BR-079) |
| `HELD` | `ACTIVE` | Resolution by the accountant |
| `ACTIVE` | `FULLY_DEPRECIATED` | Posting of the run that depreciates the planned end period, or that brings the remaining depreciable amount to zero |
| `FULLY_DEPRECIATED` | `ACTIVE` | Cost adjustment or change in estimate that leaves a remaining depreciable amount (DEP-BR-080) |
| `ACTIVE`, `SUSPENDED`, `HELD`, `FULLY_DEPRECIATED`, `NOT_DEPRECIATED` | `CLOSED` | Posting of a full disposal (DEP-BR-091) |

A profile in state `CLOSED` accepts no further change. A partial disposal does not change the state of the profile.


## 5 Depreciation methods

### 5.1 Available methods

**DEP-BR-015 Methods.** The system shall support the methods straight-line (`SL`) and declining balance with switch to straight-line (`DB`), and the indicator `NONE` for categories that are not depreciated. The method of a profile is taken from the category parameters (DEP-BR-007) and may be changed only as described in DEP-BR-009 and section 11.

The legacy sum-of-the-years'-digits method (`SY`) has not been used since 2014 and is not supported.

Both methods work the same way. Each fiscal year is divided into one or more segments; for each segment the system determines a year amount, rounds it, and divides it evenly over the periods of the segment. The first fiscal year follows section 6. Because each year amount is recalculated from the remaining depreciable amount and the remaining periods, rounding differences and changes of the base are spread over the following periods without adjustment postings.

### 5.2 Segments

**DEP-BR-016 Segment.** A segment shall be a run of consecutive periods of one fiscal year, periods 1 to 12 only, over which one year amount is allocated evenly. A segment starts at the first period of each fiscal year, at the period of entry into service, and at every period in which a recalculation takes effect under this specification, such as a change in estimate (section 11), a cost adjustment (section 12) or a partial disposal (section 15). A segment ends at period 12 of its fiscal year, at the planned end period if that comes first, or at the period before the start of the next segment.

**DEP-BR-017 Values at the start of a segment.** At the start of each segment the system shall determine:

- R, the remaining depreciable amount at the start of the first period of the segment (DEP-BR-013);
- m, the number of periods of the segment, counted from its first period up to period 12 of the fiscal year or up to the planned end period if that falls in the same fiscal year;
- M, the remaining periods from the first period of the segment up to and including the planned end period.

### 5.3 Straight-line

**DEP-BR-018 Straight-line year amount.** For a segment that is not in the first fiscal year, the straight-line year amount shall be R multiplied by m and divided by M.

Without changes, this gives every full fiscal year after the first the depreciable base divided by the useful life, up to rounding. Expressed through R and M, the same rule applies after a change in estimate, a cost adjustment or a partial disposal; in the fiscal year of the planned end period, where m equals M, it gives exactly the remaining depreciable amount.

### 5.4 Declining balance with switch to straight-line

**DEP-BR-019 Declining-balance year amount.** For a segment that is not in the first fiscal year, the declining-balance year amount shall be R multiplied by the declining-balance rate of the profile and by m, divided by 12.

The rate is applied to the remaining depreciable amount, after deduction of the residual value, so the method never depreciates below the residual value.

**DEP-BR-020 Switch to straight-line.** For a profile with method `DB`, the system shall at the start of each segment calculate both the declining-balance year amount (DEP-BR-019) and the straight-line year amount (DEP-BR-018) on the same R, m and M. If the straight-line amount is higher than the declining-balance amount, the system shall use the straight-line amount, shall record on the profile that it has switched to straight-line, and shall use the straight-line amount for every later segment of the profile without comparing again. If the two amounts are equal, the declining-balance amount is used. The comparison shall be made on the amounts before rounding.

In the last fiscal year m equals M, so the straight-line amount is the whole remaining depreciable amount and every declining-balance profile switches at the latest then.

FADR100 compared rounded amounts and skipped the first year; the comparison of DEP-BR-020 and DEP-BR-029 was agreed in version 0.4.

### 5.5 Rounding and allocation to periods

**DEP-BR-021 Rounding of the year amount.** The year amount of a segment shall be rounded half-up to two decimals.

**DEP-BR-022 Period amount.** The period amount of each period of a segment shall be the rounded year amount of the segment divided by m, rounded half-up to two decimals.

**DEP-BR-023 Planned end period absorbs the rounding difference.** The period amount of the planned end period shall be the remaining depreciable amount at the start of that period, so that at the end of the planned end period the accumulated depreciation equals the depreciable base exactly and the NBV equals the residual value.

**DEP-BR-024 No depreciation beyond the depreciable base.** No period amount shall exceed the remaining depreciable amount at the start of the period. If the period amount of DEP-BR-022 would exceed it, the period amount shall be the remaining depreciable amount, and the profile becomes fully depreciated at the posting of that period, even before its planned end period.

**DEP-BR-025 Year totals.** The sum of the period amounts of a segment may differ from its rounded year amount by the rounding of the period amounts. The difference shall not be corrected within the fiscal year; it is taken into account in R of the next segment, and finally by DEP-BR-023.

### 5.6 Departure from the legacy rounding

FADR100 rounded period amounts down and let period 12 of every year absorb the difference, producing a jump in December. Version 2.2 replaced this by DEP-BR-021 to DEP-BR-025: only the planned end period absorbs the difference, and a year's depreciation may differ by a few cents from the base divided by the life.

### 5.7 Worked examples of the methods

The examples below use the first-year convention of section 6. EX-01 shows straight-line where no rounding difference arises; EX-02 shows straight-line with rounding and the absorption in the planned end period.

**EX-01 Straight-line without rounding differences.**

| Input | Value |
| --- | --- |
| Asset | FA-00010231, server rack, legal entity LE01 |
| Category | ITHW IT hardware |
| Method | Straight-line |
| Acquisition cost | 12,000.00 |
| Residual value | 0.00 |
| Useful life | 5 years |
| In-service date | 2025-03-10 (period 2025-P03) |
| Planned end period | 2030-P06 |

Expected results:

| Fiscal year | Periods | No. | Year amount | Period amount | Depreciation in year | Accumulated at year end | NBV at year end |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025 | P03-P12 | 10 | 1,200.00 | 120.00 | 1,200.00 | 1,200.00 | 10,800.00 |
| 2026 | P01-P12 | 12 | 2,400.00 | 200.00 | 2,400.00 | 3,600.00 | 8,400.00 |
| 2027 | P01-P12 | 12 | 2,400.00 | 200.00 | 2,400.00 | 6,000.00 | 6,000.00 |
| 2028 | P01-P12 | 12 | 2,400.00 | 200.00 | 2,400.00 | 8,400.00 | 3,600.00 |
| 2029 | P01-P12 | 12 | 2,400.00 | 200.00 | 2,400.00 | 10,800.00 | 1,200.00 |
| 2030 | P01-P06 | 6 | 1,200.00 | 200.00 | 1,200.00 | 12,000.00 | 0.00 |

**EX-02 Straight-line with rounding; the planned end period absorbs the difference.**

| Input | Value |
| --- | --- |
| Asset | FA-00020417, packaging machine, legal entity LE01 |
| Category | MACH Machinery and equipment |
| Method | Straight-line |
| Acquisition cost | 10,000.00 |
| Residual value | 500.00 (5 % of cost) |
| Depreciable base | 9,500.00 |
| Useful life | 7 years |
| In-service date | 2025-08-20 (period 2025-P08) |
| Planned end period | 2032-P06 |

Expected results, year by year:

| Fiscal year | Periods | No. | Year amount | Period amount | Depreciation in year | Accumulated at year end | NBV at year end |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025 | P08-P12 | 5 | 678.57 | 135.71 | 678.55 | 678.55 | 9,321.45 |
| 2026 | P01-P12 | 12 | 1,357.15 | 113.10 | 1,357.20 | 2,035.75 | 7,964.25 |
| 2027 | P01-P12 | 12 | 1,357.14 | 113.10 | 1,357.20 | 3,392.95 | 6,607.05 |
| 2028 | P01-P12 | 12 | 1,357.12 | 113.09 | 1,357.08 | 4,750.03 | 5,249.97 |
| 2029 | P01-P12 | 12 | 1,357.13 | 113.09 | 1,357.08 | 6,107.11 | 3,892.89 |
| 2030 | P01-P12 | 12 | 1,357.16 | 113.10 | 1,357.20 | 7,464.31 | 2,535.69 |
| 2031 | P01-P12 | 12 | 1,357.13 | 113.09 | 1,357.08 | 8,821.39 | 1,178.61 |
| 2032 | P01-P06 | 6 | 678.61 | 113.10 / 113.11 | 678.61 | 9,500.00 | 500.00 |

Expected results, period by period, first and last fiscal year:

| Period | Depreciation | Accumulated | NBV |
| --- | ---: | ---: | ---: |
| 2025-P08 | 135.71 | 135.71 | 9,864.29 |
| 2025-P09 | 135.71 | 271.42 | 9,728.58 |
| 2025-P10 | 135.71 | 407.13 | 9,592.87 |
| 2025-P11 | 135.71 | 542.84 | 9,457.16 |
| 2025-P12 | 135.71 | 678.55 | 9,321.45 |
| 2032-P01 | 113.10 | 8,934.49 | 1,065.51 |
| 2032-P02 | 113.10 | 9,047.59 | 952.41 |
| 2032-P03 | 113.10 | 9,160.69 | 839.31 |
| 2032-P04 | 113.10 | 9,273.79 | 726.21 |
| 2032-P05 | 113.10 | 9,386.89 | 613.11 |
| 2032-P06 | 113.11 | 9,500.00 | 500.00 |

In EX-02 the period amount is 113.10 in 2026 and 2027 (1,357.15 and 1,357.14 divided by 12, rounded half-up); the higher depreciation of those years lowers R, and the period amount falls to 113.09 in 2028. The planned end period 2032-P06 takes the remaining 113.11.

EX-03 shows declining balance with the switch to straight-line, and EX-04 its period amounts in the first fiscal year.

**EX-03 Declining balance with switch to straight-line.**

| Input | Value |
| --- | --- |
| Asset | FA-00050302, delivery van, legal entity LE01 |
| Category | VEHI Vehicles |
| Method | Declining balance, 40 % |
| Acquisition cost | 25,000.00 |
| Residual value | 1,250.00 (5 % of cost) |
| Depreciable base | 23,750.00 |
| Useful life | 5 years |
| In-service date | 2025-04-15 (period 2025-P04) |
| Planned end period | 2030-P06 |

Expected results:

| Fiscal year | Periods | No. | Remaining amount at start | DB amount | SL amount | Method applied | Year amount | Period amount | Depreciation in year | Accumulated at year end | NBV at year end |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 2025 | P04-P12 | 9 | 23,750.00 | 4,750.00 | 2,375.00 | DB | 4,750.00 | 527.78 | 4,750.02 | 4,750.02 | 20,249.98 |
| 2026 | P01-P12 | 12 | 18,999.98 | 7,599.99 | 4,222.22 | DB | 7,599.99 | 633.33 | 7,599.96 | 12,349.98 | 12,650.02 |
| 2027 | P01-P12 | 12 | 11,400.02 | 4,560.01 | 3,257.15 | DB | 4,560.01 | 380.00 | 4,560.00 | 16,909.98 | 8,090.02 |
| 2028 | P01-P12 | 12 | 6,840.02 | 2,736.01 | 2,736.01 | DB | 2,736.01 | 228.00 | 2,736.00 | 19,645.98 | 5,354.02 |
| 2029 | P01-P12 | 12 | 4,104.02 | 1,641.61 | 2,736.01 | SL (switch) | 2,736.01 | 228.00 | 2,736.00 | 22,381.98 | 2,618.02 |
| 2030 | P01-P06 | 6 | 1,368.02 | 273.60 | 1,368.02 | SL | 1,368.02 | 228.00 / 228.02 | 1,368.02 | 23,750.00 | 1,250.00 |

In 2028 the declining-balance and straight-line amounts are equal before rounding (6,840.02 × 40 % = 6,840.02 × 12 / 30 = 2,736.008); under DEP-BR-020 the declining-balance amount is kept. In 2029 the straight-line amount is higher and the profile switches. From then on the straight-line amount applies without further comparison.

**EX-04 Declining balance, period by period in the first fiscal year.**

Inputs: as EX-03. Expected results, fiscal year 2025:

| Period | Depreciation | Accumulated | NBV |
| --- | ---: | ---: | ---: |
| 2025-P04 | 527.78 | 527.78 | 24,472.22 |
| 2025-P05 | 527.78 | 1,055.56 | 23,944.44 |
| 2025-P06 | 527.78 | 1,583.34 | 23,416.66 |
| 2025-P07 | 527.78 | 2,111.12 | 22,888.88 |
| 2025-P08 | 527.78 | 2,638.90 | 22,361.10 |
| 2025-P09 | 527.78 | 3,166.68 | 21,833.32 |
| 2025-P10 | 527.78 | 3,694.46 | 21,305.54 |
| 2025-P11 | 527.78 | 4,222.24 | 20,777.76 |
| 2025-P12 | 527.78 | 4,750.02 | 20,249.98 |

## 6 Entry into service and the first-year convention

### 6.1 Start of depreciation

Depreciation starts when the asset enters into service, not when it is acquired or capitalised. The in-service date is received with the capitalisation.

**DEP-BR-026 First period of depreciation.** Depreciation of an asset shall start in the fiscal period that contains its in-service date (DEP-BR-037). Periods before it carry no depreciation for the asset.

### 6.2 First-year convention

The organisation applies a half-year convention to the fiscal year in which an asset enters into service. It avoids spurious precision for useful lives estimated in whole years, and makes the first-year depreciation independent of how quickly a capitalisation is processed.

**DEP-BR-027 Half-year convention.** In the first fiscal year of every asset, the depreciation for the fiscal year shall be one half of the full annual amount, whatever the date of entry into service within that fiscal year. The full annual amount is the amount the method would give for a full fiscal year at entry into service:

- for straight-line, the depreciable base divided by the useful life in years;
- for declining balance, the depreciable base multiplied by the declining-balance rate.

The first-year amount shall be one half of the full annual amount, rounded half-up to two decimals.

**DEP-BR-028 Planned end period.** At entry into service the system shall set the planned end period of the profile to period 6 of the fiscal year that follows the first fiscal year by as many years as the useful life. An asset with a useful life of five years that enters into service in fiscal year 2025 has the planned end period 2030-P06.

The first fiscal year bears half a year of depreciation, the following fiscal years one year each, and the remaining half year falls in periods 1 to 6 of the last fiscal year.

**DEP-BR-029 First-year convention for declining balance.** For a profile with method `DB`, the system shall compare in the first fiscal year one half of the declining-balance full annual amount with one half of the straight-line full annual amount, and shall apply DEP-BR-020 to the result: if the straight-line half is higher, the profile switches to straight-line from its first fiscal year.

With the rates in use (section 7) the switch never happens in the first year; the rule exists for the case where a rate is set lower than one divided by the useful life.

**DEP-BR-030 Allocation of the first-year amount.** The first-year amount shall form one segment from the period of entry into service to period 12 of the first fiscal year, and shall be divided evenly over its periods by DEP-BR-022. If a recalculation takes effect within the first fiscal year, the year amount of the new segment shall be the first-year amount recalculated on the changed data less the depreciation already calculated for the asset in the first fiscal year.

An asset that enters into service in period 1 has its first-year amount spread over twelve periods; an asset that enters into service in period 12 has the whole first-year amount in period 12. EX-05 shows two such assets.

**EX-05 First-year convention and the date of entry into service.**

| Input | Value |
| --- | --- |
| Assets | FA-00031001 and FA-00031002, two identical pools of laptops, LE01 |
| Category | ITHW IT hardware |
| Method | Straight-line |
| Acquisition cost | 6,000.00 each |
| Residual value | 0.00 |
| Useful life | 5 years |

Expected results:

| Asset | In-service date | First period | Periods in 2025 | Period amount | Depreciation 2025 | Depreciation 2026 | Planned end period |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| FA-00031001 | 2025-01-02 | 2025-P01 | 12 | 50.00 | 600.00 | 1,200.00 | 2030-P06 |
| FA-00031002 | 2025-12-30 | 2025-P12 | 1 | 600.00 | 600.00 | 1,200.00 | 2030-P06 |

The two assets of EX-05 have the same depreciation in every year and the same planned end period, although one entered into service almost a year after the other.

The legacy field `FA-CATPARM-CONV` also allowed values `M` and `F`; no category uses them, and only the half-year convention is supported.

## 7 Category parameters

### 7.1 Content

Depreciation parameters are held per legal entity and asset category, so each legal entity can depreciate a category as local requirements demand. The list of categories belongs to the Asset Register.

**DEP-BR-031 Parameters per legal entity and category.** The system shall hold, for each combination of legal entity and asset category used by assets of that legal entity, the category parameters: method, useful life in years, declining-balance rate, residual value percentage, the indicator of eligibility for low-value treatment, and the validity of the version (DEP-BR-033).

**DEP-BR-032 Validation of parameters.** The system shall accept a version of category parameters only if: the method is `SL`, `DB` or `NONE`; for `SL` and `DB`, the useful life is a whole number of years from 1 to 50; for `DB`, the declining-balance rate is a percentage greater than 0 and at most 100 with up to two decimals, and for `SL` and `NONE` it is empty; the residual value percentage is from 0 to 50 with up to two decimals; the category exists in the list of categories of the Asset Register.

**DEP-BR-033 Versions and validity.** A change of category parameters shall create a new version with a valid-from date; a version is valid from that date until the day before the valid-from date of the next approved version. Versions shall never be deleted or overwritten. A version is proposed by an accountant and becomes valid only when approved by a supervisor other than the proposer (DEP-BR-003); a proposed version may be rejected, with a reason. The valid-from date of a new version shall not be earlier than the start of the earliest open fiscal period of the legal entity.

**DEP-BR-034 No effect on existing profiles.** A new version of category parameters shall apply only to profiles created with an in-service date within its validity. It shall not change existing profiles. To change existing profiles, fixed asset accounting records a change in estimate, which can be applied to a selection of profiles (DEP-BR-074).

**DEP-BR-035 Categories not depreciated.** For a category whose method is `NONE`, the system shall create the profile in state `NOT_DEPRECIATED`, shall not calculate depreciation for it and shall not require an account mapping. The profile still records the asset and its cost, so that inquiries and reconciliations are complete. A full disposal closes it without depreciation postings.

### 7.2 Parameters of legal entity LE01

The table below shows the category parameters of `LE01` valid from 2023-01-01. They are used by every worked example. Other legal entities have their own values.

| Category | Name | Method | Useful life (years) | DB rate | Residual value % | Low-value eligible |
| --- | --- | --- | ---: | ---: | ---: | --- |
| `LAND` | Land | `NONE` | - | - | 0 | No |
| `BLDG` | Buildings | `SL` | 33 | - | 10 | No |
| `MACH` | Machinery and equipment | `SL` | 7 | - | 5 | No |
| `VEHI` | Vehicles | `DB` | 5 | 40 % | 5 | No |
| `ITHW` | IT hardware | `SL` | 5 | - | 0 | No |
| `FURN` | Furniture and fittings | `SL` | 8 | - | 0 | Yes |
| `OFFC` | Office equipment | `SL` | 5 | - | 0 | Yes |
| `TOOL` | Tools and workshop equipment | `SL` | 4 | - | 0 | No |
| `SOFT` | Purchased software | `SL` | 3 | - | 0 | No |

Low-value eligible: indicator held per category; see DEP-BR-097.

In `FA-CATPARM` the useful life was held in months; the migration converts it to years and reports values that are not multiples of twelve.

### 7.3 Residual value and depreciable base

EX-06 shows the residual value and the depreciable base that the system derives at creation from the parameters above, with the rounding of DEP-BR-011.

**EX-06 Residual value and depreciable base from the category parameters.**

Inputs and expected results (legal entity LE01, no individual residual value):

| Asset | Category | Acquisition cost | Residual value % | Residual value | Depreciable base |
| --- | --- | ---: | ---: | ---: | ---: |
| FA-00040011 | BLDG | 1,250,000.00 | 10 % | 125,000.00 | 1,125,000.00 |
| FA-00040012 | MACH | 84,333.30 | 5 % | 4,216.67 | 80,116.63 |
| FA-00040013 | VEHI | 31,990.00 | 5 % | 1,599.50 | 30,390.50 |
| FA-00040014 | ITHW | 7,420.55 | 0 % | 0.00 | 7,420.55 |
| FA-00040015 | FURN | 18,205.90 | 0 % | 0.00 | 18,205.90 |

## 8 Fiscal periods

### 8.1 Need

Depreciation is calculated, posted and reported per fiscal period. The calculations need to know which period contains a date (in-service, effective, out-of-use, return-to-use and disposal dates), the start and end dates of a period, and whether a period is open for posting.

### 8.2 The legacy period table

In the legacy system, the periods were held in the table `FA-PERIODS`, one record per legal entity, fiscal year and period number, with the fields:

| Field | Content |
| --- | --- |
| `FAP-LE` | legal entity |
| `FAP-YEAR` | fiscal year |
| `FAP-PERIOD` | period number, 01 to 13 |
| `FAP-START` | first day of the period |
| `FAP-END` | last day of the period |
| `FAP-STATUS` | `O` open, `C` closed |
| `FAP-UPD-DATE`, `FAP-UPD-USER` | last update |

The fixed asset team created the records of each new fiscal year with screen `FA40` and set the status by hand when General Accounting, which opens and closes the periods, announced a change. The copy was sometimes out of step, and a run was posted into a period already closed. FADR100 read `FA-PERIODS` to derive the period of each date, the posting date and whether the run could start.

### 8.3 Rules

**DEP-BR-036 Fiscal year structure.** The system shall handle, for each legal entity, fiscal years of twelve periods with consecutive, non-overlapping start and end dates covering the whole fiscal year, and an optional period 13 used for year-end adjustments, which has no dates of its own and shares the end date of period 12.

**DEP-BR-037 Period of a date.** The system shall determine, for any date and legal entity, the fiscal year and period (1 to 12) that contain the date. Every rule in this document that refers to "the period that contains" a date uses this determination. A date for which no fiscal period exists shall be reported as an exception and the event that carries it shall be held until the period exists.

**DEP-BR-038 Period status.** The system shall know, for each period of each legal entity, whether it is open, in closing, or closed, and the dates of the period. A period in closing is still open for postings; a closed period accepts none.

**DEP-BR-039 No run into a closed period.** A run shall not be prepared, released or posted for a period that is closed. If the period is closed after the run was prepared but before it was posted, the run shall not be submitted for posting and shall be reported to the accountant (DEP-BR-055). The system shall not post the depreciation of a closed period into another period except as catch-up under DEP-BR-047.

**DEP-BR-040 Period 13.** Period 13 shall carry no depreciation. A run shall never be prepared for period 13, and no date is mapped to it.

**DEP-BR-041 Periods in sequence.** The run of a legal entity for a period shall not be prepared until the run of the same legal entity for the previous period (period 12 of the previous fiscal year for period 1) is posted, except for the first period handled by the target solution after migration (DEP-BR-102).


## 9 The periodic depreciation run

### 9.1 Overview

Depreciation is calculated and posted once per fiscal period for each legal entity by a run. An accountant prepares it, according to the closing calendar of General Accounting, reviews the report, resolves exceptions, recalculates if necessary and submits it; a supervisor releases it; it is then posted to the general ledger.

In the legacy system a run could only be repeated by restoring `FA-DEPHIST` from the backup taken before FADR100 started. The target solution recalculates without restore (DEP-BR-052).

**DEP-BR-042 One run per legal entity and period.** The system shall hold at most one run per legal entity and fiscal period that is not discarded. A run has a version number that starts at 1 and is increased at each recalculation (DEP-BR-052).

**DEP-BR-043 Scope of the run.** The run of a legal entity for a period shall include every profile of the legal entity that:

- is in state `ACTIVE` at the start of the calculation, and
- has its first period of depreciation (DEP-BR-026) in or before the period of the run, and
- has not reached its planned end period before the period of the run;

and shall in addition list, without depreciating them, the profiles in states `PENDING`, `HELD` and `SUSPENDED`, and the disposals and recalculations that take effect in the period. Profiles in states `FULLY_DEPRECIATED`, `NOT_DEPRECIATED` and `CLOSED` are not part of the run, except for the disposal lines of DEP-BR-094.

### 9.2 States of the run

**DEP-BR-044 Run states.** A run shall be in one of the following states.

| State | Meaning |
| --- | --- |
| `CALCULATING` | The calculation has been started and is in progress. |
| `CALCULATED` | The calculation is complete; the run report is available; the accountant may review, recalculate, discard or submit it. |
| `SUBMITTED` | Submitted for release; awaiting the supervisor. |
| `RELEASED` | Released by the supervisor; the posting requests are being prepared and sent. |
| `POSTED` | Every posting batch of the run has been accepted by the general ledger. |
| `REJECTED` | At least one posting batch has been rejected; the run is awaiting correction. |
| `DISCARDED` | Discarded by the accountant before release; it has no effect. |
| `FAILED` | The calculation stopped for a technical reason; it may be restarted (DEP-BR-120). |

Allowed transitions:

| From | To | By |
| --- | --- | --- |
| (none) | `CALCULATING` | Accountant prepares the run (DEP-BR-045) |
| `CALCULATING` | `CALCULATED` or `FAILED` | System |
| `FAILED` | `CALCULATING` | Accountant restarts |
| `CALCULATED` | `CALCULATING` | Accountant recalculates (DEP-BR-052) |
| `CALCULATED` | `SUBMITTED` | Accountant submits |
| `CALCULATED`, `FAILED` | `DISCARDED` | Accountant discards (DEP-BR-051) |
| `SUBMITTED` | `RELEASED` | Supervisor releases (DEP-BR-050) |
| `SUBMITTED` | `CALCULATED` | Supervisor returns the run, with a comment (DEP-BR-051) |
| `RELEASED` | `POSTED` or `REJECTED` | System, on the results of the general ledger |
| `REJECTED` | `SUBMITTED` | Accountant submits the corrected batches (DEP-BR-055) |

A run in state `POSTED` or `DISCARDED` accepts no further change.

### 9.3 Preparation and calculation

**DEP-BR-045 Preparation.** An accountant authorised for the legal entity shall prepare the run by naming the legal entity and the fiscal period. The system shall refuse the preparation if the period is closed (DEP-BR-039), if it is period 13 (DEP-BR-040), if the run of the previous period is not posted (DEP-BR-041), or if a run of the period exists that is not discarded.

**DEP-BR-046 Calculation per asset.** For each profile in the scope of the run the system shall calculate the period amount by sections 5 and 6, taking into account every recalculation that takes effect in the period, and shall record for the asset: the period amount, the accumulated depreciation and NBV that will result when the run is posted, the method applied (straight-line, declining balance, or straight-line after switch), the segment values R, m and M, the cost centre to be posted, and the accounts from the account mapping.

**DEP-BR-047 Catch-up of periods not yet depreciated.** If a profile in the scope of the run has periods before the period of the run in which depreciation was due but has not been calculated, because the capitalisation was received late, because the profile was pending or held, or because a run was rejected and the period then closed, the system shall calculate in the run the amounts of those periods as they would have been calculated in their own runs, and shall post them in the period of the run as catch-up lines, separately identified and with the original period in the line text. Periods in which the profile was suspended are not periods in which depreciation was due.

The legacy job FADR110 posted the catch-up as one amount without the periods. EX-07 shows a catch-up after a late capitalisation.

**EX-07 Late capitalisation and catch-up in the run.**

| Input | Value |
| --- | --- |
| Asset | FA-00070555, document scanners, legal entity LE01 |
| Category | OFFC Office equipment |
| Method | Straight-line |
| Acquisition cost | 3,600.00 |
| Residual value | 0.00 |
| Useful life | 5 years |
| In-service date | 2026-02-10 (period 2026-P02) |
| Capitalisation received | 2026-04-08, after the runs of 2026-P02 and 2026-P03 were posted |

Expected results, run of 2026-P04:

| Depreciation for period | Line type | Amount |
| --- | --- | ---: |
| 2026-P02 | catch-up | 32.73 |
| 2026-P03 | catch-up | 32.73 |
| 2026-P04 | current | 32.73 |
| Total in run 2026-P04 |  | 98.19 |

From 2026-P05 to 2026-P12 the period amount is 32.73; depreciation in fiscal year 2026 totals 360.03.

The depreciation of fiscal year 2026 in EX-07 is 360.03, three cents more than the first-year amount of 360.00, because 360.00 / 11 rounds to 32.73 (DEP-BR-025). The difference is absorbed in the planned end period 2031-P06.

**DEP-BR-048 Exceptions.** The calculation shall not stop on an error in one profile. A profile whose calculation cannot be completed (for example, missing account mapping for its category, a cost centre that the general ledger does not accept, a remaining depreciable amount below zero, an event whose period does not exist) shall be set to state `HELD` with the reason, shall be excluded from the posting batches and shall be listed as an exception in the run report. The accountant resolves the hold and recalculates the run, or releases it without the held profile, whose periods are then caught up in a later run (DEP-BR-047).

### 9.4 Run report

**DEP-BR-049 Run report.** For every calculated version of a run the system shall produce a run report containing at least:

- the header: legal entity, fiscal period, period dates, run version, state, preparer, time of calculation, and, once known, submitter, releaser and times;
- the number of profiles depreciated, and the total depreciation of the period, split into current and catch-up amounts;
- the totals by category and by cost centre, with the totals of the previous period's posted run and the difference;
- the profiles that reach their planned end period in the run and become fully depreciated;
- the profiles first depreciated in the run (new entries into service);
- the profiles with a recalculation taking effect in the period (change in estimate, cost adjustment, partial disposal) with R, m, M and the new period amount;
- the disposals of the period with their final depreciation and derecognised accumulated depreciation;
- the profiles listed but not depreciated: `PENDING`, `HELD` (with reason) and `SUSPENDED` (with the date the asset was taken out of use and the first suspended period);
- the exceptions;
- the posting batches with their lines, totals, batch identifiers and results.

The report of every version, including recalculated and discarded ones, is kept for the retention period of DEP-BR-119 and can be exported (DEP-BR-110).

### 9.5 Review, release and recalculation

**DEP-BR-050 Release by a supervisor.** Only a supervisor authorised for the legal entity shall release a run, and never the user who prepared, recalculated or submitted the version being released. The system shall refuse the release if the period has been closed since the preparation, if the run is outdated (DEP-BR-056), or if the run report lists exceptions that the supervisor has not acknowledged. The release is recorded with user and time.

**DEP-BR-051 Return and discard.** The supervisor may return a submitted run to the accountant with a comment; it becomes `CALCULATED` again. The accountant may discard a run in state `CALCULATED` or `FAILED`; a discarded run has no effect on any profile, and a new run may be prepared for the period.

**DEP-BR-052 Recalculation.** Until it is submitted, the accountant may recalculate a run. A recalculation shall create a new version of the run that replaces the amounts of the previous version entirely; the amounts of a previous version shall never be added to those of a new version. The previous versions and their reports are kept for inquiry.

**DEP-BR-053 Each asset and period depreciated once.** The system shall ensure that the depreciation of an asset for a fiscal period is included in at most one posted run, whether as a current amount or as catch-up, and that it is never posted twice, even if a run is recalculated, restarted, or its posting is repeated.

**DEP-BR-054 Posting of a released run.** On release, the system shall build the posting batches of the run (section 10), send them to the general ledger, and record for each batch the identifier, the time of sending and the result. When every batch of the run is accepted, the system shall set the run to `POSTED`, record the journal numbers, add the period amounts of the run to the accumulated depreciation of the profiles, set to `FULLY_DEPRECIATED` the profiles that reached their planned end period or a remaining depreciable amount of zero, set to `CLOSED` the profiles fully disposed of, and publish the events of section 18.

**DEP-BR-055 Rejected batch.** If the general ledger rejects a batch, the system shall set the run to `REJECTED` and show the reasons per line. Batches of the same run already accepted remain booked and are not sent again. The accountant corrects the cause (for example, the account mapping or a cost centre), and the system builds a corrected batch for the rejected lines only, with a new batch identifier; the identifier of a rejected batch shall never be reused. The corrected batch is submitted and released again under DEP-BR-050. If the period has been closed in the meantime, the depreciation of the rejected lines shall not be posted into that period; the affected profiles are caught up in the next run (DEP-BR-047), and the run is completed with the batches already accepted.

**DEP-BR-056 Events received during a run.** Events received for an asset after the calculation of a run version has started shall be recorded at once but shall not change the version being calculated or already calculated. If such an event takes effect in or before the period of the run, the system shall mark the run as outdated and shall require a recalculation before submission or release. Events that take effect after the period of the run do not make the run outdated.

**DEP-BR-057 Profiles locked by a released run.** From release until the run is posted or rejected, the system shall not apply to the profiles of the run any change that takes effect in or before the period of the run; such changes are recorded and applied after the run is posted, and if they concern the period of the run they are handled in the next run as catch-up or reversal (DEP-BR-095).

## 10 Postings to the general ledger

### 10.1 Category account mapping

The general ledger accounts to which depreciation is posted depend on the asset category and the legal entity. The legacy table `FA-ACCMAP` was maintained by the general ledger team; from version 1.1 the mapping belongs to Depreciation.

**DEP-BR-058 Category account mapping.** The system shall hold, for each legal entity and each depreciated asset category, the general ledger accounts:

- the depreciation expense account, debited with the depreciation of the period;
- the accumulated depreciation account, credited with the depreciation of the period and debited with the accumulated depreciation derecognised on disposal;
- the disposal clearing account, credited with the accumulated depreciation derecognised on disposal.

The mapping has versions with a valid-from period, proposed by an accountant and approved by a supervisor other than the proposer, like category parameters (DEP-BR-033).

**DEP-BR-059 Validation of the mapping.** The system shall accept a version of the mapping only if each account has been confirmed by the general ledger as a valid, postable account of the legal entity on the date of the proposal. Before each run, the system shall check that the mapping of every category in the run is still valid; a category whose mapping is no longer valid makes its profiles `HELD` (DEP-BR-048).

The accounts of `LE01` used in the examples are:

| Category | Depreciation expense | Accumulated depreciation | Disposal clearing |
| --- | --- | --- | --- |
| `MACH` | 681200 | 122200 | 129900 |
| `VEHI` | 682300 | 124300 | 129900 |
| `ITHW` | 683100 | 128100 | 129900 |
| `FURN` | 684000 | 126000 | 129900 |
| `OFFC` | 684500 | 126500 | 129900 |

### 10.2 Lines and batches

**DEP-BR-060 Lines of a run.** For the depreciation of each asset in a run, the system shall produce a debit of the depreciation expense account and a credit of the accumulated depreciation account of the asset's category, with the asset's cost centre (DEP-BR-081), for the period amount. Catch-up amounts produce the same lines, identified as catch-up. Disposals produce the lines of DEP-BR-094.

**DEP-BR-061 Summarisation.** The lines sent to the general ledger shall be summarised: one line per account, cost centre, debit or credit, and line type (current, catch-up or reversal per original period, disposal), with the sum of the amounts of the assets concerned. The detail by asset is kept by Depreciation and is the subledger of the summarised journal. Lines with a summarised amount of zero are not sent.

**DEP-BR-062 Batches and their size.** The lines of a run shall be sent in posting batches of at most 5,000 lines each. If the summarised lines of a run exceed 5,000, the system shall split them into several batches, keeping all lines of one category in the same batch where possible, and shall make each batch balanced in itself (DEP-BR-065). Each batch is accepted or rejected as a whole by the general ledger; there is no guarantee that the batches of one run are all accepted or all rejected (DEP-BR-055).

**DEP-BR-063 Posting date and period.** Each batch shall carry the legal entity, the fiscal period of the run and, as posting date, the last day of that period. Catch-up lines are posted in the period of the run, not in their original period.

**DEP-BR-064 Identification and texts.** Each batch shall carry a batch identifier generated by Depreciation, unique across all batches ever sent and recorded with the run before sending, so that a repeated sending of the same batch is recognised by the general ledger and booked only once. Each batch shall carry the source system `fixed-assets`. Each line shall carry a line text of the form `DEPR <period> <category>` for current lines (for example `DEPR 2026-P05 MACH`), `DEPR CATCH-UP <original period> <category>` for catch-up lines, `DEPR REVERSAL <original period> <category>` for reversal lines, and `DISP <period> <asset identifier>` for disposal lines, and the run identifier and version as external reference.

**DEP-BR-065 Balanced batches.** Each batch shall have equal totals of debits and credits. The system shall not send a batch that is not balanced; this is an error of the system, reported as an exception of the run.

**DEP-BR-066 Currency.** All lines shall be in the functional currency of the legal entity. A profile whose currency differs from the functional currency of its legal entity shall be held (DEP-BR-048).

### 10.3 Example

EX-08 shows the posting batch of a small run. The four assets belong to three categories and three cost centres; the lines are summarised by account and cost centre.

**EX-08 Posting batch of a periodic run.**

Inputs: run of legal entity LE01 for period 2026-P05 holding four active assets (the assets of EX-01, EX-02 and EX-03, and FA-00110808 of EX-11 before its cost adjustment).

| Asset | Category | Cost centre | Depreciation 2026-P05 |
| --- | --- | --- | ---: |
| FA-00010231 | ITHW | 4100 | 200.00 |
| FA-00020417 | MACH | 2200 | 113.10 |
| FA-00050302 | VEHI | 2200 | 633.33 |
| FA-00110808 | MACH | 2300 | 904.76 |

Expected posting batch lines (posting date 2026-05-31, fiscal period 2026-P05):

| Line | Account | Cost centre | Debit/Credit | Amount |
| ---: | --- | --- | --- | ---: |
| 1 | 681200 | 2200 | Debit | 113.10 |
| 2 | 681200 | 2300 | Debit | 904.76 |
| 3 | 682300 | 2200 | Debit | 633.33 |
| 4 | 683100 | 4100 | Debit | 200.00 |
| 5 | 122200 | 2200 | Credit | 113.10 |
| 6 | 122200 | 2300 | Credit | 904.76 |
| 7 | 124300 | 2200 | Credit | 633.33 |
| 8 | 128100 | 4100 | Credit | 200.00 |
|  |  |  | Total debit / credit | 1,851.19 / 1,851.19 |

The legacy file `GLIF01` held one line per asset; summarisation now takes place in Depreciation (DEP-BR-061).


## 11 Changes in estimate

### 11.1 Principle

Useful life, residual value and method are estimates, reviewed by fixed asset accounting at least at year-end and whenever there is an indication of change. A revision is not a correction of an error: it changes current and future depreciation only.

**DEP-BR-067 Items that may be changed.** A change in estimate may change, for one profile or for a selection of profiles, one or more of: the useful life (in whole years), the residual value (as an amount, which is then set individually under DEP-BR-011), the method, and the declining-balance rate. It shall not change the acquisition cost, which is changed only by the Asset Register (section 12), nor the in-service date.

**DEP-BR-068 Prospective application.** A change in estimate shall apply from its effective period onwards. The system shall not change or reverse the depreciation of any period before the effective period and shall not post any adjustment for the difference between the depreciation already posted and the depreciation that the revised estimate would have given.

**DEP-BR-069 Effective period.** The effective period of a change in estimate shall be an open period for which the run of the legal entity has not yet been posted, and shall not be in the first fiscal year of the asset. If the change is approved after the run of its effective period has been posted, the system shall refuse the approval and the accountant shall propose the change again with a later effective period.

The restriction keeps the first-year convention intact.

**DEP-BR-070 Recalculation from the effective period.** When a change in estimate takes effect, the system shall start a new segment at the effective period (DEP-BR-016). If the useful life is changed, the system shall first set the revised planned end period to period 6 of the fiscal year that follows the first fiscal year by as many years as the revised useful life. The segment values R, m and M are then determined with the revised depreciable base and the revised planned end period, and the year amount and period amounts follow sections 5.3 to 5.5.

**DEP-BR-071 Validation of a change in estimate.** The system shall refuse a change in estimate that would make the revised depreciable base lower than the accumulated depreciation at the start of the effective period, that would set a revised planned end period earlier than the effective period, that sets a residual value greater than the cost, or that sets values outside the limits of DEP-BR-032. A revised planned end period equal to the effective period is allowed: the whole remaining depreciable amount is then depreciated in that period.

**DEP-BR-072 Approval of a change in estimate.** A change in estimate shall be proposed by an accountant with a reason, and shall take effect only when approved by a supervisor other than the proposer (DEP-BR-003). The proposal shows the values before and after the change and the effect on depreciation (DEP-BR-109). A rejected proposal has no effect and is kept with the rejection reason.

**DEP-BR-073 Change of method.** If a change in estimate changes the method, or changes the declining-balance rate of a profile with method `DB`, the system shall clear the indicator that the profile has switched to straight-line, so that the comparison of DEP-BR-020 applies again from the effective period. A change from `DB` to `SL` sets the declining-balance rate to empty.

**DEP-BR-074 Change in estimate by selection.** An accountant may propose one change in estimate for a selection of profiles of one legal entity (for example, every profile of category `VEHI` with in-service date before 2024-01-01), naming the values to be changed and the effective period. The system shall validate the change for each profile of the selection, list the profiles for which it is refused and why, and apply it, on approval, to the others. The selection and the list of profiles concerned are recorded with the change.

In the legacy system, overwriting `FA-DEPPRF-LIFE` with screen `FA21` restated the depreciation from entry into service and posted the cumulative difference in the current period. This is not retained (DEP-BR-068).

### 11.2 Examples

EX-09 shows an extension of the useful life at the start of a fiscal year. EX-10 shows a revision of the residual value taking effect in the middle of a fiscal year.

**EX-09 Change in estimate: useful life extended.**

| Input | Value |
| --- | --- |
| Asset | FA-00010231 of EX-01 |
| Change | useful life 5 years -> 7 years |
| Effective period | 2027-P01 |
| Accumulated depreciation at the end of 2026-P12 | 3,600.00 |
| Remaining depreciable amount | 8,400.00 |
| Revised planned end period | 2032-P06 |
| Remaining periods from 2027-P01 | 66 |

Expected results (depreciation of 2025 and 2026 is not restated):

| Fiscal year | Depreciation in year without the change | Period amount | Depreciation in year | Accumulated at year end | NBV at year end |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2025 | 1,200.00 | 120.00 | 1,200.00 | 1,200.00 | 10,800.00 |
| 2026 | 2,400.00 | 200.00 | 2,400.00 | 3,600.00 | 8,400.00 |
| 2027 | 2,400.00 | 127.27 | 1,527.24 | 5,127.24 | 6,872.76 |
| 2028 | 2,400.00 | 127.27 | 1,527.24 | 6,654.48 | 5,345.52 |
| 2029 | 2,400.00 | 127.27 | 1,527.24 | 8,181.72 | 3,818.28 |
| 2030 | 1,200.00 | 127.28 | 1,527.36 | 9,709.08 | 2,290.92 |
| 2031 | - | 127.27 | 1,527.24 | 11,236.32 | 763.68 |
| 2032 | - | 127.28 | 763.68 | 12,000.00 | 0.00 |

The remaining 8,400.00 is spread over the 66 periods up to the revised planned end period 2032-P06: 8,400.00 × 12 / 66 = 1,527.27 for 2027, or 127.27 per period. Each later year is recalculated from R and M, hence 127.28 in 2030.

**EX-10 Change in estimate: residual value revised in the middle of a fiscal year.**

| Input | Value |
| --- | --- |
| Asset | FA-00020417 of EX-02 |
| Change | residual value 500.00 -> 1,500.00 (set individually) |
| Effective period | 2028-P07 |
| Accumulated depreciation at the end of 2028-P06 | 4,071.49 |
| Revised depreciable base | 8,500.00 |
| Remaining depreciable amount | 4,428.51 |
| Remaining periods from 2028-P07 to 2032-P06 | 48 |
| Segment 2028-P07 to 2028-P12 | 553.56 = 4,428.51 x 6 / 48, period amount 92.26 |

Expected results:

| Fiscal year | Periods | No. | Period amount | Depreciation in year | Accumulated at year end | NBV at year end |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2028 | P01-P12 | 12 | 113.09 / 92.26 | 1,232.10 | 4,625.05 | 5,374.95 |
| 2029 | P01-P12 | 12 | 92.26 | 1,107.12 | 5,732.17 | 4,267.83 |
| 2030 | P01-P12 | 12 | 92.26 | 1,107.12 | 6,839.29 | 3,160.71 |
| 2031 | P01-P12 | 12 | 92.26 | 1,107.12 | 7,946.41 | 2,053.59 |
| 2032 | P01-P06 | 6 | 92.27 / 92.24 | 553.59 | 8,500.00 | 1,500.00 |

The segment from 2028-P07 to 2028-P12 is a new segment under DEP-BR-070 with m = 6. Periods 2028-P01 to 2028-P06 keep the period amount of 113.09 calculated at the start of the fiscal year.

## 12 Cost adjustments

### 12.1 Principle

The cost of an asset may change after capitalisation: a late invoice, a credit note, an upgrade, a correction. The Asset Register records the adjustment (positive or negative) with effective date and reason. A cost adjustment affects depreciation prospectively.

**DEP-BR-075 Source of cost adjustments.** The system shall take cost adjustments only from the notices of the Asset Register. A cost adjustment shall not be entered in Depreciation.

**DEP-BR-076 Effective period of a cost adjustment.** A cost adjustment shall take effect from the period that contains its effective date if the run of that period has not yet been posted; otherwise from the first period of the legal entity for which the run has not yet been posted. Depreciation of periods already posted is not restated.

**DEP-BR-077 Recalculation after a cost adjustment.** When a cost adjustment takes effect, the system shall add the adjustment amount to the acquisition cost of the profile; if the residual value of the profile was not set individually, it shall recalculate the residual value as the adjusted cost multiplied by the residual value percentage of the category parameters with which the profile was created, rounded half-up to two decimals; and it shall start a new segment at the effective period (DEP-BR-016). The planned end period does not change.

**DEP-BR-078 Cost adjustment in the first fiscal year.** If a cost adjustment takes effect within the first fiscal year of the asset, the year amount of the new segment shall be determined by DEP-BR-030: the first-year amount recalculated on the adjusted depreciable base, less the depreciation already calculated for the asset in the first fiscal year.

**DEP-BR-079 Reduction below accumulated depreciation.** If a negative cost adjustment would make the adjusted depreciable base lower than the accumulated depreciation, the system shall not reverse any depreciation; it shall set the profile to `HELD` with the reason, list it in the run report, and leave the resolution to the accountant, who either obtains a correction from the Asset Register or records a change in estimate of the residual value.

**DEP-BR-080 Cost adjustment after the planned end period.** If a cost adjustment takes effect after the planned end period of the profile, or on a profile in state `FULLY_DEPRECIATED`, the system shall set the profile to `ACTIVE` and depreciate the whole resulting remaining depreciable amount in the period in which the adjustment takes effect; the profile becomes `FULLY_DEPRECIATED` again at the posting of that period. A negative adjustment on such a profile is handled by DEP-BR-079.

### 12.2 Example

**EX-11 Cost adjustment.**

| Input | Value |
| --- | --- |
| Asset | FA-00110808, filling line, legal entity LE01 |
| Category | MACH Machinery and equipment |
| Method | Straight-line |
| Acquisition cost | 80,000.00 |
| Residual value | 4,000.00 (5 % of cost) |
| Useful life | 7 years |
| In-service date | 2024-05-06 (period 2024-P05) |
| Cost adjustment | +12,000.00, effective date 2026-07-01, reason: upgrade |
| Accumulated depreciation at the end of 2026-P06 | 21,714.24 |
| Adjusted cost / residual value / depreciable base | 92,000.00 / 4,600.00 / 87,400.00 |
| Remaining depreciable amount at 2026-P07 | 65,685.76 |
| Remaining periods from 2026-P07 to 2031-P06 | 60 |

Expected results (the 2026 row shows two period amounts: P01-P06 before and P07-P12 after the adjustment):

| Fiscal year | Periods | No. | Period amount | Depreciation in year | Accumulated at year end | NBV at year end |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2024 | P05-P12 | 8 | 678.57 | 5,428.56 | 5,428.56 | 74,571.44 |
| 2025 | P01-P12 | 12 | 904.76 | 10,857.12 | 16,285.68 | 63,714.32 |
| 2026 | P01-P12 | 12 | 904.76 / 1,094.76 | 11,997.12 | 28,282.80 | 63,717.20 |
| 2027 | P01-P12 | 12 | 1,094.76 | 13,137.12 | 41,419.92 | 50,580.08 |
| 2028 | P01-P12 | 12 | 1,094.76 | 13,137.12 | 54,557.04 | 37,442.96 |
| 2029 | P01-P12 | 12 | 1,094.77 | 13,137.24 | 67,694.28 | 24,305.72 |
| 2030 | P01-P12 | 12 | 1,094.76 | 13,137.12 | 80,831.40 | 11,168.60 |
| 2031 | P01-P06 | 6 | 1,094.77 / 1,094.75 | 6,568.60 | 87,400.00 | 4,600.00 |

The new segment from 2026-P07 has R = 65,685.76, m = 6 and M = 60: 6,568.58, or 1,094.76 per period. The residual value rises to 4,600.00 because it derives from the category percentage.

## 13 Transfers

The Asset Register records transfers between cost centres and locations of a legal entity. Transfers change where the expense is posted, not the amounts.

**DEP-BR-081 Cost centre of the depreciation.** The depreciation of a period shall be posted with the cost centre of the asset valid on the last day of the period. A transfer with an effective date within a period therefore moves the whole depreciation of that period to the new cost centre.

**DEP-BR-082 No reclassification of past depreciation.** A transfer shall not reclassify depreciation already posted to the previous cost centre and shall not move accumulated depreciation between cost centres. If the transfer is notified after the run of the period that contains its effective date has been posted, the depreciation of the posted periods stays with the previous cost centre and the new cost centre applies from the next run.

**DEP-BR-083 Transfers between legal entities.** A transfer of an asset between legal entities is recorded by the Asset Register as a full disposal in one legal entity and a capitalisation in the other. Depreciation shall treat it as such: the profile in the transferring legal entity is closed by DEP-BR-091, and a new profile is created in the receiving legal entity by DEP-BR-006 with the parameters of that legal entity.

The legacy intercompany transfer with carried-over accumulated depreciation (`FA-DEPPRF-XFER-IND`), unused since 2019, is not retained.

## 14 Suspension and resumption

### 14.1 Principle

An asset temporarily not used (a machine in long repair, a building closed for refurbishment) is taken out of use in the Asset Register. The policy of the organisation is that depreciation follows use.

In the legacy system suspension was a flag on `FA-DEPPRF`, set and cleared by hand with screen `FA24` and often set late; FADR100 skipped flagged profiles. In the target solution, suspension follows the notices of the Asset Register.

**DEP-BR-084 Suspension.** When the Asset Register notifies that an asset has been taken out of use, the system shall depreciate in full the period that contains the out-of-use date, and shall set the profile to `SUSPENDED` from the following period. The profile records the out-of-use date, the reason received from the Asset Register and the first suspended period.

**DEP-BR-085 Nothing calculated while suspended.** No depreciation shall be calculated for a suspended profile, in any run, from its first suspended period until depreciation resumes. Its accumulated depreciation and NBV remain unchanged during the suspension. Suspended periods are not caught up (DEP-BR-047).

**DEP-BR-086 Suspended assets in runs, reports and projections.** The run shall list every suspended profile of the legal entity without depreciating it, with the out-of-use date, the reason and the first suspended period (DEP-BR-049). The run report shall show the number of suspended profiles and their total NBV by category. A projection shall show a suspended profile with no projected depreciation and with the indication that it is suspended; the projection shall not assume a date of return to use (DEP-BR-108).

**DEP-BR-087 Resumption.** When the Asset Register notifies that a suspended asset has been returned to use, the system shall set the profile to `ACTIVE`, and depreciation shall resume in the period following the period that contains the return-to-use date. The profile records the return-to-use date and the period of resumption. If the out-of-use date and the return-to-use date fall in the same period, no period is suspended.

**DEP-BR-088 Late notices of suspension.** If the notice that an asset has been taken out of use is received after runs have been posted for periods after the period that contains the out-of-use date, the system shall reverse, in the next run, the depreciation posted for those periods, with lines identified as reversal and the original period in the line text. The reversal lines debit the accumulated depreciation account and credit the depreciation expense account.

The run report of the period in which a profile is suspended or resumes lists it among the profiles with a change of state. The supervisor reviews these lists as part of the release (DEP-BR-050).

## 15 Disposal

### 15.1 Principle

An asset is disposed of when sold, scrapped, lost or given away, in whole (full disposal) or in part (partial disposal, for example 40 of 100 chairs). Depreciation calculates the final depreciation and derecognises the accumulated depreciation of the disposed part; General Accounting records proceeds and result through the disposal clearing account (DEP-BR-058).

**DEP-BR-089 Source of disposals.** The system shall take disposals only from the notices of the Asset Register, with the disposal date, the disposal type (full or partial), the disposed quantity and the disposed cost.

**DEP-BR-090 Depreciation in the period of disposal.** The period that contains the disposal date shall be depreciated in full on the asset as it was before the disposal. No depreciation shall be calculated for the disposed part from the following period.

**DEP-BR-091 Full disposal.** On a full disposal, after the depreciation of the period that contains the disposal date, the system shall derecognise the whole accumulated depreciation of the asset by the lines of DEP-BR-094, in the run of that period, and shall set the profile to `CLOSED` when that run is posted.

**DEP-BR-092 Partial disposal.** On a partial disposal, after the depreciation of the period that contains the disposal date, the system shall determine the share of the disposed part as the disposed cost divided by the acquisition cost before the disposal, and shall:

- derecognise as accumulated depreciation of the disposed part the accumulated depreciation, including the period of disposal, multiplied by the share, rounded half-up to two decimals;
- reduce the residual value by the residual value multiplied by the share, rounded half-up to two decimals;
- reduce the acquisition cost by the disposed cost and the quantity by the disposed quantity.

The retained part keeps the remaining cost, residual value and accumulated depreciation, and the profile stays in its state. The planned end period does not change.

**DEP-BR-093 Recalculation of the retained part.** After a partial disposal, the system shall start a new segment for the retained part at the period following the period of disposal (DEP-BR-016).

**DEP-BR-094 Disposal postings.** For each disposal the run of the period that contains the disposal date shall include:

- the depreciation of the period of disposal as current lines (DEP-BR-060);
- a debit of the accumulated depreciation account and a credit of the disposal clearing account of the asset's category, with the asset's cost centre, for the derecognised accumulated depreciation.

**DEP-BR-095 Late disposal notices.** If a disposal notice is received after the run of the period that contains the disposal date has been posted, the system shall include the derecognition in the next run, posted in the period of that run, and shall reverse in the same run the depreciation of the disposed part posted for periods after the period of disposal, with reversal lines as in DEP-BR-088. For a partial disposal the reversal is the share of DEP-BR-092 of the depreciation of those periods, rounded half-up to two decimals.

**DEP-BR-096 Disposal of profiles not depreciated in the period.** For a profile that is `SUSPENDED`, `HELD`, `FULLY_DEPRECIATED` or `NOT_DEPRECIATED` in the period of disposal, no depreciation is calculated for that period; the system shall derecognise the accumulated depreciation as in DEP-BR-091 or DEP-BR-092. A profile that is `PENDING` when the disposal is notified shall be resolved by the accountant before the disposal can be processed.

### 15.2 Examples

**EX-12 Full disposal.**

| Input | Value |
| --- | --- |
| Asset | FA-00120044, truck, legal entity LE01, cost centre 2200 |
| Category | VEHI Vehicles |
| Method | Declining balance, 40 % |
| Acquisition cost | 38,000.00 |
| Residual value | 1,900.00 (5 % of cost) |
| Useful life | 5 years |
| In-service date | 2023-06-10 (period 2023-P06) |
| Disposal | FULL, disposal date 2026-03-20 (period 2026-P03) |

Expected depreciation up to disposal:

| Fiscal year | Periods | No. | Period amount | Depreciation in year | Accumulated at year end | NBV at year end |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2023 | P06-P12 | 7 | 1,031.43 | 7,220.01 | 7,220.01 | 30,779.99 |
| 2024 | P01-P12 | 12 | 962.67 | 11,552.04 | 18,772.05 | 19,227.95 |
| 2025 | P01-P12 | 12 | 577.60 | 6,931.20 | 25,703.25 | 12,296.75 |
| 2026 | P01-P03 | 3 | 346.56 | 1,039.68 | 26,742.93 | 11,257.07 |

Expected lines in the run of 2026-P03 for this asset:

| Line | Account | Cost centre | Debit/Credit | Amount | Line type |
| ---: | --- | --- | --- | ---: | --- |
| 1 | 682300 | 2200 | Debit | 346.56 | current (final depreciation) |
| 2 | 124300 | 2200 | Credit | 346.56 | current (final depreciation) |
| 3 | 124300 | 2200 | Debit | 26,742.93 | disposal (derecognition) |
| 4 | 129900 | 2200 | Credit | 26,742.93 | disposal (derecognition) |

When the run is posted the profile is closed; the net book value of the asset at disposal is 11,257.07 (cost 38,000.00 less accumulated depreciation 26,742.93).

**EX-13 Partial disposal.**

| Input | Value |
| --- | --- |
| Asset | FA-00130120, office chairs, quantity 100, legal entity LE01 |
| Category | FURN Furniture and fittings |
| Method | Straight-line |
| Acquisition cost | 30,000.00 |
| Residual value | 0.00 |
| Useful life | 8 years |
| In-service date | 2024-02-01 (period 2024-P02) |
| Disposal | PARTIAL, 40 units, disposed cost 12,000.00, disposal date 2026-09-15 (period 2026-P09) |

Expected split at the end of 2026-P09 (after the depreciation of 2026-P09):

|  | Cost | Residual value | Accumulated depreciation | NBV |
| --- | ---: | ---: | ---: | ---: |
| Before disposal (end of 2026-P09) | 30,000.00 | 0.00 | 8,437.45 | 21,562.55 |
| Disposed part (40 units, 40 %) | 12,000.00 | 0.00 | 3,374.98 | 8,625.02 |
| Retained part (60 units) | 18,000.00 | 0.00 | 5,062.47 | 12,937.53 |

Recalculation of the retained part from 2026-P10: remaining depreciable amount 12,937.53, remaining periods to 2032-P06: 69, segment 2026-P10 to 2026-P12 562.50, period amount 187.50.

Expected results from fiscal year 2026 (the 2026 row shows the period amount before and after the disposal):

| Fiscal year | Periods | No. | Period amount | Depreciation in year | Accumulated at year end | NBV at year end |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2026 | P01-P12 | 12 | 312.50 / 187.50 | 3,375.00 | 5,624.97 | 12,375.03 |
| 2027 | P01-P12 | 12 | 187.50 | 2,250.00 | 7,874.97 | 10,125.03 |
| 2028 | P01-P12 | 12 | 187.50 | 2,250.00 | 10,124.97 | 7,875.03 |
| 2029 | P01-P12 | 12 | 187.50 | 2,250.00 | 12,374.97 | 5,625.03 |
| 2030 | P01-P12 | 12 | 187.50 | 2,250.00 | 14,624.97 | 3,375.03 |
| 2031 | P01-P12 | 12 | 187.50 | 2,250.00 | 16,874.97 | 1,125.03 |
| 2032 | P01-P06 | 6 | 187.51 / 187.48 | 1,125.03 | 18,000.00 | 0.00 |

In EX-13 the share of the disposed part is 12,000.00 / 30,000.00 = 40 %. The accumulated depreciation of 8,437.45 at the end of 2026-P09 includes the depreciation of the period of disposal. The retained part is depreciated from 2026-P10 by a new segment of three periods.


## 16 Special cases

This section collects the cases that do not follow the general rules of sections 5 to 15, or that need a rule of their own because they occur at the boundary of those rules.

### 16.1 Low-value assets

Items of modest cost used for more than one year (a chair, a monitor) are capitalised for control and inventory, but depreciating them over years costs more to administer than it is worth. The accounting policies allow them to be expensed at once in the categories that fixed asset accounting designates.

**DEP-BR-097 Low-value assets.** An asset whose acquisition cost at entry into service is at most 500.00 in the functional currency of its legal entity, and whose category is eligible for low-value treatment in the category parameters valid at its in-service date, shall be depreciated in full in the period of entry into service. The period amount of that period shall be the whole acquisition cost; the residual value shall be zero; the planned end period shall be the period of entry into service. The half-year convention (DEP-BR-027), the planned end period of DEP-BR-028 and the allocation of DEP-BR-030 shall not apply to such an asset.

**DEP-BR-098 Low-value treatment decided at creation.** The system shall decide whether an asset is treated as a low-value asset when the profile is created, and shall record the decision on the profile. The decision shall not be revisited when the category parameters change later. A later cost adjustment on a low-value asset is depreciated in full in the period in which it takes effect (DEP-BR-080); a negative adjustment is handled by DEP-BR-079. The accountant may, before the first depreciation of the asset (DEP-BR-009), remove the low-value treatment from a profile, which is then depreciated by the general rules.

**DEP-BR-099 Postings of low-value assets.** The depreciation of a low-value asset shall be posted with the same lines and accounts as any other depreciation of its category (DEP-BR-060). The run report shall show the number and the total of low-value assets depreciated in the run, by category.

The threshold of 500.00 applies to every legal entity and eligible category. It is a system parameter changed only with four-eyes approval and a valid-from date.

In the legacy system such items were expensed in purchasing and never reached the register.

EX-14 shows four assets entering into service in the same period.

**EX-14 Low-value asset.**

Inputs: four assets of legal entity LE01, in service on 2026-05-12 (period 2026-P05), straight-line, residual value percentage 0 %; OFFC Office equipment (5 years, eligible) and TOOL Tools and workshop equipment (4 years, not eligible).

Expected results:

| Asset | Category | Acquisition cost | Low-value treatment | Depreciation 2026-P05 | Depreciation in 2026 | NBV at end of 2026 | Last period of depreciation | Profile state after 2026-P05 run |
| --- | --- | ---: | --- | ---: | ---: | ---: | --- | --- |
| FA-00140001 | OFFC (eligible) | 480.00 | Yes | 480.00 | 480.00 | 0.00 | 2026-P05 | FULLY_DEPRECIATED |
| FA-00140002 | OFFC (eligible) | 500.00 | Yes | 500.00 | 500.00 | 0.00 | 2026-P05 | FULLY_DEPRECIATED |
| FA-00140003 | OFFC (eligible) | 520.00 | No | 6.50 | 52.00 | 468.00 | 2031-P06 | ACTIVE |
| FA-00140004 | TOOL (not eligible) | 480.00 | No | 7.50 | 60.00 | 420.00 | 2030-P06 | ACTIVE |

FA-00140001 and FA-00140002 are depreciated in full in 2026-P05 and are not part of later runs. FA-00140003 exceeds the threshold and FA-00140004 belongs to a category that is not eligible; both follow the general rules.

### 16.2 Fully depreciated assets still in use

**DEP-BR-100 Fully depreciated assets.** A profile whose accumulated depreciation equals its depreciable base shall remain in state `FULLY_DEPRECIATED`, with its NBV equal to the residual value, for as long as the asset is in the register. No further depreciation is calculated for it unless a cost adjustment or a change in estimate leaves a remaining depreciable amount (DEP-BR-080). Fully depreciated assets are shown in inquiries and counted, by category, in the run report.

### 16.3 Assets with a zero depreciable base

**DEP-BR-101 Zero depreciable base.** An asset whose depreciable base is zero (cost equal to residual value, or cost zero, which happens for assets received free of charge and capitalised at nil value) shall be created in state `FULLY_DEPRECIATED` and shall never be depreciated. The creation is listed in the next run report.

### 16.4 Migrated assets

The assets active in the legacy system at cut-over are migrated with their history. The migration is a one-off activity of the modernisation programme, specified in detail in the migration plan; the rules below state what the target solution shall accept.

**DEP-BR-102 Migrated profiles.** The system shall accept profiles created by migration with: the parameters of the legacy profile (method, useful life converted to years, rate, residual value, which is recorded as set individually), the accumulated depreciation at the end of the last period posted by the legacy system, the planned end period derived from the legacy profile, the switch indicator, the state, and the period-by-period depreciation history from `FA-DEPHIST` for the retention period of DEP-BR-119. A migrated profile is depreciated from the first period after cut-over by the rules of this document, starting a new segment in that period (DEP-BR-016). The first run of each legal entity after cut-over is not subject to DEP-BR-041.

The rounding and switch rules of this document (5.6, DEP-BR-020) may make the future depreciation of a migrated profile differ by a few cents from the legacy calculation; the migration plan reconciles the projections before cut-over.

### 16.5 Entry into service in a future period

**DEP-BR-103 In-service date after the current period.** If the capitalisation notice carries an in-service date in a period after the period of the next run, the system shall create the profile in state `ACTIVE`; the profile is not part of any run before the period that contains its in-service date (DEP-BR-043).

### 16.6 Several events in one period

**DEP-BR-104 Order of events within a period.** When several events take effect for one asset in the same period, the system shall apply them in this order: first, at the start of the period, the cost adjustments in order of effective date and the changes in estimate; then the calculation of the depreciation of the period; then, at the end of the period, the transfer (DEP-BR-081), the taking out of use (DEP-BR-084) and the disposal (DEP-BR-090). A full disposal in the same period as a taking out of use closes the profile; no period is suspended.

## 17 Inquiries and projections

### 17.1 Inquiries

**DEP-BR-105 Asset depreciation inquiry.** The system shall provide, for any profile of an authorised legal entity, the information of the profile detail and schedule view (3.2): the current parameters and amounts, the state and its history, the period-by-period depreciation with the run and batch that posted each amount, the changes in estimate, cost adjustments, transfers, suspensions, resumptions and disposals applied, and the projected amounts up to the planned end period. The inquiry shall be available as at the end of any past period, showing the values as they were after the run of that period.

**DEP-BR-106 Run and posting inquiry.** The system shall provide, for any legal entity and period, the run and all its versions, the run reports, the posting batches with their lines and results, and for each summarised line the assets whose amounts it contains.

**DEP-BR-107 Balances by category and cost centre.** The system shall provide, for a legal entity and a period, the cost, accumulated depreciation and NBV by category and cost centre at the end of the period, and the movements of the period (depreciation, catch-up, reversals, derecognition on disposal, cost adjustments), so that fixed asset accounting can reconcile them with the general ledger (DEP-BR-121).

### 17.2 Projections

A projection estimates future depreciation with the data known today, for budgets and forecasts. It never posts anything and never changes a profile.

**DEP-BR-108 Projection request and basis.** A user may request a projection for a legal entity, optionally restricted to categories, cost centres or assets, for a horizon of one to ten fiscal years from the period after the last posted run, by period or by fiscal year. The projection shall be calculated by sections 5, 6 and 16 from the profiles as they are after the last posted run, including the changes in estimate already approved with a future effective period. It shall assume no future acquisitions, cost adjustments, transfers, disposals or changes of state. A suspended profile shall be shown with no projected depreciation and with the indication that it is suspended, without any assumption about its return to use. Profiles in states `PENDING` and `HELD` shall be listed separately and not projected.

**DEP-BR-109 Simulation of a change in estimate.** Before proposing or approving a change in estimate, the user may simulate it: the system shall show for the profiles concerned the projected depreciation by fiscal year with and without the change, and the difference. A simulation is not stored, except as an attachment to the proposal it was made for.

**DEP-BR-110 Export.** The results of every inquiry, run report and projection shall be exportable as a data file with one row per asset (or per asset and period) and as a document for printing. An export contains only data of the legal entities the user is authorised for (DEP-BR-002).

Projections of a whole legal entity are calculated in the background; the user is informed when the result is ready, and the result is kept with its data basis for 90 days.

EX-15 shows a projection by fiscal year for three assets after the run of 2026-P12.

**EX-15 Projection by fiscal year.**

Inputs: projection requested after the run of 2026-P12 for the assets of EX-01, EX-02 and EX-03, no pending changes, horizon four fiscal years.

Expected results:

| Asset | Category | FY2027 | FY2028 | FY2029 | FY2030 | NBV at end of FY2030 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| FA-00010231 | ITHW | 2,400.00 | 2,400.00 | 2,400.00 | 1,200.00 | 0.00 |
| FA-00020417 | MACH | 1,357.20 | 1,357.08 | 1,357.08 | 1,357.20 | 2,535.69 |
| FA-00050302 | VEHI | 4,560.00 | 2,736.00 | 2,736.00 | 1,368.02 | 1,250.00 |
| Total |  | 8,317.20 | 6,493.08 | 6,493.08 | 3,925.22 | 3,785.69 |

The projected amounts are the sums of the period amounts that the runs of each fiscal year will post if no event occurs.


## 18 Aggregates, commands and events

This section describes the domain model of the Depreciation bounded context: the aggregates it owns, the commands that change them, and the domain events it publishes. It names concepts and fields, not technical formats.

### 18.1 Aggregates

#### 18.1.1 Depreciation profile

One per asset (DEP-BR-005). Identity: the asset identifier.

| Attribute | Content |
| --- | --- |
| Asset identifier | `FA-` followed by eight digits, as in the Asset Register |
| Legal entity | Legal entity of the asset |
| Category code | Asset category |
| Currency | Functional currency of the legal entity |
| Cost centre | Current cost centre, with its history of effective dates (DEP-BR-081) |
| Quantity | Current quantity |
| Acquisition cost | Current cost, including cost adjustments and after partial disposals |
| In-service date and period | From the capitalisation (DEP-BR-026) |
| Method | `SL`, `DB` or `NONE` |
| Declining-balance rate | Percentage, for `DB` only |
| Switched to straight-line | Indicator for `DB` (DEP-BR-020) |
| Useful life | Whole years |
| Residual value | Amount, with the indicator that it was set individually (DEP-BR-011) |
| Residual value percentage | Taken from the category parameters at creation |
| Low-value treatment | Indicator decided at creation (DEP-BR-098) |
| Planned end period | Last period in which depreciation is planned (6.2) |
| Accumulated depreciation | As defined in DEP-BR-012 |
| State | One of the states of DEP-BR-014, with the period and reason of the last change |
| Out-of-use date, first suspended period | While suspended (DEP-BR-084) |
| Return-to-use date, period of resumption | After resumption (DEP-BR-087) |
| Current segment | R, m, M, year amount and period amount of the segment in force |
| Period depreciation entries | One per period depreciated: fiscal year, period, amount, type (current, catch-up, reversal), run and version, batch |
| Applied changes | Changes in estimate, cost adjustments, transfers and partial disposals applied, with their effective period and before and after values |
| Hold reason | While held |

Invariants:

- accumulated depreciation is never negative and never greater than the depreciable base; the NBV is never lower than the residual value;
- the residual value is never greater than the acquisition cost;
- there is at most one current or catch-up depreciation entry per fiscal period, net of reversals (DEP-BR-053);
- all amounts have two decimals and are in the currency of the profile;
- the state changes only by the transitions of DEP-BR-014;
- a profile in state `CLOSED` does not change.

#### 18.1.2 Category parameters

One per legal entity and category, holding its versions (DEP-BR-031 to DEP-BR-035). Attributes per version: version number, valid-from date, method, useful life, declining-balance rate, residual value percentage, low-value eligibility, version state (`PROPOSED`, `APPROVED`, `REJECTED`), proposer, approver or rejecter, times, reason. Invariants: approved versions of one legal entity and category have distinct valid-from dates; an approved version is never changed; proposer and approver differ.

#### 18.1.3 Category account mapping

One per legal entity and category, holding its versions (DEP-BR-058, DEP-BR-059). Attributes per version: version number, valid-from period, depreciation expense account, accumulated depreciation account, disposal clearing account, the date each account was confirmed by the general ledger, version state, proposer, approver, times. Invariants as for category parameters.

#### 18.1.4 Change in estimate

One per proposal (DEP-BR-067 to DEP-BR-074). Attributes: identifier, legal entity, selection criteria or single asset, the profiles concerned, the values to be changed, effective period, reason, attached simulation, state (`PROPOSED`, `APPROVED`, `REJECTED`, `APPLIED`, `WITHDRAWN`), per-profile result (applied or refused with reason), proposer, approver, times. Invariants: proposer and approver differ; a change is applied at most once to a profile.

#### 18.1.5 Depreciation run

One per legal entity and fiscal period, not counting discarded runs (DEP-BR-042). Attributes: run identifier, legal entity, fiscal year and period, state (DEP-BR-044), outdated indicator (DEP-BR-056), versions. Each version holds: version number, preparer, time of calculation, the run lines per asset (period amount, catch-up amounts per original period, reversal amounts, disposal amounts, method applied, segment values, cost centre, accounts), the exceptions, the run report, and, after release, the posting batches with their identifiers, lines, totals, sending times, results and journal numbers, the submitter, releaser and times. Invariants: only the latest version can be submitted or released; the releaser differs from the preparer and submitter of that version; each batch is balanced and has at most 5,000 lines; a batch identifier is used once.

#### 18.1.6 Projection result

A stored query result rather than an aggregate (DEP-BR-108): requester, request time, legal entity, restrictions, horizon, granularity, data basis, state (`REQUESTED`, `CALCULATING`, `READY`, `EXPIRED`), amounts and expiry date.

### 18.2 Commands

Commands issued by users (role in brackets):

- Amend profile (accountant): changes method, life, rate, residual value or low-value treatment before the first depreciation (DEP-BR-009, DEP-BR-098).
- Resolve profile (accountant): moves a `PENDING` or `HELD` profile to `ACTIVE` (DEP-BR-008, DEP-BR-048).
- Propose category parameters (accountant): creates a proposed version (DEP-BR-032, DEP-BR-033).
- Approve or reject category parameters (supervisor): approves or rejects a proposed version (DEP-BR-003, DEP-BR-033).
- Propose account mapping (accountant): creates a proposed version (DEP-BR-058, DEP-BR-059).
- Approve or reject account mapping (supervisor): approves or rejects a proposed version (DEP-BR-003).
- Propose change in estimate (accountant): creates a proposal for one profile or a selection (DEP-BR-067, DEP-BR-074).
- Approve or reject change in estimate (supervisor): approves (the change is applied from its effective period) or rejects (DEP-BR-069, DEP-BR-072).
- Withdraw change in estimate (accountant): withdraws a proposal not yet decided.
- Prepare run (accountant): creates a run and calculates version 1 (DEP-BR-045).
- Recalculate run (accountant): calculates a new version (DEP-BR-052).
- Restart run (accountant): restarts a failed calculation (DEP-BR-120).
- Discard run (accountant): discards the run (DEP-BR-051).
- Submit run (accountant): submits the latest version for release (DEP-BR-044).
- Release run (supervisor): releases and starts the posting (DEP-BR-050, DEP-BR-054).
- Return run (supervisor): returns the run to the accountant with a comment (DEP-BR-051).
- Submit corrected batches (accountant): builds and submits replacement batches for rejected lines (DEP-BR-055).
- Request projection (any role): starts a projection (DEP-BR-108).
- Simulate change in estimate (accountant, supervisor): calculates a simulation (DEP-BR-109).

Commands triggered by notices of neighbouring contexts:

- Create profile, on capitalisation of an asset (DEP-BR-005 to DEP-BR-008, DEP-BR-097).
- Apply cost adjustment, on cost adjustment of an asset (DEP-BR-075 to DEP-BR-080).
- Record transfer, on transfer of an asset within the legal entity (DEP-BR-081, DEP-BR-082).
- Suspend depreciation, on asset taken out of use (DEP-BR-084, DEP-BR-088).
- Resume depreciation, on asset returned to use (DEP-BR-087).
- Record disposal, on full or partial disposal of an asset (DEP-BR-089 to DEP-BR-096).
- Record posting result, on acceptance or rejection of a posting batch by the general ledger (DEP-BR-054, DEP-BR-055).
- Record period status, on opening or closing of a fiscal period by General Accounting (DEP-BR-038, DEP-BR-039).

### 18.3 Domain events published

**DEP-BR-111 Publication of events.** The system shall publish each domain event below once for each change it describes, after the change has been recorded, and shall not publish an event for a change that was not recorded. Events of one profile or one run shall be published in the order in which the changes happened.

| Event | When | Payload fields |
| --- | --- | --- |
| `DepreciationProfileCreated` | A profile is created | asset identifier, legal entity, category code, method, useful life, declining-balance rate, residual value, residual value set individually, depreciable base, in-service period, planned end period, low-value treatment, state, currency |
| `DepreciationProfileStateChanged` | The state of a profile changes, except to `SUSPENDED`, `CLOSED` and from `SUSPENDED` (which have their own events) | asset identifier, legal entity, old state, new state, effective period, reason |
| `DepreciationEstimateChanged` | A change in estimate is applied to a profile | change identifier, asset identifier, legal entity, effective period, before and after values of useful life, residual value, method, declining-balance rate and planned end period, approval time |
| `DepreciationSuspended` | A profile is suspended | asset identifier, legal entity, out-of-use date, first suspended period, reason |
| `DepreciationResumed` | A suspended profile becomes active again | asset identifier, legal entity, return-to-use date, period of resumption |
| `DepreciationRunCalculated` | A run version is calculated | run identifier, version, legal entity, fiscal year, period, number of profiles depreciated, total depreciation, total catch-up, number of exceptions |
| `DepreciationRunReleased` | A run is released | run identifier, version, legal entity, fiscal year, period, releasing user, release time, batch identifiers |
| `DepreciationRunPosted` | Every batch of a run has been accepted | run identifier, version, legal entity, fiscal year, period, total depreciation, list of batch identifier and journal number, time |
| `DepreciationRunRejected` | A batch of a run is rejected | run identifier, version, legal entity, fiscal year, period, batch identifier, reason codes per line |
| `AssetFullyDepreciated` | A profile becomes fully depreciated at the posting of a run | asset identifier, legal entity, period, accumulated depreciation, net book value |
| `DisposalDepreciationCompleted` | The run containing a disposal is posted | asset identifier, legal entity, disposal type, disposal date, period, final depreciation, derecognised accumulated depreciation, remaining cost, remaining accumulated depreciation, net book value of the disposed part |
| `CategoryParametersApproved` | A version of category parameters is approved | legal entity, category code, version, valid-from date, method, useful life, declining-balance rate, residual value percentage, low-value eligibility |
| `AccountMappingApproved` | A version of the account mapping is approved | legal entity, category code, version, valid-from period, the three accounts |

**DEP-BR-112 Events are facts.** Published events shall state facts that have happened in Depreciation. They shall not be used to request an action from another context; the posting requests to the general ledger are sent as requests, not as events (section 19.2).

## 19 Relations with neighbouring bounded contexts

### 19.1 Asset Register

The Asset Register owns the asset master data and the list of categories. Depreciation is downstream of it, conforms to its identifiers and categories, and receives from it the notices that drive depreciation:

| Notice from the Asset Register | Data Depreciation needs | Used by |
| --- | --- | --- |
| Asset capitalised | asset identifier, legal entity, category, cost, currency, in-service date, cost centre, location, quantity | DEP-BR-005 to DEP-BR-008, DEP-BR-097 |
| Asset cost adjusted | adjustment amount, effective date, reason | Section 12 |
| Asset taken out of use | date, reason | DEP-BR-084 |
| Asset returned to use | date | DEP-BR-087 |
| Asset disposed | disposal date, full or partial, disposed quantity, disposed cost | Section 15 |
| Asset transferred | new cost centre and location, effective date | Section 13 |

Depreciation also needs to read the current data of an asset, to search the assets of a legal entity by category and status (to check the completeness of profiles), and to read the list of categories (DEP-BR-032).

**DEP-BR-113 No change to asset master data.** Depreciation shall not change any data owned by the Asset Register. Where Depreciation detects an inconsistency in asset data (for example a cost adjustment that makes the base lower than the accumulated depreciation, DEP-BR-079), it holds the profile and the accountant obtains a correction from the owners of the register.

**DEP-BR-114 Idempotent processing of notices.** Each notice of the Asset Register shall be processed once. A notice received a second time shall be recognised and shall have no further effect. A notice that refers to an asset without profile, other than a capitalisation, shall be held and reported as an exception until the profile exists.

### 19.2 Ledger Postings

Ledger Postings books in the general ledger of each legal entity the posting batches of the source systems. Depreciation decides accounts, cost centres, amounts and texts (section 10) and sends batches; Ledger Postings accepts or rejects each batch as a whole and reports the journal number or the reasons. Postings are accepted in open periods and in periods in closing, and rejected in closed periods. Depreciation also needs it to confirm that an account is valid and postable (DEP-BR-059) and to report the status of a batch.

Ledger Postings does not decide accounts or calculate depreciation; Depreciation is the subledger of the summarised journals it sends (DEP-BR-061).

### 19.3 General Accounting

Period opening and closing is performed by General Accounting. Depreciation follows the status of the fiscal periods of each legal entity as described in section 8, and the closing calendar of General Accounting sets the dates by which each run must be posted. General Accounting also records the proceeds and the result of disposals, and impairments (1.3).

### 19.4 Identity and authorisation

Users authenticate with the organisation's identity management, which provides for each user the roles of 3.1 and the legal entities the user is authorised for (DEP-BR-001, DEP-BR-002).

### 19.5 Consumers of Depreciation events

The events of 18.3 are available to any context that needs them, for example management reporting and budgeting.

## 20 Non-functional requirements

**DEP-BR-115 Volumes.** The system shall support at least the following volumes, with a growth of 10 % per year over five years without change:

| Item | Volume |
| --- | --- |
| Active profiles, all legal entities | about 400,000 |
| Legal entities | 12 |
| Active profiles of the largest legal entity | about 95,000 |
| New profiles per month, all legal entities | about 6,000 (up to 20,000 in December) |
| Disposals per month | about 4,500 |
| Notices from the Asset Register per month | about 25,000 |
| Runs per month | one per legal entity, plus recalculations (typically two versions per run) |
| Profiles in one change in estimate by selection | up to 20,000 |
| Closed profiles kept for inquiry | about 1.5 million |

**DEP-BR-116 Run window.** The calculation of the runs of all twelve legal entities for one period, started at the same time, shall complete within two hours, including the run reports. The recalculation of the run of one legal entity shall complete within 30 minutes. The posting of a released run, up to the sending of all its batches, shall complete within 15 minutes.

**DEP-BR-117 Response times.** Inquiries on one profile or one run shall respond within two seconds for 95 % of requests and within five seconds for all, with up to 150 concurrent users. A projection of the largest legal entity by period over ten fiscal years shall complete within 15 minutes.

**DEP-BR-118 Audit trail.** The system shall record, for every change of a profile, category parameters, account mapping, change in estimate and run, and for every notice processed: what changed (before and after values), the user or the notice that caused it, the function used, and the time. The audit trail shall not be changeable by any user, and shall be available to the auditor role (DEP-BR-004) with filters by object, user, function and time.

**DEP-BR-119 Retention.** Profiles, their depreciation history, the run reports of every version, the posting batches and the audit trail shall be kept for ten years after the end of the fiscal year in which the profile was closed, or in which the run was posted, whichever is later for the record concerned. Projection results are kept for 90 days. Data past retention shall be deleted by a controlled, logged procedure.

**DEP-BR-120 Restart and recovery.** A run whose calculation stops for a technical reason shall be restartable without loss and without duplicate amounts; a restart produces the same result as an uninterrupted calculation on the same data. The sending of posting batches shall be repeatable without duplicate bookings (DEP-BR-064).

**DEP-BR-121 Reconciliation with the general ledger.** For each legal entity and period, the system shall provide a reconciliation of the movements of the accumulated depreciation and depreciation expense accounts posted by its batches with the movements recorded in Depreciation (DEP-BR-107). Any difference shall be reported to the accountant.

**DEP-BR-122 Availability.** The functions of Depreciation shall be available on working days from 07:00 to 20:00 local time of the head office, with an availability of 99.5 % per month, and of 99.9 % during the first five working days of each month, when the runs are prepared and released. Notices from neighbouring contexts received while the system is unavailable shall be processed when it becomes available again, in the order received.

**DEP-BR-123 Time and calendar.** Times shall be recorded in coordinated universal time and shown in the local time of the user. Dates of business events (in-service date, effective dates, disposal date) are calendar dates without time and are mapped to fiscal periods by DEP-BR-037.

## Appendix A Rule index

- DEP-BR-001 Roles (3.1)
- DEP-BR-002 Access by legal entity (3.1)
- DEP-BR-003 Four-eyes principle (3.1)
- DEP-BR-004 Auditor access (3.1)
- DEP-BR-005 One profile per asset (4.1)
- DEP-BR-006 Creation on capitalisation (4.1)
- DEP-BR-007 Parameters taken from the category (4.1)
- DEP-BR-008 Pending profile (4.1)
- DEP-BR-009 Amendment before the first depreciation (4.1)
- DEP-BR-010 Depreciable base (4.2)
- DEP-BR-011 Residual value (4.2)
- DEP-BR-012 Accumulated depreciation and net book value (4.2)
- DEP-BR-013 Remaining depreciable amount (4.2)
- DEP-BR-014 Profile states (4.3)
- DEP-BR-015 Methods (5.1)
- DEP-BR-016 Segment (5.2)
- DEP-BR-017 Values at the start of a segment (5.2)
- DEP-BR-018 Straight-line year amount (5.3)
- DEP-BR-019 Declining-balance year amount (5.4)
- DEP-BR-020 Switch to straight-line (5.4)
- DEP-BR-021 Rounding of the year amount (5.5)
- DEP-BR-022 Period amount (5.5)
- DEP-BR-023 Planned end period absorbs the rounding difference (5.5)
- DEP-BR-024 No depreciation beyond the depreciable base (5.5)
- DEP-BR-025 Year totals (5.5)
- DEP-BR-026 First period of depreciation (6.1)
- DEP-BR-027 Half-year convention (6.2)
- DEP-BR-028 Planned end period (6.2)
- DEP-BR-029 First-year convention for declining balance (6.2)
- DEP-BR-030 Allocation of the first-year amount (6.2)
- DEP-BR-031 Parameters per legal entity and category (7.1)
- DEP-BR-032 Validation of parameters (7.1)
- DEP-BR-033 Versions and validity (7.1)
- DEP-BR-034 No effect on existing profiles (7.1)
- DEP-BR-035 Categories not depreciated (7.1)
- DEP-BR-036 Fiscal year structure (8.3)
- DEP-BR-037 Period of a date (8.3)
- DEP-BR-038 Period status (8.3)
- DEP-BR-039 No run into a closed period (8.3)
- DEP-BR-040 Period 13 (8.3)
- DEP-BR-041 Periods in sequence (8.3)
- DEP-BR-042 One run per legal entity and period (9.1)
- DEP-BR-043 Scope of the run (9.1)
- DEP-BR-044 Run states (9.2)
- DEP-BR-045 Preparation (9.3)
- DEP-BR-046 Calculation per asset (9.3)
- DEP-BR-047 Catch-up of periods not yet depreciated (9.3)
- DEP-BR-048 Exceptions (9.3)
- DEP-BR-049 Run report (9.4)
- DEP-BR-050 Release by a supervisor (9.5)
- DEP-BR-051 Return and discard (9.5)
- DEP-BR-052 Recalculation (9.5)
- DEP-BR-053 Each asset and period depreciated once (9.5)
- DEP-BR-054 Posting of a released run (9.5)
- DEP-BR-055 Rejected batch (9.5)
- DEP-BR-056 Events received during a run (9.5)
- DEP-BR-057 Profiles locked by a released run (9.5)
- DEP-BR-058 Category account mapping (10.1)
- DEP-BR-059 Validation of the mapping (10.1)
- DEP-BR-060 Lines of a run (10.2)
- DEP-BR-061 Summarisation (10.2)
- DEP-BR-062 Batches and their size (10.2)
- DEP-BR-063 Posting date and period (10.2)
- DEP-BR-064 Identification and texts (10.2)
- DEP-BR-065 Balanced batches (10.2)
- DEP-BR-066 Currency (10.2)
- DEP-BR-067 Items that may be changed (11.1)
- DEP-BR-068 Prospective application (11.1)
- DEP-BR-069 Effective period (11.1)
- DEP-BR-070 Recalculation from the effective period (11.1)
- DEP-BR-071 Validation of a change in estimate (11.1)
- DEP-BR-072 Approval of a change in estimate (11.1)
- DEP-BR-073 Change of method (11.1)
- DEP-BR-074 Change in estimate by selection (11.1)
- DEP-BR-075 Source of cost adjustments (12.1)
- DEP-BR-076 Effective period of a cost adjustment (12.1)
- DEP-BR-077 Recalculation after a cost adjustment (12.1)
- DEP-BR-078 Cost adjustment in the first fiscal year (12.1)
- DEP-BR-079 Reduction below accumulated depreciation (12.1)
- DEP-BR-080 Cost adjustment after the planned end period (12.1)
- DEP-BR-081 Cost centre of the depreciation (13)
- DEP-BR-082 No reclassification of past depreciation (13)
- DEP-BR-083 Transfers between legal entities (13)
- DEP-BR-084 Suspension (14.1)
- DEP-BR-085 Nothing calculated while suspended (14.1)
- DEP-BR-086 Suspended assets in runs, reports and projections (14.1)
- DEP-BR-087 Resumption (14.1)
- DEP-BR-088 Late notices of suspension (14.1)
- DEP-BR-089 Source of disposals (15.1)
- DEP-BR-090 Depreciation in the period of disposal (15.1)
- DEP-BR-091 Full disposal (15.1)
- DEP-BR-092 Partial disposal (15.1)
- DEP-BR-093 Recalculation of the retained part (15.1)
- DEP-BR-094 Disposal postings (15.1)
- DEP-BR-095 Late disposal notices (15.1)
- DEP-BR-096 Disposal of profiles not depreciated in the period (15.1)
- DEP-BR-097 Low-value assets (16.1)
- DEP-BR-098 Low-value treatment decided at creation (16.1)
- DEP-BR-099 Postings of low-value assets (16.1)
- DEP-BR-100 Fully depreciated assets (16.2)
- DEP-BR-101 Zero depreciable base (16.3)
- DEP-BR-102 Migrated profiles (16.4)
- DEP-BR-103 In-service date after the current period (16.5)
- DEP-BR-104 Order of events within a period (16.6)
- DEP-BR-105 Asset depreciation inquiry (17.1)
- DEP-BR-106 Run and posting inquiry (17.1)
- DEP-BR-107 Balances by category and cost centre (17.1)
- DEP-BR-108 Projection request and basis (17.2)
- DEP-BR-109 Simulation of a change in estimate (17.2)
- DEP-BR-110 Export (17.2)
- DEP-BR-111 Publication of events (18.3)
- DEP-BR-112 Events are facts (18.3)
- DEP-BR-113 No change to asset master data (19.1)
- DEP-BR-114 Idempotent processing of notices (19.1)
- DEP-BR-115 Volumes (20)
- DEP-BR-116 Run window (20)
- DEP-BR-117 Response times (20)
- DEP-BR-118 Audit trail (20)
- DEP-BR-119 Retention (20)
- DEP-BR-120 Restart and recovery (20)
- DEP-BR-121 Reconciliation with the general ledger (20)
- DEP-BR-122 Availability (20)
- DEP-BR-123 Time and calendar (20)

## Appendix B Examples index

- EX-01 Straight-line without rounding differences (5.7)
- EX-02 Straight-line with rounding; the planned end period absorbs the difference (5.7)
- EX-03 Declining balance with switch to straight-line (5.7)
- EX-04 Declining balance, period by period in the first fiscal year (5.7)
- EX-05 First-year convention and the date of entry into service (6.2)
- EX-06 Residual value and depreciable base from the category parameters (7.3)
- EX-07 Late capitalisation and catch-up in the run (9.3)
- EX-08 Posting batch of a periodic run (10.3)
- EX-09 Change in estimate: useful life extended (11.2)
- EX-10 Change in estimate: residual value revised in the middle of a fiscal year (11.2)
- EX-11 Cost adjustment (12.2)
- EX-12 Full disposal (15.2)
- EX-13 Partial disposal (15.2)
- EX-14 Low-value asset (16.1)
- EX-15 Projection by fiscal year (17.2)
