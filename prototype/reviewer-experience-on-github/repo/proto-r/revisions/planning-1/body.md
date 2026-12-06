<sub>PROTOTYPE · combined body, rewritten by Revision 1.</sub>

**Planning** · Run `DEP` (Depreciation) · by the `planning` Agent · owners **Product Manager** and **Functional Expert**, who decides in Jira on [AIDLC-41](https://aidlc-sandbox.atlassian.net/browse/AIDLC-41) and appears here as **aidlc-proxy-reviewer**

> [!NOTE]
> **No Open questions left.** Revision 1 (see its comment below) applied the Product Manager's answers. Approvals given before it were dismissed.

### A1 · Where do low-value assets go?
**Decided** by @fabio-vitali (Product Manager): as assumed, in DEP-E01.

### A2 · Are stored projections planned?
**Decided** by @fabio-vitali (Product Manager): not in this plan; Controlling needs them at year end, not before DEP-E05 is live. Recorded in `docs/plan.md` and DEP-E05.

## What each owner checks

| Role | Checks |
| --- | --- |
| **Product Manager** | The order of the epics; each one usable on its own; nothing that section 1.3 of the specification puts out of scope |
| **Functional Expert** | Every rule in the epic you would look for it in; the acceptance examples are the specification's |

## What is proposed

A plan and five epics, in order of use. All 123 rules are covered: 121 by one epic, 2 by two.

| Artifact | What it says | Covers | Open questions |
| --- | --- | --- | --- |
| [Plan]({{BLOB:docs/plan.md}}) | The five epics, their order, coverage of every rule | 123 rules | |
| [DEP-E01]({{BLOB:docs/epics/DEP-E01.md}}) Depreciation profile and methods | Profiles from Asset Register notices, methods, schedule | DEP-BR-005 to 030, 101, 102 | A1 decided |
| [DEP-E02]({{BLOB:docs/epics/DEP-E02.md}}) Category parameters and fiscal periods | Versioned parameters and account mapping, fiscal periods | DEP-BR-031 to 045 | |
| [DEP-E03]({{BLOB:docs/epics/DEP-E03.md}}) Periodic depreciation run | The run, released with four eyes | DEP-BR-046 to 056 | |
| [DEP-E04]({{BLOB:docs/epics/DEP-E04.md}}) Postings to the general ledger | Posting batches and reconciliation, no screens | DEP-BR-057 to 068 | |
| [DEP-E05]({{BLOB:docs/epics/DEP-E05.md}}) Changes during an asset's life | Changes in estimate, adjustments, transfers, disposal | DEP-BR-069 to 123 | A2 decided |

<details><summary><b>How your review reaches the Agent</b></summary>

- **Request changes** starts one Revision. The Agent reads the review's own text and every line comment of that review.
- One point per comment, on the line it is about. Say what you want, not only what is wrong.
- **Approve** when nothing is left to change. An Open question you do not answer stays as assumed.
- A **Comment** review, or a comment outside a review, starts nothing. The next Revision reads it.
- Each Revision replies with a comment that says what changed. Its commit dismisses earlier approvals.
</details>

{{AGENT_RECORD}}
