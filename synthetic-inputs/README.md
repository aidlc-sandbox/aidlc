# Inputs

The functional specification, standards, catalog and design system description that a run
starts from. See [PROVENANCE.md](PROVENANCE.md) for where they come from.

## Functional specifications

- [Depreciation](functional-specs/depreciation.md): the Depreciation bounded context of fixed
  asset management; rules `DEP-BR-nnn`, worked examples `EX-nn`.

## Standards

| Area | File | Rule ids |
| --- | --- | --- |
| Coding | [standards/coding.md](standards/coding.md) | `COD-nnn` |
| Technology | [standards/technology.md](standards/technology.md) | `TEC-nnn` |
| Integration | [standards/integration.md](standards/integration.md) | `INT-nnn` |
| Observability | [standards/observability.md](standards/observability.md) | `OBS-nnn` |
| Delivery | [standards/delivery.md](standards/delivery.md) | `DEL-nnn` |
| Security | [standards/security.md](standards/security.md) | `SEC-nnn` |
| Frontend coding | [standards/frontend/coding.md](standards/frontend/coding.md) | `FCO-nnn` |
| Frontend use of the design system | [standards/frontend/design-system.md](standards/frontend/design-system.md) | `FDS-nnn` |
| Frontend accessibility | [standards/frontend/accessibility.md](standards/frontend/accessibility.md) | `FAC-nnn` |

## Catalog

Each entry has `capabilities.md` (what it offers, when to use it and when not) and
`integration.md` (how to call it).

| Entry | Directory |
| --- | --- |
| Asset Register | [catalog/asset-register/](catalog/asset-register/) |
| Customer Notifications | [catalog/customer-notifications/](catalog/customer-notifications/) |
| Document Archive | [catalog/document-archive/](catalog/document-archive/) |
| Fiscal Calendar and Reference Data | [catalog/fiscal-calendar/](catalog/fiscal-calendar/) |
| Lease Amortisation | [catalog/lease-amortisation/](catalog/lease-amortisation/) |
| Ledger Postings | [catalog/ledger-postings/](catalog/ledger-postings/) |

## Design system

- [design-system/README.md](design-system/README.md): tokens, the six `ds-` components and
  their rules of use. The design system itself ships in the `app-template` model application.
