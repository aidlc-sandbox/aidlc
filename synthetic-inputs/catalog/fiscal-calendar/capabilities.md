# Fiscal Calendar and Reference Data: capabilities

## 1. Purpose

Fiscal Calendar and Reference Data is the shared source of truth for the accounting calendar
of every legal entity and for the financial reference data that almost every finance service
needs: which fiscal year and period a date belongs to, whether a period is open for
bookings, what the functional currency of a legal entity is and how many decimals a currency
has. One calendar per legal entity, maintained in one place, means that a period closes at
the same moment for every system that books into it.

## 2. Owned data

| Data | Description |
| --- | --- |
| Fiscal year | Per legal entity: the fiscal year (`fiscalYear`, the calendar year in which it starts), its start and end dates, and whether it has a period 13. |
| Fiscal period | Per legal entity and fiscal year: periods 1 to 12, one per calendar month of the fiscal year, plus an optional period 13 for year-end adjustments. Each period has a start date, an end date and a status. |
| Period status | `OPEN` (bookings accepted), `CLOSING` (close in progress; bookings still accepted, the close checklist is running), `CLOSED` (no further bookings). |
| Legal entity reference data | `legalEntityId`, legal name, country, functional currency, fiscal year start month. |
| Currencies | ISO 4217 alphabetic code, numeric code, name and number of minor units (for example EUR 2, JPY 0, KWD 3). |

Period 13 has the last day of the fiscal year as both its start and end date. It is never
returned when looking up the period of a date; it is addressed explicitly by number.

## 3. Capabilities

- **CAP-1 Get a fiscal year with its periods.** For a legal entity and fiscal year, return
  the year's dates and every period with its number, dates and current status.
- **CAP-2 Find the period containing a date.** For a legal entity and a calendar date,
  return the fiscal year and regular period (1 to 12) that contain it, with the period's
  dates and status.
- **CAP-3 Period status lifecycle.** Controllers move periods from `OPEN` to `CLOSING` to
  `CLOSED` in the service's user interface; a `CLOSED` period can be reopened to `OPEN` by a
  controller with the close-override permission. Every change is recorded with who made it
  and why.
- **CAP-4 Period status events.** Every status change is published as
  `FiscalPeriodStatusChanged` on `calendar.period-events.v1`, so that services can stop or
  resume bookings without polling.
- **CAP-5 Legal entity reference data.** Return a legal entity's legal name, country,
  functional currency and fiscal year start month.
- **CAP-6 Currency reference data.** List currencies with their minor units, for rounding,
  formatting and validation.
- **CAP-7 Calendar maintenance.** Finance operations generate the calendar of the next
  fiscal year for each legal entity (normally in the fourth quarter), with or without period
  13.

## 4. When to use

- Your service books or prepares bookings and must assign them to a fiscal period, or must
  refuse to act in a closed period: subledgers, accrual engines, allocation runs, revenue
  recognition, intercompany settlement, and the ledger itself all rely on this service.
- Your service reports by fiscal period and needs the period's dates.
- You need the functional currency of a legal entity, or the number of decimals to round or
  display an amount in a currency.
- You need to react when a period moves to `CLOSING` or `CLOSED` (for example, to finish a
  run before the close, or to lock a screen).

## 5. When not to use

- **Not for exchange rates.** Daily and month-end rates are served by the market data
  service. This service lists currencies, not their values.
- **Not for business-day or holiday calendars.** Settlement days, bank holidays and cut-off
  times are served by the payments calendar. Fiscal periods here are always whole calendar
  months.
- **Not for tax periods.** VAT and other tax return periods follow their own calendars,
  held by the tax reporting services.
- **Not for chart of accounts or cost centres.** Those are general ledger master data.
- **Not for opening or closing periods by program.** Period status is changed by people
  through the close process. Services read it and react to it; they do not set it.

## 6. Owner team

Finance Reference Data team, Finance Platforms.

## 7. Status

Production. API version `v1` (service release 2.7). Event topic `calendar.period-events.v1`,
payload schema version 1. Calendars are available from fiscal year 2015 onward for every
active legal entity.
