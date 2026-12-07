import { test } from "node:test";
import assert from "node:assert/strict";
import { capabilitiesOf, checkCatalogConsultation, type CatalogEntry, type ConsultationSnapshot } from "./catalog-consultation.ts";
import type { Artifact } from "./coverage.ts";

// The synthetic Catalog at reference@v0.1.0, and the consultation ticket 10 expects of it.
const CATALOG: CatalogEntry[] = [
  { id: "asset-register", capabilities: ["CAP-1", "CAP-2", "CAP-3"] },
  { id: "customer-notifications", capabilities: ["CAP-1", "CAP-2"] },
  { id: "document-archive", capabilities: ["CAP-1"] },
  { id: "fiscal-calendar", capabilities: ["CAP-1", "CAP-2"] },
  { id: "lease-amortisation", capabilities: ["CAP-1", "CAP-2", "CAP-3"] },
  { id: "ledger-postings", capabilities: ["CAP-1", "CAP-2", "CAP-4"] },
];

type Row = { entry: string; outcome: string; cites?: unknown };
const CONSULTATION: Row[] = [
  { entry: "asset-register", outcome: "reused", cites: ["CAP-1", "CAP-3"] },
  { entry: "customer-notifications", outcome: "not-relevant" },
  { entry: "document-archive", outcome: "not-relevant", cites: [] },
  { entry: "fiscal-calendar", outcome: "reused", cites: ["CAP-2"] },
  { entry: "lease-amortisation", outcome: "rejected", cites: ["When not to use: Not for owned fixed assets."] },
  { entry: "ledger-postings", outcome: "reused", cites: ["CAP-4"] },
];

const decision = (n: string, frontMatter: Record<string, unknown>): Artifact => ({
  path: `docs/adr/DEP-AD-${n}-x.md`,
  frontMatter: { id: `DEP-AD-${n}`, status: "proposed", ...frontMatter },
});

function snapshot(rows: unknown = CONSULTATION, more: Artifact[] = []): ConsultationSnapshot {
  return {
    catalog: CATALOG,
    devkit: ["service-template"],
    decisions: [
      decision("001", { reuses: ["asset-register", "service-template"], consultation: rows }),
      decision("002", { reuses: ["fiscal-calendar", "ledger-postings"] }),
      decision("003", {}),
      ...more,
    ],
  };
}
const messages = (s: ConsultationSnapshot) => checkCatalogConsultation(s).map((p) => p.message);
const withRow = (entry: string, row: Partial<Row>): Row[] => CONSULTATION.map((r) => (r.entry === entry ? { ...r, ...row } : r));

test("the expected consultation of the synthetic Catalog passes", () => {
  assert.deepEqual(checkCatalogConsultation(snapshot()), []);
});

test("no decision carrying `consultation` fails", () => {
  const s = snapshot();
  s.decisions = s.decisions.map((d) => ({ ...d, frontMatter: Object.fromEntries(Object.entries(d.frontMatter!).filter(([k]) => k !== "consultation")) }));
  assert.deepEqual(checkCatalogConsultation(s), [
    { path: "docs/adr", message: "no architecture decision carries the Catalog consultation (`consultation`)" },
  ]);
});

test("two decisions carrying `consultation` fail, each named", () => {
  const problems = checkCatalogConsultation(snapshot(CONSULTATION, [decision("004", { consultation: CONSULTATION })]));
  assert.deepEqual(problems.map((p) => p.path), ["docs/adr/DEP-AD-001-x.md", "docs/adr/DEP-AD-004-x.md"]);
  assert.equal(problems[0]!.message, "carries `consultation`, and so does DEP-AD-004: exactly one decision may");
});

test("rows must equal the Catalog entries: a missing entry, an unknown one and a duplicate are reported", () => {
  const rows = [
    ...CONSULTATION.filter((r) => r.entry !== "document-archive"),
    { entry: "payments-hub", outcome: "not-relevant" },
    { entry: "customer-notifications", outcome: "not-relevant" },
  ];
  assert.deepEqual(messages(snapshot(rows)), [
    "payments-hub is not an entry of the Catalog at the pinned tag",
    "customer-notifications has more than one row",
    "document-archive is a Catalog entry with no row in the consultation",
  ]);
});

test("an outcome outside reused, rejected and not-relevant is reported", () => {
  assert.deepEqual(messages(snapshot(withRow("document-archive", { outcome: "ignored" }))), [
    'document-archive has outcome "ignored"; it must be one of reused, rejected, not-relevant',
    "document-archive is a Catalog entry with no row in the consultation",
  ]);
});

test("a reused row must cite a capability", () => {
  assert.deepEqual(messages(snapshot(withRow("fiscal-calendar", { cites: [] }))), ["fiscal-calendar is reused without citing a capability"]);
});

test("a reused row citing something other than a capability, or a capability the entry lacks, is reported", () => {
  assert.deepEqual(messages(snapshot(withRow("fiscal-calendar", { cites: ["When to use: always", "CAP-9", "CAP-2"] }))), [
    'fiscal-calendar is reused citing "When to use: always", which is not a capability (CAP-n)',
    "fiscal-calendar is reused citing CAP-9, which its capabilities do not define",
  ]);
});

test("a rejected row must cite a reason", () => {
  assert.deepEqual(messages(snapshot(withRow("lease-amortisation", { cites: undefined }))), ["lease-amortisation is rejected without citing a reason"]);
  assert.deepEqual(messages(snapshot(withRow("lease-amortisation", { cites: " " }))), ["lease-amortisation is rejected without citing a reason"]);
});

test("a not-relevant row needs no citation, and a single string counts as one citation", () => {
  assert.deepEqual(messages(snapshot(withRow("customer-notifications", { cites: undefined }))), []);
  assert.deepEqual(messages(snapshot(withRow("ledger-postings", { cites: "CAP-1" }))), []);
});

test("malformed `cites` and `consultation` are reported", () => {
  assert.deepEqual(messages(snapshot(withRow("ledger-postings", { cites: [4] }))), ["ledger-postings: `cites` is not a list of citations"]);
  assert.deepEqual(messages(snapshot({ "asset-register": "reused" })), ["`consultation` is not a list of `entry`, `outcome` and `cites`"]);
});

test("a reused entry in no decision's reuses is reported", () => {
  assert.deepEqual(messages(snapshot(withRow("document-archive", { outcome: "reused", cites: ["CAP-1"] }))), [
    "document-archive is reused but in no decision's `reuses`",
  ]);
});

test("a Catalog entry in some decision's reuses whose outcome is not reused is reported", () => {
  const s = snapshot();
  s.decisions = [...s.decisions, decision("004", { reuses: ["lease-amortisation"] })];
  assert.deepEqual(messages(s), ["lease-amortisation is in the `reuses` of DEP-AD-004 but its outcome is rejected, not reused"]);
});

test("reuses naming neither a Catalog nor a Devkit entry is reported; Devkit entries are not consulted", () => {
  const s = snapshot();
  s.decisions = [...s.decisions, decision("004", { reuses: ["service-template", "asset-registry"] })];
  assert.deepEqual(checkCatalogConsultation(s), [
    { path: "docs/adr/DEP-AD-004-x.md", message: "`reuses` names asset-registry, which is neither in the Catalog nor in the Devkit" },
  ]);
});

test("capabilitiesOf reads the bold CAP-n list items of a capabilities.md", () => {
  const text = [
    "## 3. Capabilities",
    "",
    "- **CAP-1 Generate a schedule.** From the cost.",
    "- **CAP-2 Period rounding.** Half-up,",
    "  as CAP-1 says.",
    "",
    "## 5. When not to use",
    "",
    "- **Not for owned fixed assets.** See CAP-3.",
  ].join("\n");
  assert.deepEqual(capabilitiesOf(text), ["CAP-1", "CAP-2"]);
});
