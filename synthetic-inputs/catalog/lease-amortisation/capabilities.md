# Lease Amortisation: capabilities

## 1. Purpose

Lease Amortisation computes, stores and serves amortisation schedules period by period. Given
a cost, a start date and a term, it produces a straight-line schedule allocated to fiscal
periods, rounded to the minor units of the currency, with the last period absorbing the
rounding difference so that the schedule always adds up exactly to the amount being
amortised. It recalculates schedules when the underlying contract is modified, keeps every
version, and answers projection queries ("what will be charged in each period of next
year?") for planning and reporting.

It is the calculation engine for lease accounting: it amortises the right-of-use asset and
splits the lease liability into interest and principal for every lease contract recorded in
the lease contract management system.

## 2. Owned data

| Data | Description |
| --- | --- |
| Lease | The lease contract as needed for the calculation: `leaseId`, legal entity, commencement date, lease term in months, payment plan (amounts, frequency, in advance or in arrears), discount rate, currency, cost centre. Replicated from the lease contract management system. |
| Right-of-use schedule | Per lease and version: one line per fiscal period with opening carrying amount, amortisation charge and closing carrying amount. |
| Liability schedule | Per lease and version: one line per fiscal period with opening liability, interest, payment, principal reduction and closing liability. |
| Schedule version | Every recalculation creates a new version with its effective date and cause; earlier versions are kept for audit. |

## 3. Capabilities

- **CAP-1 Generate a straight-line amortisation schedule.** From the initial measurement of
  the right-of-use asset and the lease term, allocate the charge evenly to each fiscal period
  from the commencement date, with a partial first and last period in proportion to days.
- **CAP-2 Period rounding with last-period absorption.** Each period's charge is rounded
  half-up to the minor units of the currency; the last period of the schedule absorbs the
  accumulated rounding difference, so that the sum of charges equals the amount amortised
  exactly.
- **CAP-3 Effective interest schedule.** Split each lease payment into interest and
  principal using the effective interest method at the lease's discount rate, with the same
  rounding rule.
- **CAP-4 Recalculation on modification.** When a lease is modified (term extended or
  shortened, payments changed, discount rate revised), recalculate the remaining schedule
  prospectively from the effective date of the modification, carrying forward the carrying
  amounts at that date. Closed periods are never changed.
- **CAP-5 Schedule versions and audit.** Keep every version of a schedule with its cause, so
  that the charge of any past period can be explained.
- **CAP-6 Period charge extraction.** For a legal entity and a fiscal period, return the
  charges of every active lease in that period, ready to be turned into journal entries by
  the lease accounting service.
- **CAP-7 Schedule projection queries.** Return projected charges by period, lease, cost
  centre or legal entity over any future range, for budgeting and disclosure of maturity
  analyses.
- **CAP-8 Schedule events.** Publish an event whenever a schedule is created, recalculated
  or ended.

## 4. When to use

- You account for leases as a lessee and need the right-of-use amortisation and the
  liability interest and principal per period.
- You report or plan on lease charges and need projected amounts by period.
- You need to explain the history of a lease's schedule across modifications.

## 5. When not to use

- **Not for owned fixed assets.** Lease Amortisation calculates schedules for right-of-use
  assets and lease liabilities under lease contracts only. It supports no asset categories,
  no declining-balance method, no first-year convention, no suspension of a schedule and no
  partial disposal. The depreciation of owned assets belongs to the fixed asset depreciation
  function, not to this service.
- **Not for lessor accounting.** Finance and operating leases where the group is the lessor
  are handled by the leasing business systems.
- **Not for short-term or low-value leases** that the group accounts for as an expense on a
  straight-line basis without a right-of-use asset; those have no schedule here.
- **Not for booking.** It produces charges; it does not send postings to the ledger. The lease
  accounting service does.
- **Not for leases outside the lease contract management system.** Schedules cannot be
  created over REST from arbitrary inputs; every lease must come from that system.

## 6. Owner team

Lease Accounting team, Finance Platforms.

## 7. Status

Production. API version `v1` (service release 1.9). Event topic
`leases.schedule-events.v1`, payload schema version 1.
