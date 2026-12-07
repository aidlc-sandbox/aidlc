---
code: DEP
version: "2.3"
sha256: 9a2ae428ec703dc7a8bb69932d7a84538466aff06ac4784d5847cd3f537a3b4f
---

# Specification index

Generated from the specification whose SHA-256 is above; do not edit it. Line numbers are
the specification's. Titles are copied from it.

86 sections, 123 rules, 15 examples, 12 user functions.

## Sections

| Section | Title | Lines |
| --- | --- | --- |
|  | Document control | 5-38 |
| DEP-1 | Purpose and scope | 40-90 |
| DEP-1.1 | Purpose | 42-46 |
| DEP-1.2 | Scope | 48-58 |
| DEP-1.3 | Out of scope | 60-71 |
| DEP-1.4 | Legal entities and the statutory book | 73-75 |
| DEP-1.5 | Relation to the legacy system | 77-90 |
| DEP-2 | Terms | 92-115 |
| DEP-3 | Actors and user functions | 117-178 |
| DEP-3.1 | Actors | 119-137 |
| DEP-3.2 | Screens and their information content | 139-161 |
| DEP-3.3 | User functions | 163-178 |
| DEP-4 | Depreciation profile | 180-236 |
| DEP-4.1 | Purpose of the profile | 182-196 |
| DEP-4.2 | Amounts of the profile | 198-206 |
| DEP-4.3 | States of the profile | 208-236 |
| DEP-5 | Depreciation methods | 239-409 |
| DEP-5.1 | Available methods | 241-247 |
| DEP-5.2 | Segments | 249-257 |
| DEP-5.3 | Straight-line | 259-263 |
| DEP-5.4 | Declining balance with switch to straight-line | 265-275 |
| DEP-5.5 | Rounding and allocation to periods | 277-287 |
| DEP-5.6 | Departure from the legacy rounding | 289-291 |
| DEP-5.7 | Worked examples of the methods | 293-409 |
| DEP-6 | Entry into service and the first-year convention | 411-462 |
| DEP-6.1 | Start of depreciation | 413-417 |
| DEP-6.2 | First-year convention | 419-462 |
| DEP-7 | Category parameters | 464-514 |
| DEP-7.1 | Content | 466-478 |
| DEP-7.2 | Parameters of legal entity LE01 | 480-498 |
| DEP-7.3 | Residual value and depreciable base | 500-514 |
| DEP-8 | Fiscal periods | 516-550 |
| DEP-8.1 | Need | 518-520 |
| DEP-8.2 | The legacy period table | 522-536 |
| DEP-8.3 | Rules | 538-550 |
| DEP-9 | The periodic depreciation run | 553-674 |
| DEP-9.1 | Overview | 555-569 |
| DEP-9.2 | States of the run | 571-601 |
| DEP-9.3 | Preparation and calculation | 603-639 |
| DEP-9.4 | Run report | 641-656 |
| DEP-9.5 | Review, release and recalculation | 658-674 |
| DEP-10 | Postings to the general ledger | 676-747 |
| DEP-10.1 | Category account mapping | 678-700 |
| DEP-10.2 | Lines and batches | 702-716 |
| DEP-10.3 | Example | 718-747 |
| DEP-11 | Changes in estimate | 750-830 |
| DEP-11.1 | Principle | 752-774 |
| DEP-11.2 | Examples | 776-830 |
| DEP-12 | Cost adjustments | 832-882 |
| DEP-12.1 | Principle | 834-848 |
| DEP-12.2 | Example | 850-882 |
| DEP-13 | Transfers | 884-894 |
| DEP-14 | Suspension and resumption | 896-914 |
| DEP-14.1 | Principle | 898-914 |
| DEP-15 | Disposal | 916-1017 |
| DEP-15.1 | Principle | 918-945 |
| DEP-15.2 | Examples | 947-1017 |
| DEP-16 | Special cases | 1020-1077 |
| DEP-16.1 | Low-value assets | 1024-1053 |
| DEP-16.2 | Fully depreciated assets still in use | 1055-1057 |
| DEP-16.3 | Assets with a zero depreciable base | 1059-1061 |
| DEP-16.4 | Migrated assets | 1063-1069 |
| DEP-16.5 | Entry into service in a future period | 1071-1073 |
| DEP-16.6 | Several events in one period | 1075-1077 |
| DEP-17 | Inquiries and projections | 1079-1116 |
| DEP-17.1 | Inquiries | 1081-1087 |
| DEP-17.2 | Projections | 1089-1116 |
| DEP-18 | Aggregates, commands and events | 1119-1240 |
| DEP-18.1 | Aggregates | 1123-1183 |
| DEP-18.1.1 | Depreciation profile | 1125-1163 |
| DEP-18.1.2 | Category parameters | 1165-1167 |
| DEP-18.1.3 | Category account mapping | 1169-1171 |
| DEP-18.1.4 | Change in estimate | 1173-1175 |
| DEP-18.1.5 | Depreciation run | 1177-1179 |
| DEP-18.1.6 | Projection result | 1181-1183 |
| DEP-18.2 | Commands | 1185-1218 |
| DEP-18.3 | Domain events published | 1220-1240 |
| DEP-19 | Relations with neighbouring bounded contexts | 1242-1279 |
| DEP-19.1 | Asset Register | 1244-1261 |
| DEP-19.2 | Ledger Postings | 1263-1267 |
| DEP-19.3 | General Accounting | 1269-1271 |
| DEP-19.4 | Identity and authorisation | 1273-1275 |
| DEP-19.5 | Consumers of Depreciation events | 1277-1279 |
| DEP-20 | Non-functional requirements | 1281-1311 |
| Appendix A | Rule index | 1313-1437 |
| Appendix B | Examples index | 1439-1455 |

## Rules

| Rule | Title | Section | Lines | Cited by |
| --- | --- | --- | --- | --- |
| DEP-BR-001 | Roles | DEP-3.1 | 129 | DEP-19.4 |
| DEP-BR-002 | Access by legal entity | DEP-3.1 | 131 | DEP-BR-110, DEP-19.4 |
| DEP-BR-003 | Four-eyes principle | DEP-3.1 | 133 | DEP-BR-033, DEP-BR-072, DEP-18.2 |
| DEP-BR-004 | Auditor access | DEP-3.1 | 135 | DEP-BR-118 |
| DEP-BR-005 | One profile per asset | DEP-4.1 | 186 | DEP-18.1.1, DEP-18.2, DEP-19.1 |
| DEP-BR-006 | Creation on capitalisation | DEP-4.1 | 188 | DEP-4.3, DEP-BR-083 |
| DEP-BR-007 | Parameters taken from the category | DEP-4.1 | 190 | DEP-BR-015 |
| DEP-BR-008 | Pending profile | DEP-4.1 | 192 | DEP-4.3, DEP-18.2, DEP-19.1 |
| DEP-BR-009 | Amendment before the first depreciation | DEP-4.1 | 194 | DEP-3.2, DEP-BR-011, DEP-BR-015, DEP-BR-098, DEP-18.2 |
| DEP-BR-010 | Depreciable base | DEP-4.2 | 200 |  |
| DEP-BR-011 | Residual value | DEP-4.2 | 202 | DEP-7.3, DEP-BR-067, DEP-18.1.1 |
| DEP-BR-012 | Accumulated depreciation and net book value | DEP-4.2 | 204 | DEP-2, DEP-18.1.1 |
| DEP-BR-013 | Remaining depreciable amount | DEP-4.2 | 206 | DEP-BR-017 |
| DEP-BR-014 | Profile states | DEP-4.3 | 210-220 | DEP-18.1.1 |
| DEP-BR-015 | Methods | DEP-5.1 | 243 |  |
| DEP-BR-016 | Segment | DEP-5.2 | 251 | DEP-2, DEP-BR-070, DEP-BR-077, DEP-BR-093, DEP-BR-102 |
| DEP-BR-017 | Values at the start of a segment | DEP-5.2 | 253-257 |  |
| DEP-BR-018 | Straight-line year amount | DEP-5.3 | 261 | DEP-BR-020 |
| DEP-BR-019 | Declining-balance year amount | DEP-5.4 | 267 | DEP-BR-020 |
| DEP-BR-020 | Switch to straight-line | DEP-5.4 | 271 | DEP-5.4, DEP-5.7, DEP-BR-029, DEP-BR-073, DEP-16.4, DEP-18.1.1 |
| DEP-BR-021 | Rounding of the year amount | DEP-5.5 | 279 | DEP-5.6 |
| DEP-BR-022 | Period amount | DEP-5.5 | 281 | DEP-BR-024, DEP-BR-030 |
| DEP-BR-023 | Planned end period absorbs the rounding difference | DEP-5.5 | 283 | DEP-BR-025 |
| DEP-BR-024 | No depreciation beyond the depreciable base | DEP-5.5 | 285 |  |
| DEP-BR-025 | Year totals | DEP-5.5 | 287 | DEP-5.6, DEP-9.3 |
| DEP-BR-026 | First period of depreciation | DEP-6.1 | 417 | DEP-BR-043, DEP-18.1.1 |
| DEP-BR-027 | Half-year convention | DEP-6.2 | 423-426 | DEP-BR-097 |
| DEP-BR-028 | Planned end period | DEP-6.2 | 430 | DEP-2, DEP-BR-097 |
| DEP-BR-029 | First-year convention for declining balance | DEP-6.2 | 434 | DEP-5.4 |
| DEP-BR-030 | Allocation of the first-year amount | DEP-6.2 | 438 | DEP-BR-078, DEP-BR-097 |
| DEP-BR-031 | Parameters per legal entity and category | DEP-7.1 | 470 | DEP-18.1.2 |
| DEP-BR-032 | Validation of parameters | DEP-7.1 | 472 | DEP-BR-071, DEP-18.2, DEP-19.1 |
| DEP-BR-033 | Versions and validity | DEP-7.1 | 474 | DEP-BR-003, DEP-BR-007, DEP-BR-031, DEP-10.1, DEP-18.2 |
| DEP-BR-034 | No effect on existing profiles | DEP-7.1 | 476 | DEP-BR-007 |
| DEP-BR-035 | Categories not depreciated | DEP-7.1 | 478 | DEP-BR-014, DEP-4.3, DEP-18.1.2 |
| DEP-BR-036 | Fiscal year structure | DEP-8.3 | 540 |  |
| DEP-BR-037 | Period of a date | DEP-8.3 | 542 | DEP-BR-026, DEP-BR-123 |
| DEP-BR-038 | Period status | DEP-8.3 | 544 | DEP-18.2 |
| DEP-BR-039 | No run into a closed period | DEP-8.3 | 546 | DEP-BR-045, DEP-18.2 |
| DEP-BR-040 | Period 13 | DEP-8.3 | 548 | DEP-BR-045 |
| DEP-BR-041 | Periods in sequence | DEP-8.3 | 550 | DEP-BR-045, DEP-BR-102 |
| DEP-BR-042 | One run per legal entity and period | DEP-9.1 | 561 | DEP-18.1.5 |
| DEP-BR-043 | Scope of the run | DEP-9.1 | 563-567 | DEP-BR-103 |
| DEP-BR-044 | Run states | DEP-9.2 | 573-584 | DEP-18.1.5, DEP-18.2 |
| DEP-BR-045 | Preparation | DEP-9.3 | 605 | DEP-9.2, DEP-18.2 |
| DEP-BR-046 | Calculation per asset | DEP-9.3 | 607 |  |
| DEP-BR-047 | Catch-up of periods not yet depreciated | DEP-9.3 | 609 | DEP-2, DEP-BR-008, DEP-BR-039, DEP-BR-048, DEP-BR-055, DEP-BR-085 |
| DEP-BR-048 | Exceptions | DEP-9.3 | 639 | DEP-4.3, DEP-BR-059, DEP-BR-066, DEP-18.2 |
| DEP-BR-049 | Run report | DEP-9.4 | 643-654 | DEP-3.2, DEP-BR-086 |
| DEP-BR-050 | Release by a supervisor | DEP-9.5 | 660 | DEP-BR-003, DEP-9.2, DEP-BR-055, DEP-14.1, DEP-18.2 |
| DEP-BR-051 | Return and discard | DEP-9.5 | 662 | DEP-9.2, DEP-18.2 |
| DEP-BR-052 | Recalculation | DEP-9.5 | 664 | DEP-9.1, DEP-BR-042, DEP-9.2, DEP-18.2 |
| DEP-BR-053 | Each asset and period depreciated once | DEP-9.5 | 666 | DEP-18.1.1 |
| DEP-BR-054 | Posting of a released run | DEP-9.5 | 668 | DEP-18.2 |
| DEP-BR-055 | Rejected batch | DEP-9.5 | 670 | DEP-BR-039, DEP-9.2, DEP-BR-062, DEP-18.2 |
| DEP-BR-056 | Events received during a run | DEP-9.5 | 672 | DEP-BR-050, DEP-18.1.5 |
| DEP-BR-057 | Profiles locked by a released run | DEP-9.5 | 674 |  |
| DEP-BR-058 | Category account mapping | DEP-10.1 | 682-686 | DEP-15.1, DEP-18.1.3, DEP-18.2 |
| DEP-BR-059 | Validation of the mapping | DEP-10.1 | 690 | DEP-18.1.3, DEP-18.2, DEP-19.2 |
| DEP-BR-060 | Lines of a run | DEP-10.2 | 704 | DEP-BR-094, DEP-BR-099 |
| DEP-BR-061 | Summarisation | DEP-10.2 | 706 | DEP-10.3, DEP-19.2 |
| DEP-BR-062 | Batches and their size | DEP-10.2 | 708 |  |
| DEP-BR-063 | Posting date and period | DEP-10.2 | 710 |  |
| DEP-BR-064 | Identification and texts | DEP-10.2 | 712 | DEP-BR-120 |
| DEP-BR-065 | Balanced batches | DEP-10.2 | 714 | DEP-BR-062 |
| DEP-BR-066 | Currency | DEP-10.2 | 716 |  |
| DEP-BR-067 | Items that may be changed | DEP-11.1 | 756 | DEP-BR-011, DEP-18.1.4, DEP-18.2 |
| DEP-BR-068 | Prospective application | DEP-11.1 | 758 | DEP-11.1 |
| DEP-BR-069 | Effective period | DEP-11.1 | 760 | DEP-18.2 |
| DEP-BR-070 | Recalculation from the effective period | DEP-11.1 | 764 | DEP-11.2 |
| DEP-BR-071 | Validation of a change in estimate | DEP-11.1 | 766 |  |
| DEP-BR-072 | Approval of a change in estimate | DEP-11.1 | 768 | DEP-BR-003, DEP-18.2 |
| DEP-BR-073 | Change of method | DEP-11.1 | 770 |  |
| DEP-BR-074 | Change in estimate by selection | DEP-11.1 | 772 | DEP-BR-034, DEP-18.1.4, DEP-18.2 |
| DEP-BR-075 | Source of cost adjustments | DEP-12.1 | 838 | DEP-18.2 |
| DEP-BR-076 | Effective period of a cost adjustment | DEP-12.1 | 840 |  |
| DEP-BR-077 | Recalculation after a cost adjustment | DEP-12.1 | 842 |  |
| DEP-BR-078 | Cost adjustment in the first fiscal year | DEP-12.1 | 844 |  |
| DEP-BR-079 | Reduction below accumulated depreciation | DEP-12.1 | 846 | DEP-BR-014, DEP-4.3, DEP-BR-080, DEP-BR-098, DEP-BR-113 |
| DEP-BR-080 | Cost adjustment after the planned end period | DEP-12.1 | 848 | DEP-4.3, DEP-BR-098, DEP-BR-100, DEP-18.2 |
| DEP-BR-081 | Cost centre of the depreciation | DEP-13 | 888 | DEP-BR-060, DEP-BR-104, DEP-18.1.1, DEP-18.2 |
| DEP-BR-082 | No reclassification of past depreciation | DEP-13 | 890 | DEP-18.2 |
| DEP-BR-083 | Transfers between legal entities | DEP-13 | 892 |  |
| DEP-BR-084 | Suspension | DEP-14.1 | 904 | DEP-4.3, DEP-BR-104, DEP-18.1.1, DEP-18.2, DEP-19.1 |
| DEP-BR-085 | Nothing calculated while suspended | DEP-14.1 | 906 |  |
| DEP-BR-086 | Suspended assets in runs, reports and projections | DEP-14.1 | 908 |  |
| DEP-BR-087 | Resumption | DEP-14.1 | 910 | DEP-4.3, DEP-18.1.1, DEP-18.2, DEP-19.1 |
| DEP-BR-088 | Late notices of suspension | DEP-14.1 | 912 | DEP-BR-095, DEP-18.2 |
| DEP-BR-089 | Source of disposals | DEP-15.1 | 922 | DEP-18.2 |
| DEP-BR-090 | Depreciation in the period of disposal | DEP-15.1 | 924 | DEP-BR-104 |
| DEP-BR-091 | Full disposal | DEP-15.1 | 926 | DEP-4.3, DEP-BR-083, DEP-BR-096 |
| DEP-BR-092 | Partial disposal | DEP-15.1 | 928-932 | DEP-BR-095, DEP-BR-096 |
| DEP-BR-093 | Recalculation of the retained part | DEP-15.1 | 936 |  |
| DEP-BR-094 | Disposal postings | DEP-15.1 | 938-941 | DEP-9.1, DEP-BR-060, DEP-BR-091 |
| DEP-BR-095 | Late disposal notices | DEP-15.1 | 943 | DEP-BR-057 |
| DEP-BR-096 | Disposal of profiles not depreciated in the period | DEP-15.1 | 945 | DEP-18.2 |
| DEP-BR-097 | Low-value assets | DEP-16.1 | 1028 | DEP-7.2, DEP-18.2, DEP-19.1 |
| DEP-BR-098 | Low-value treatment decided at creation | DEP-16.1 | 1030 | DEP-18.1.1, DEP-18.2 |
| DEP-BR-099 | Postings of low-value assets | DEP-16.1 | 1032 |  |
| DEP-BR-100 | Fully depreciated assets | DEP-16.2 | 1057 |  |
| DEP-BR-101 | Zero depreciable base | DEP-16.3 | 1061 |  |
| DEP-BR-102 | Migrated profiles | DEP-16.4 | 1067 | DEP-BR-041 |
| DEP-BR-103 | In-service date after the current period | DEP-16.5 | 1073 |  |
| DEP-BR-104 | Order of events within a period | DEP-16.6 | 1077 |  |
| DEP-BR-105 | Asset depreciation inquiry | DEP-17.1 | 1083 |  |
| DEP-BR-106 | Run and posting inquiry | DEP-17.1 | 1085 |  |
| DEP-BR-107 | Balances by category and cost centre | DEP-17.1 | 1087 | DEP-BR-121 |
| DEP-BR-108 | Projection request and basis | DEP-17.2 | 1093 | DEP-BR-086, DEP-18.1.6, DEP-18.2 |
| DEP-BR-109 | Simulation of a change in estimate | DEP-17.2 | 1095 | DEP-3.2, DEP-BR-072, DEP-18.2 |
| DEP-BR-110 | Export | DEP-17.2 | 1097 | DEP-9.4 |
| DEP-BR-111 | Publication of events | DEP-18.3 | 1222-1238 |  |
| DEP-BR-112 | Events are facts | DEP-18.3 | 1240 |  |
| DEP-BR-113 | No change to asset master data | DEP-19.1 | 1259 |  |
| DEP-BR-114 | Idempotent processing of notices | DEP-19.1 | 1261 |  |
| DEP-BR-115 | Volumes | DEP-20 | 1283-1295 |  |
| DEP-BR-116 | Run window | DEP-20 | 1297 |  |
| DEP-BR-117 | Response times | DEP-20 | 1299 |  |
| DEP-BR-118 | Audit trail | DEP-20 | 1301 | DEP-3.2 |
| DEP-BR-119 | Retention | DEP-20 | 1303 | DEP-9.4, DEP-BR-102 |
| DEP-BR-120 | Restart and recovery | DEP-20 | 1305 | DEP-BR-044, DEP-18.2 |
| DEP-BR-121 | Reconciliation with the general ledger | DEP-20 | 1307 | DEP-BR-107 |
| DEP-BR-122 | Availability | DEP-20 | 1309 |  |
| DEP-BR-123 | Time and calendar | DEP-20 | 1311 |  |

## Examples

| Example | Title | Section | Lines |
| --- | --- | --- | --- |
| DEP-EX-01 | Straight-line without rounding differences | DEP-5.7 | 297-319 |
| DEP-EX-02 | Straight-line with rounding; the planned end period absorbs the difference | DEP-5.7 | 321-362 |
| DEP-EX-03 | Declining balance with switch to straight-line | DEP-5.7 | 368-391 |
| DEP-EX-04 | Declining balance, period by period in the first fiscal year | DEP-5.7 | 395-409 |
| DEP-EX-05 | First-year convention and the date of entry into service | DEP-6.2 | 442-458 |
| DEP-EX-06 | Residual value and depreciable base from the category parameters | DEP-7.3 | 504-514 |
| DEP-EX-07 | Late capitalisation and catch-up in the run | DEP-9.3 | 613-633 |
| DEP-EX-08 | Posting batch of a periodic run | DEP-10.3 | 722-745 |
| DEP-EX-09 | Change in estimate: useful life extended | DEP-11.2 | 780-803 |
| DEP-EX-10 | Change in estimate: residual value revised in the middle of a fiscal year | DEP-11.2 | 807-828 |
| DEP-EX-11 | Cost adjustment | DEP-12.2 | 852-880 |
| DEP-EX-12 | Full disposal | DEP-15.2 | 949-978 |
| DEP-EX-13 | Partial disposal | DEP-15.2 | 982-1015 |
| DEP-EX-14 | Low-value asset | DEP-16.1 | 1040-1051 |
| DEP-EX-15 | Projection by fiscal year | DEP-17.2 | 1103-1114 |

## User functions

| User function | Title | Section | Lines |
| --- | --- | --- | --- |
| DEP-UF-01 | View profiles, schedules and history | DEP-3.3 | 165 |
| DEP-UF-02 | Amend a profile before its first depreciation | DEP-3.3 | 166 |
| DEP-UF-03 | Resolve a pending or held profile | DEP-3.3 | 167 |
| DEP-UF-04 | Propose category parameters or account mapping | DEP-3.3 | 168 |
| DEP-UF-05 | Approve or reject category parameters or account mapping | DEP-3.3 | 169 |
| DEP-UF-06 | Propose a change in estimate, single or by selection | DEP-3.3 | 170 |
| DEP-UF-07 | Approve or reject a change in estimate | DEP-3.3 | 171 |
| DEP-UF-08 | Prepare, recalculate, discard or submit a run | DEP-3.3 | 172 |
| DEP-UF-09 | Release or return a run | DEP-3.3 | 173 |
| DEP-UF-10 | View runs, run reports and posting results | DEP-3.3 | 174 |
| DEP-UF-11 | Request and view projections; simulate a change in estimate | DEP-3.3 | 175 |
| DEP-UF-12 | View the audit trail and export results | DEP-3.3 | 176 |
