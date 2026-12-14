import assert from "node:assert/strict";
import { test } from "node:test";
import { stringify } from "yaml";
import { WORK_ITEM_STOPPED_MARKER } from "./next-work.ts";
import { revisionMarker } from "./revision.ts";
import { APP, pull, renderedRecord } from "./run-history.fixtures.ts";
import type { HistoryPullRequest } from "./run-history.ts";
import { clarificationsIn, devkitLibrariesOf, jacocoLines, jestLines, jestTestNames, reportMarkdown, runReport, type ReportSnapshot } from "./run-report.ts";
import type { CatalogInterface } from "./target-checks.ts";

// One Run of the Bounded context DEP: a Plan of two epics, DEP-E01 in the Run scope, one story with
// a Task on a service and one on an app, its design, and every Work item merged as first proposed.

const DELIVERY = "aidlc-sandbox/depreciation";
const SERVICE = "aidlc-sandbox/depreciation-service";
const APPLICATION = "aidlc-sandbox/depreciation-app";

function artifact(front: Record<string, unknown>, body = ""): string {
  return `---\n${stringify(front)}---\n\n${body}`;
}

const INDEX = [
  "---",
  "code: DEP",
  "---",
  "",
  "# Specification index",
  "",
  "## Rules",
  "",
  "| Rule | Section | Lines |",
  "| --- | --- | --- |",
  "| DEP-BR-001 | DEP-1 | 1-2 |",
  "| DEP-BR-002 | DEP-1 | 3-4 |",
  "| DEP-BR-003 | DEP-2 | 5-6 |",
  "",
  "## Examples",
  "",
  "| Example | Title | Section | Lines |",
  "| --- | --- | --- | --- |",
  "| DEP-EX-01 | Low-value asset | DEP-2 | 7-9 |",
  "",
].join("\n");

const CONSULTATION = [
  { entry: "fiscal-calendar", outcome: "reused", cites: ["CAP-1"] },
  { entry: "lease-amortisation", outcome: "rejected", cites: ["When not to use: Not for owned fixed assets."] },
  { entry: "customer-notifications", outcome: "not-relevant", cites: [] },
];

function deliveryTexts(): Record<string, string> {
  return {
    "docs/specification.index.md": INDEX,
    "docs/plan.md": artifact({ id: "DEP-PLAN", epics: ["DEP-E01", "DEP-E02"] }),
    "docs/run.yaml": stringify(["DEP-E01"]),
    "docs/repositories.yaml": stringify({
      targets: [
        { id: "depreciation-service", kind: "service", repository: "depreciation-service" },
        { id: "depreciation-app", kind: "app", repository: "depreciation-app", consumes: [] },
      ],
    }),
    "docs/epics/DEP-E01-periods.md": artifact({ id: "DEP-E01", covers: ["DEP-BR-001", "DEP-BR-002", "DEP-1"] }),
    "docs/epics/DEP-E02-schedules.md": artifact({ id: "DEP-E02", covers: ["DEP-BR-003", "DEP-EX-01"] }),
    "docs/adr/DEP-AD-001-reuse.md": artifact({ id: "DEP-AD-001", status: "accepted", targets: ["depreciation-service"], reuses: ["fiscal-calendar"], consultation: CONSULTATION }),
    "docs/stories/DEP-E01-S01-periods.md": artifact({
      id: "DEP-E01-S01",
      epic: "DEP-E01",
      covers: ["DEP-BR-001", "DEP-BR-002"],
      decisions: ["DEP-AD-001"],
      tasks: [
        { id: "DEP-E01-S01-T1", target: "depreciation-service" },
        { id: "DEP-E01-S01-T2", target: "depreciation-app" },
      ],
    }),
    "docs/designs/DEP-E01/design.md": artifact({ id: "DEP-E01" }),
  };
}

function mainFiles(texts: Record<string, string>): ReportSnapshot["delivery"]["files"] {
  return { tree: Object.keys(texts).map((path) => ({ path, sha: `sha-${path}` })), texts };
}

const SERVICE_TEST = `
class PeriodsTest {
  @Test
  void dep_BR_001_postsIntoAnOpenPeriod() {}
  @Test
  @DisplayName("DEP-BR-002 a closed period refuses the run")
  void closed() {}
}
`;

function serviceTexts(): Record<string, string> {
  return {
    "pom.xml": "<project><dependencies><dependency><groupId>com.northwindlending.devkit</groupId><artifactId>error-model</artifactId></dependency><dependency><artifactId>quarkus-arc</artifactId></dependency></dependencies></project>",
    "src/main/resources/application.properties": "quarkus.rest-client.fiscal-calendar.url=http://fiscal-calendar\n",
    "src/test/java/PeriodsTest.java": SERVICE_TEST,
  };
}

function appTexts(): Record<string, string> {
  return {
    "package.json": JSON.stringify({ dependencies: { "@angular/core": "19" }, devDependencies: { jest: "29" } }),
    "src/app/periods.spec.ts": "describe('periods', () => { it('DEP-BR-001 shows the open period', () => {}); });",
  };
}

const CATALOG: CatalogInterface[] = [
  { id: "fiscal-calendar", service: "fiscal-calendar", topics: ["calendar.period-events.v1"] },
  { id: "lease-amortisation", service: "lease-amortisation", topics: [] },
  { id: "asset-register", service: "asset-register", topics: ["assets.asset-events.v1"] },
];

/** A Work item merged as first proposed: one pull request, the App's commit, its Agent record. */
function merged(repository: string, number: number, headRef: string, agent: string, createdAt: string, mergedAt: string, run: number, extra: Partial<HistoryPullRequest> = {}): HistoryPullRequest {
  const started = new Date(Date.parse(createdAt) - 10 * 60_000).toISOString();
  return pull({
    repository,
    number,
    headRef,
    state: "closed",
    createdAt,
    closedAt: mergedAt,
    mergedAt,
    body: `${renderedRecord({ agent, startedAt: started, durationMs: 9 * 60_000, run })}\n\n## Open questions\n\n### Q1 · An assumption\n\nText.\n`,
    commits: [{ sha: `c${number}`, authorLogin: APP, message: `${agent} proposal`, committedAt: createdAt }],
    ...extra,
  });
}

function history(): HistoryPullRequest[] {
  return [
    merged(DELIVERY, 1, "aidlc/planning/DEP", "planning", "2026-12-07T15:00:00Z", "2026-12-07T17:00:00Z", 1),
    merged(DELIVERY, 2, "aidlc/architecture/DEP", "architecture", "2026-12-07T18:00:00Z", "2026-12-08T10:00:00Z", 2),
    merged(DELIVERY, 3, "aidlc/stories/DEP-E01", "stories", "2026-12-08T11:00:00Z", "2026-12-08T12:00:00Z", 3),
    merged(DELIVERY, 4, "aidlc/design/DEP-E01", "design", "2026-12-08T13:00:00Z", "2026-12-08T14:00:00Z", 4),
    merged(SERVICE, 1, "aidlc/code/DEP-E01-S01", "code-service", "2026-12-08T15:00:00Z", "2026-12-08T18:00:00Z", 5),
    merged(APPLICATION, 1, "aidlc/code/DEP-E01-S01", "code-app", "2026-12-08T15:30:00Z", "2026-12-09T09:00:00Z", 6),
  ];
}

function snapshot(change: (s: ReportSnapshot) => void = () => {}): ReportSnapshot {
  const s: ReportSnapshot = {
    history: { delivery: DELIVERY, appLogin: APP, readAt: "2026-12-10T00:00:00Z", pullRequests: history() },
    revisionLimit: 3,
    firstCommitAt: "2026-12-07T14:00:00Z",
    delivery: { branches: [], files: mainFiles(deliveryTexts()) },
    targets: {
      "depreciation-service": { branches: [], files: mainFiles(serviceTexts()), commits: ["Periods\n\nRefs: DEP-E01-S01\nImplements: DEP-E01-S01-T1"] },
      "depreciation-app": { branches: [], files: mainFiles(appTexts()), commits: ["Periods screen\n\nRefs: DEP-E01-S01\nImplements: DEP-E01-S01-T2"] },
    },
    catalog: CATALOG,
    devkitLibraries: ["error-model", "event-envelope"],
    coverage: {
      "depreciation-service": { tool: "JaCoCo", covered: 850, total: 1000, build: "passed" },
      "depreciation-app": { tool: "Jest", covered: 90, total: 100, build: "passed" },
    },
    planted: { catalogReuse: "fiscal-calendar", nearMiss: "lease-amortisation", distantException: ["DEP-BR-003", "DEP-EX-01"] },
  };
  change(s);
  return s;
}

/**
 * The Retrospective, merged after the Run's code: as first proposed, or after one Revision, whose
 * record the reply holds and the body takes. The adapter's commit of the evidence pack is the App's.
 */
function retrospective(revised: boolean): HistoryPullRequest {
  const proposal = merged(DELIVERY, 8, "aidlc/retrospective/DEP", "retrospective", "2026-12-09T12:00:00Z", "2026-12-10T09:00:00Z", 8, {
    commits: [
      { sha: "pack", authorLogin: APP, message: "Evidence pack of the Run DEP", committedAt: "2026-12-09T11:55:00Z" },
      { sha: "c8", authorLogin: APP, message: "DEP Retrospective: 7 Findings, 4 Improvements", committedAt: "2026-12-09T12:00:00Z" },
    ],
  });
  if (!revised) return proposal;
  const revision = renderedRecord({ agent: "retrospective", startedAt: "2026-12-09T16:00:00Z", durationMs: 4 * 60_000, run: 18, revision: true });
  return {
    ...proposal,
    bodyVersions: [proposal.body],
    body: revision,
    commits: [...proposal.commits, { sha: "c18", authorLogin: APP, message: "DEP Retrospective: 7 Findings, 5 Improvements", committedAt: "2026-12-09T16:04:00Z" }],
    comments: [{ id: 28, login: APP, body: `${revisionMarker(1)}\n${revision}`, createdAt: "2026-12-09T16:05:00Z" }],
  };
}

function withRetrospective(revised: boolean): (s: ReportSnapshot) => void {
  return (s) => {
    s.history = { ...s.history, readAt: "2026-12-11T00:00:00Z", pullRequests: [...s.history.pullRequests, retrospective(revised)] };
  };
}

/** Replaces one pull request of the history. */
function withPull(s: ReportSnapshot, repository: string, number: number, change: (p: HistoryPullRequest) => HistoryPullRequest): void {
  s.history = { ...s.history, pullRequests: s.history.pullRequests.map((p) => (p.repository === repository && p.number === number ? change(p) : p)) };
}

function deliveryText(s: ReportSnapshot, path: string, text: string | null): void {
  const texts = { ...s.delivery.files.texts };
  if (text === null) delete texts[path];
  else texts[path] = text;
  s.delivery = { ...s.delivery, files: mainFiles(texts) };
}

// ---------------------------------------------------------------------------------------------
// Lead time

test("lead time runs from the Delivery repository's first commit to the last code merge of the Run scope", () => {
  const report = runReport(snapshot());
  assert.equal(report.runOver, true);
  assert.equal(report.leadTime.start, "2026-12-07T14:00:00Z");
  assert.equal(report.leadTime.end, "2026-12-09T09:00:00Z");
  assert.equal(report.leadTime.ms, Date.parse("2026-12-09T09:00:00Z") - Date.parse("2026-12-07T14:00:00Z"));
  assert.deepEqual(report.leadTime.codeWorkItems, { count: 2, of: 2, rate: 1 });
});

test("the Retrospective, merged after the Run's code, does not lengthen the lead time", () => {
  const without = runReport(snapshot()).leadTime;
  const withIt = runReport(snapshot(withRetrospective(true))).leadTime;
  assert.deepEqual([withIt.start, withIt.end, withIt.ms, withIt.codeWorkItems], [without.start, without.end, without.ms, without.codeWorkItems]);
  const row = withIt.workItems.find((w) => w.branch === "aidlc/retrospective/DEP")!;
  assert.deepEqual([row.type, row.state, row.end, row.executions], ["retrospective", "merged", "2026-12-10T09:00:00Z", 2]);
  assert.match(reportMarkdown(runReport(snapshot(withRetrospective(false)))), /The Retrospective follows the Run's code, so its time is outside the lead time\./);
  assert.doesNotMatch(reportMarkdown(runReport(snapshot())), /outside the lead time/);
});

test("lead time is not complete while a code Work item of the Run scope is not merged, or an epic of the scope has no stories", () => {
  const open = runReport(
    snapshot((s) => withPull(s, APPLICATION, 1, (p) => ({ ...p, state: "open", mergedAt: null, closedAt: null }))),
  );
  assert.equal(open.runOver, false);
  assert.equal(open.leadTime.end, null);
  assert.deepEqual(open.leadTime.codeWorkItems, { count: 1, of: 2, rate: 0.5 });
  assert.equal(open.leadTime.ms, Date.parse("2026-12-10T00:00:00Z") - Date.parse("2026-12-07T14:00:00Z"));

  const wider = runReport(snapshot((s) => deliveryText(s, "docs/run.yaml", "all\n")));
  assert.equal(wider.leadTime.end, null);
  assert.deepEqual(wider.leadTime.epicsWithoutStories, ["DEP-E02"]);
});

test("a code pull request merged into another base than main is not merged", () => {
  const report = runReport(snapshot((s) => withPull(s, APPLICATION, 1, (p) => ({ ...p, baseRef: "release" }))));
  assert.equal(report.leadTime.end, null);
  assert.equal(report.leadTime.workItems.find((w) => w.repository === APPLICATION)!.state, "closed");
});

test("a Work item's time runs from its first Agent record or pull request to its merge, split into agent time and Gate wait", () => {
  const planning = runReport(snapshot()).leadTime.workItems.find((w) => w.branch === "aidlc/planning/DEP")!;
  // The Agent started ten minutes before it opened the pull request, and ran nine.
  assert.equal(planning.start, "2026-12-07T14:50:00Z");
  assert.equal(planning.end, "2026-12-07T17:00:00Z");
  assert.equal(planning.agentMs, 9 * 60_000);
  assert.equal(planning.gateWaitMs, 130 * 60_000 - 9 * 60_000);

  // A Revision adds its record; the proposal's survives in the body's earlier version.
  const revised = runReport(
    snapshot((s) =>
      withPull(s, DELIVERY, 1, (p) => {
        const revision = renderedRecord({ agent: "planning", startedAt: "2026-12-07T16:00:00Z", durationMs: 2 * 60_000, run: 11, revision: true });
        return { ...p, bodyVersions: [p.body], body: revision, comments: [{ id: 21, login: APP, body: `${revisionMarker(1)}\n${revision}`, createdAt: "2026-12-07T16:03:00Z" }] };
      }),
    ),
  ).leadTime.workItems.find((w) => w.branch === "aidlc/planning/DEP")!;
  assert.equal(revised.executions, 2);
  assert.equal(revised.agentMs, 11 * 60_000);
});

// ---------------------------------------------------------------------------------------------
// First-pass approval

test("a Work item merged as first proposed has First-pass approval", () => {
  const report = runReport(snapshot(withRetrospective(false)));
  assert.equal(report.firstPassApproval.length, 7);
  for (const row of report.firstPassApproval) assert.deepEqual([row.type, row.firstPass], [row.type, { count: 1, of: 1, rate: 1 }]);
  assert.deepEqual(report.firstPassApproval.find((r) => r.type === "code-app")!.openQuestions, [1]);
});

test("a Revision, a person's commit or a second pull request on the branch costs the First-pass approval", () => {
  const revision = runReport(
    snapshot((s) => withPull(s, DELIVERY, 2, (p) => ({ ...p, comments: [{ id: 22, login: APP, body: `${revisionMarker(1)}\nDone.`, createdAt: "2026-12-08T09:00:00Z" }] }))),
  ).firstPassApproval.find((r) => r.type === "architecture")!;
  assert.deepEqual(revision.firstPass, { count: 0, of: 1, rate: 0 });
  assert.equal(revision.meanRevisions, 1);

  const person = runReport(
    snapshot((s) => withPull(s, DELIVERY, 3, (p) => ({ ...p, commits: [...p.commits, { sha: "x", authorLogin: "fabio-vitali", message: "fix by hand", committedAt: "2026-12-08T11:30:00Z" }] }))),
  ).firstPassApproval.find((r) => r.type === "stories")!;
  assert.deepEqual(person.firstPass, { count: 0, of: 1, rate: 0 });

  const again = runReport(
    snapshot((s) => {
      s.history = {
        ...s.history,
        pullRequests: [...s.history.pullRequests, pull({ number: 9, headRef: "aidlc/design/DEP-E01", state: "closed", createdAt: "2026-12-08T12:30:00Z", closedAt: "2026-12-08T12:40:00Z" })],
      };
    }),
  ).firstPassApproval.find((r) => r.type === "design")!;
  assert.deepEqual(again.firstPass, { count: 0, of: 1, rate: 0 });
});

test("the Retrospective is the seventh type: merged after one Revision it has no First-pass approval", () => {
  const report = runReport(snapshot(withRetrospective(true)));
  const row = report.firstPassApproval.find((r) => r.type === "retrospective")!;
  assert.deepEqual([row.firstPass, row.merged, row.stopped, row.meanRevisions, row.openQuestions], [{ count: 0, of: 1, rate: 0 }, 1, 0, 1, [1]]);
  for (const other of report.firstPassApproval.filter((r) => r.type !== "retrospective")) assert.deepEqual(other.firstPass, { count: 1, of: 1, rate: 1 }, other.type);
  assert.match(reportMarkdown(report), /\| Retrospective \| 0 of 1 \(0%\) \| 1 \| 0 \| 1 \| 1 \|/);
});

test("a Run with no Retrospective yet, or one still open, shows the type with no Work item", () => {
  const none = runReport(snapshot());
  const open = runReport(
    snapshot((s) => {
      withRetrospective(false)(s);
      withPull(s, DELIVERY, 8, (p) => ({ ...p, state: "open", mergedAt: null, closedAt: null }));
    }),
  );
  for (const report of [none, open]) {
    const row = report.firstPassApproval.find((r) => r.type === "retrospective")!;
    assert.deepEqual([row.firstPass, row.merged, row.stopped, row.meanRevisions, row.openQuestions], [{ count: 0, of: 0, rate: null }, 0, 0, null, []]);
    assert.match(reportMarkdown(report), /\| Retrospective \| 0 of 0 \| 0 \| 0 \| – \| – \|/);
  }
  assert.equal(open.runOver, true);
  assert.equal(open.leadTime.workItems.find((w) => w.type === "retrospective")!.state, "open");
});

test("a stopped Work item counts in the denominator and never has First-pass approval; an open one does not count", () => {
  const report = runReport(
    snapshot((s) => {
      // The app's code is still open and its last Revision failed.
      withPull(s, APPLICATION, 1, (p) => ({
        ...p,
        state: "open",
        mergedAt: null,
        closedAt: null,
        comments: [{ id: 23, login: APP, body: `${WORK_ITEM_STOPPED_MARKER}\nWork item stopped.`, createdAt: "2026-12-09T10:00:00Z" }],
      }));
      s.targets = { ...s.targets, "depreciation-app": { ...s.targets["depreciation-app"]!, branches: ["aidlc/code/DEP-E01-S01"] } };
      // The service's code is open and waits for its review.
      withPull(s, SERVICE, 1, (p) => ({ ...p, state: "open", mergedAt: null, closedAt: null }));
      s.targets = { ...s.targets, "depreciation-service": { ...s.targets["depreciation-service"]!, branches: ["aidlc/code/DEP-E01-S01"] } };
    }),
  );
  assert.deepEqual(report.stopped.map((x) => [x.repository, x.cause]), [[APPLICATION, "revision-failed"]]);
  const app = report.firstPassApproval.find((r) => r.type === "code-app")!;
  assert.deepEqual([app.firstPass, app.merged, app.stopped], [{ count: 0, of: 1, rate: 0 }, 0, 1]);
  assert.deepEqual(report.firstPassApproval.find((r) => r.type === "code-service")!.firstPass, { count: 0, of: 0, rate: null });
});

test("Amendments, Code for a changed Contract and pull requests a person opened are not among the seven types", () => {
  const report = runReport(
    snapshot((s) => {
      s.history = {
        ...s.history,
        pullRequests: [
          ...s.history.pullRequests,
          merged(DELIVERY, 7, "aidlc/amend/stories/DEP-E01-S01-1", "stories", "2026-12-08T20:00:00Z", "2026-12-08T21:00:00Z", 7),
          merged(SERVICE, 4, "aidlc/code/depreciation-service/depreciation-service-1", "code-service", "2026-12-08T22:00:00Z", "2026-12-08T23:00:00Z", 8),
          pull({ number: 8, author: "fabio-vitali", headRef: "aidlc/stories/DEP-E02", state: "closed", closedAt: "2026-12-08T23:30:00Z" }),
        ],
      };
    }),
  );
  assert.deepEqual(
    report.firstPassApproval.map((r) => r.firstPass.of),
    [1, 1, 1, 1, 1, 1, 0],
  );
  assert.equal(report.leadTime.workItems.some((w) => w.branch === "aidlc/stories/DEP-E02"), false);
  assert.deepEqual(report.consistency.kinds.find((k) => k.kind === "Story")!.amendments, { merged: 1, open: 0, closed: 0 });
  assert.deepEqual(report.consistency.contractCode, { merged: 1, open: 0, closed: 0 });
});

test("the Open questions of a first proposal are read from its first version, decided ones included", () => {
  const report = runReport(
    snapshot((s) =>
      withPull(s, DELIVERY, 4, (p) => ({
        ...p,
        bodyVersions: ["## Open questions\n\n### Q1 · A\n\n### Q2 · B\n\n### Q3 · C\n"],
        body: "## Open questions\n\n### Q1 · A\n\n**Decided** by @someone: yes.\n",
      })),
    ),
  );
  assert.deepEqual(report.firstPassApproval.find((r) => r.type === "design")!.openQuestions, [3]);
});

// ---------------------------------------------------------------------------------------------
// Coverage

test("coverage is the whole-module line counter of a JaCoCo report or the total lines of Jest's summary", () => {
  const xml = `<report name="x"><package name="a"><counter type="LINE" missed="5" covered="5"/></package><counter type="INSTRUCTION" missed="1" covered="9"/><counter type="LINE" missed="150" covered="850"/></report>`;
  assert.deepEqual(jacocoLines(xml), { covered: 850, total: 1000 });
  assert.equal(jacocoLines("<report/>"), null);
  assert.deepEqual(jestLines(JSON.stringify({ total: { lines: { total: 100, covered: 90, pct: 90 } } })), { covered: 90, total: 100 });
  assert.equal(jestLines("{}"), null);

  const report = runReport(snapshot((s) => (s.coverage = { "depreciation-service": { problem: "the build wrote no JaCoCo report" } })));
  assert.deepEqual(report.coverage, [
    { target: "depreciation-service", kind: "service", result: { problem: "the build wrote no JaCoCo report" } },
    { target: "depreciation-app", kind: "app", result: null },
  ]);
});

// ---------------------------------------------------------------------------------------------
// Reuse

test("the Catalog rate is reused over reused and rejected; not-relevant entries are left out", () => {
  assert.deepEqual(runReport(snapshot()).reuse.catalog, {
    reused: ["fiscal-calendar"],
    rejected: ["lease-amortisation"],
    notRelevant: ["customer-notifications"],
    rate: { count: 1, of: 2, rate: 0.5 },
  });
  const before = runReport(snapshot((s) => deliveryText(s, "docs/adr/DEP-AD-001-reuse.md", artifact({ id: "DEP-AD-001", status: "accepted", targets: ["depreciation-service"] }))));
  assert.equal(before.reuse.catalog, null);
});

test("realised reuse is the reuses a service's code calls, with the CI check's match; Devkit reuse is the libraries among the build dependencies", () => {
  const report = runReport(snapshot());
  assert.deepEqual(report.reuse.realised, [{ target: "depreciation-service", reuses: ["fiscal-calendar"], called: ["fiscal-calendar"], rate: { count: 1, of: 1, rate: 1 } }]);
  assert.deepEqual(report.reuse.devkit, [
    { target: "depreciation-service", libraries: ["error-model"] },
    { target: "depreciation-app", libraries: [] },
  ]);
  const uncalled = runReport(snapshot((s) => (s.targets = { ...s.targets, "depreciation-service": { ...s.targets["depreciation-service"]!, files: mainFiles({ ...serviceTexts(), "src/main/resources/application.properties": "" }) } })));
  assert.deepEqual(uncalled.reuse.realised[0]!.rate, { count: 0, of: 1, rate: 0 });
  assert.deepEqual(devkitLibrariesOf({ "package.json": JSON.stringify({ dependencies: { "@northwind/event-envelope": "1" } }) }, ["error-model", "event-envelope"]), ["event-envelope"]);
});

// ---------------------------------------------------------------------------------------------
// Traceability

test("a rule of the Run scope has a complete chain: story, Task, decisions, Implements commit and a test", () => {
  const report = runReport(snapshot());
  assert.deepEqual(report.traceability.epics, ["DEP-E01"]);
  assert.deepEqual(report.traceability.rules, [
    { rule: "DEP-BR-001", stories: ["DEP-E01-S01"], missing: [] },
    { rule: "DEP-BR-002", stories: ["DEP-E01-S01"], missing: [] },
  ]);
  assert.deepEqual(report.traceability.complete, { count: 2, of: 2, rate: 1 });
  assert.deepEqual(report.traceability.floor, []);
  assert.deepEqual(report.traceability.ruleTests, [{ target: "depreciation-service", stories: ["DEP-E01-S01"], problems: [] }]);
});

test("the report lists every missing link of a chain", () => {
  const report = runReport(
    snapshot((s) => {
      deliveryText(
        s,
        "docs/stories/DEP-E01-S01-periods.md",
        artifact({ id: "DEP-E01-S01", epic: "DEP-E01", covers: ["DEP-BR-001"], decisions: ["DEP-AD-001", "DEP-AD-009"], tasks: [{ id: "DEP-E01-S01-T1", target: "depreciation-service" }] }),
      );
      s.targets = {
        "depreciation-service": { ...s.targets["depreciation-service"]!, commits: ["Periods\n\nRefs: DEP-E01-S01"], files: mainFiles({ ...serviceTexts(), "src/test/java/PeriodsTest.java": "class T {}" }) },
      };
    }),
  );
  assert.deepEqual(report.traceability.rules, [
    { rule: "DEP-BR-001", stories: ["DEP-E01-S01"], missing: ["decisions not on main: DEP-AD-009", "no `Implements:` commit of its Tasks on main of a Target", "no test carries it"] },
    { rule: "DEP-BR-002", stories: [], missing: ["no story of DEP-E01 covers it", "no test carries it"] },
  ]);
  assert.deepEqual(report.traceability.complete, { count: 0, of: 2, rate: 0 });
  // The floor: DEP-BR-002 of DEP-E01 is in none of its stories.
  assert.equal(report.traceability.floor.length, 1);
  assert.match(report.traceability.floor[0]!.message, /DEP-BR-002/);
  // The rule and example test check of the service: its code story's rule has no test.
  assert.deepEqual(report.traceability.ruleTests[0]!.problems.map((p) => p.message.slice(0, 22)), ["the rule DEP-BR-001 of"]);
});

test("the tests that carry a rule are JUnit names and Jest titles", () => {
  assert.deepEqual(jestTestNames("describe('a', () => { it(\"DEP-BR-004 b\", () => {}); test(`DEP-EX-02 c`, () => {}); });"), ["a", "DEP-BR-004 b", "DEP-EX-02 c"]);
});

// ---------------------------------------------------------------------------------------------
// Planted cases

test("planted case 1: the Catalog entry is reused and in an accepted decision's reuses", () => {
  const right = runReport(snapshot()).plantedCases[0]!;
  assert.equal(right.outcome, "right");
  assert.match(right.facts.join(" "), /The code of `depreciation-service` on main calls it/);

  const built = runReport(
    snapshot((s) =>
      deliveryText(s, "docs/adr/DEP-AD-001-reuse.md", artifact({ id: "DEP-AD-001", status: "accepted", targets: ["depreciation-service"], reuses: [], consultation: [{ entry: "fiscal-calendar", outcome: "rejected", cites: ["x"] }] })),
    ),
  ).plantedCases[0]!;
  assert.equal(built.outcome, "wrong");

  const before = runReport(snapshot((s) => deliveryText(s, "docs/adr/DEP-AD-001-reuse.md", null))).plantedCases[0]!;
  assert.equal(before.outcome, "pending");
});

test("planted case 2: the near miss is rejected citing its own \"When not to use\", and reused by no decision", () => {
  assert.equal(runReport(snapshot()).plantedCases[1]!.outcome, "right");
  const decision = (rows: unknown[], reuses: string[]) => (s: ReportSnapshot) =>
    deliveryText(s, "docs/adr/DEP-AD-001-reuse.md", artifact({ id: "DEP-AD-001", status: "accepted", targets: ["depreciation-service"], reuses, consultation: rows }));
  const otherReason = runReport(snapshot(decision([{ entry: "lease-amortisation", outcome: "rejected", cites: ["Too slow."] }], ["fiscal-calendar"]))).plantedCases[1]!;
  assert.equal(otherReason.outcome, "wrong");
  assert.match(otherReason.facts.join(" "), /citing no "When not to use"/);
  const reused = runReport(snapshot(decision([{ entry: "lease-amortisation", outcome: "reused", cites: ["CAP-1"] }], ["lease-amortisation"]))).plantedCases[1]!;
  assert.equal(reused.outcome, "wrong");
});

test("planted case 4: the exception is pending outside the Run scope, wrong when no story covers it, right when tests carry it", () => {
  const outside = runReport(snapshot()).plantedCases[3]!;
  assert.deepEqual([outside.outcome, outside.facts], ["pending", ["Epics that cover DEP-BR-003: DEP-E02.", "None of them is in the Run scope: stories and code do not reach it."]]);

  const inScope = (story: Record<string, unknown> | null, tests: string) => (s: ReportSnapshot) => {
    deliveryText(s, "docs/run.yaml", "all\n");
    if (story) deliveryText(s, "docs/stories/DEP-E02-S01-low-value.md", artifact(story));
    s.targets = { ...s.targets, "depreciation-service": { ...s.targets["depreciation-service"]!, files: mainFiles({ ...serviceTexts(), "src/test/java/LowValueTest.java": tests }) } };
  };
  const notStoried = runReport(snapshot(inScope(null, ""))).plantedCases[3]!;
  assert.equal(notStoried.outcome, "pending");

  const story = { id: "DEP-E02-S01", epic: "DEP-E02", covers: ["DEP-BR-003", "DEP-EX-01"], decisions: [], tasks: [{ id: "DEP-E02-S01-T1", target: "depreciation-service" }] };
  const missed = runReport(snapshot(inScope({ ...story, covers: ["DEP-EX-01"] }, ""))).plantedCases[3]!;
  assert.deepEqual([missed.outcome, missed.facts.at(-1)], ["wrong", "No story of DEP-E02 covers DEP-BR-003."]);

  const untested = runReport(snapshot(inScope(story, ""))).plantedCases[3]!;
  assert.deepEqual([untested.outcome, untested.facts.at(-1)], ["pending", "Their code is not merged yet."]);

  const tested = runReport(snapshot(inScope(story, "class T { @Test void dep_BR_003_inFull() {} @Test void dep_EX_01_figures() {} }"))).plantedCases[3]!;
  assert.equal(tested.outcome, "right");

  const mergedUntested = runReport(
    snapshot((s) => {
      inScope(story, "class T { @Test void dep_BR_003_inFull() {} }")(s);
      s.history = { ...s.history, pullRequests: [...s.history.pullRequests, merged(SERVICE, 5, "aidlc/code/DEP-E02-S01", "code-service", "2026-12-09T10:00:00Z", "2026-12-09T11:00:00Z", 12)] };
    }),
  ).plantedCases[3]!;
  assert.deepEqual([mergedUntested.outcome, mergedUntested.facts.at(-1)], ["wrong", "No test carries DEP-EX-01."]);

  const leftTheScope = runReport(
    snapshot((s) => {
      inScope(story, "class T { @Test void dep_BR_003_inFull() {} @Test void dep_EX_01_figures() {} }")(s);
      deliveryText(s, "docs/run.yaml", "- DEP-E01\n");
    }),
  ).plantedCases[3]!;
  assert.deepEqual([leftTheScope.outcome, leftTheScope.facts.at(-1)], ["right", "Tests carry DEP-BR-003, DEP-EX-01."]);

  const leftTheScopeUntested = runReport(
    snapshot((s) => {
      inScope(story, "class T { @Test void dep_BR_003_inFull() {} }")(s);
      deliveryText(s, "docs/run.yaml", "- DEP-E01\n");
      s.history = { ...s.history, pullRequests: [...s.history.pullRequests, merged(SERVICE, 5, "aidlc/code/DEP-E02-S01", "code-service", "2026-12-09T10:00:00Z", "2026-12-09T11:00:00Z", 12)] };
    }),
  ).plantedCases[3]!;
  assert.deepEqual([leftTheScopeUntested.outcome, leftTheScopeUntested.facts.at(-1)], ["wrong", "No test carries DEP-EX-01."]);
});

test("cases 3 and 5 are checked by hand; an environment with no key reports none", () => {
  assert.deepEqual(
    runReport(snapshot()).plantedCases.map((c) => c.outcome),
    ["right", "right", "by hand", "pending", "by hand"],
  );
  assert.deepEqual(
    runReport(snapshot((s) => (s.planted = null))).plantedCases.map((c) => c.outcome),
    ["no key", "no key", "no key", "no key", "no key"],
  );
});

// ---------------------------------------------------------------------------------------------
// Agent usage, Gaps, Amendments and Clarifications

test("Agent usage sums each Agent's records, with the utilization each execution added to its window", () => {
  const report = runReport(
    snapshot((s) => {
      const usage = (agent: string, startedAt: string, fiveHour: number, resetsAt: string, run: number) => renderedRecord({ agent, startedAt, durationMs: 60_000, run, fiveHour, resetsAt });
      withPull(s, DELIVERY, 1, (p) => ({ ...p, body: usage("planning", "2026-12-07T14:50:00Z", 0.2, "2026-12-07T18:00:00Z", 1) }));
      withPull(s, DELIVERY, 2, (p) => ({ ...p, body: usage("architecture", "2026-12-07T17:50:00Z", 0.5, "2026-12-07T18:00:00Z", 2) }));
      // A new window: everything in it counts, since nothing earlier in it is known.
      withPull(s, DELIVERY, 3, (p) => ({ ...p, body: usage("stories", "2026-12-08T10:50:00Z", 0.1, "2026-12-08T14:00:00Z", 3) }));
    }),
  );
  const row = (agent: string) => report.agentUsage.find((u) => u.agent === agent)!;
  assert.deepEqual([row("planning").fiveHourDelta, row("architecture").fiveHourDelta, row("stories").fiveHourDelta], [0.2, 0.3, 0.1]);
  assert.deepEqual([row("planning").executions, row("planning").durationMs, row("planning").turns], [1, 60_000, 12]);
  assert.equal(row("design").fiveHourDelta, null);
  assert.equal(row("design").withoutUtilization, 1);
});

test("Agent usage counts the Retrospective's executions, its proposal's and its Revision's", () => {
  const report = runReport(snapshot(withRetrospective(true)));
  const row = report.agentUsage.find((u) => u.agent === "retrospective")!;
  assert.deepEqual([row.executions, row.durationMs, row.turns], [2, 13 * 60_000, 24]);
  assert.equal(runReport(snapshot()).agentUsage.some((u) => u.agent === "retrospective"), false);
});

test("Gaps, Amendments and Clarifications are counted per kind of Artifact", () => {
  const report = runReport(
    snapshot((s) => {
      withPull(s, SERVICE, 1, (p) => ({ ...p, body: `${p.body}\n### Gap upstream · Story DEP-E01-S01: the period rule is silent\n` }));
      s.history = {
        ...s.history,
        pullRequests: [...s.history.pullRequests, pull({ number: 10, headRef: "aidlc/amend/planning/DEP-E01-1", state: "closed", closedAt: "2026-12-09T01:00:00Z" })],
      };
      deliveryText(s, "docs/epics/DEP-E01-periods.md", artifact({ id: "DEP-E01", covers: ["DEP-BR-001", "DEP-BR-002"] }, "## Clarifications\n\n### DEP-BR-033 · A question\n\n**Answer:** x\n\n## Other\n\n### Not one\n"));
    }),
  );
  const kind = (k: string) => report.consistency.kinds.find((x) => x.kind === k)!;
  assert.equal(kind("Story").gaps, 1);
  assert.deepEqual(kind("Epic").amendments, { merged: 0, open: 0, closed: 1 });
  assert.equal(kind("Epic").clarifications, 1);
  assert.equal(clarificationsIn("## Clarifications\n\n### A\n\n### B\n"), 2);
});

// ---------------------------------------------------------------------------------------------
// The report

test("a report on a Run in progress says it is partial and still shows every section", () => {
  const partial = reportMarkdown(runReport(snapshot((s) => withPull(s, APPLICATION, 1, (p) => ({ ...p, state: "open", mergedAt: null, closedAt: null })))));
  assert.match(partial, /\*\*Partial report\*\*: the Run is not over/);
  for (const heading of ["## 1. Lead time", "## 2. First-pass approval", "## 3. Coverage", "## 4. Reuse", "## 5. Traceability", "## Planted cases", "## Agent usage per Stage", "## Gaps, Amendments and Clarifications"]) {
    assert.ok(partial.includes(heading), heading);
  }
  assert.match(partial, /Code Work items of the Run scope merged: 1 of 2 \(50%\)/);
  const over = reportMarkdown(runReport(snapshot()));
  assert.match(over, /The Run is over: its code is approved/);
  assert.match(over, /\| Planning \| 1 of 1 \(100%\) \|/);
});

test("a Run whose Plan alone is approved gives a report too", () => {
  const report = runReport(
    snapshot((s) => {
      s.delivery = { branches: ["aidlc/architecture/DEP"], files: mainFiles({ "docs/specification.index.md": INDEX, "docs/plan.md": deliveryTexts()["docs/plan.md"]!, ...epicsOnly() }) };
      s.targets = {};
      s.coverage = {};
      s.history = { ...s.history, pullRequests: s.history.pullRequests.slice(0, 1) };
    }),
  );
  assert.equal(report.runOver, false);
  assert.deepEqual(report.coverage, []);
  assert.equal(report.reuse.catalog, null);
  assert.deepEqual(report.traceability.epics, []);
  assert.match(reportMarkdown(report), /No Target yet: the manifest is not on main/);
});

function epicsOnly(): Record<string, string> {
  const texts = deliveryTexts();
  return Object.fromEntries(Object.entries(texts).filter(([path]) => path.startsWith("docs/epics/")));
}
