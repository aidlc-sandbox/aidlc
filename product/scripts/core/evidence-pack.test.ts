import assert from "node:assert/strict";
import { test } from "node:test";
import { stringify } from "yaml";
import { CHECKS_MARKER, redDraftComment } from "./code-work.ts";
import { appliedImprovements, evidencePack, evidenceSummary, improvementTrailers, type EvidenceEvent, type RepositoryHistory } from "./evidence-pack.ts";
import { answersMarker } from "./gaps.ts";
import { revisionMarker } from "./revision.ts";
import { APP, pull, renderedRecord } from "./run-history.fixtures.ts";
import type { HistoryPullRequest } from "./run-history.ts";
import { runReport, type ReportSnapshot } from "./run-report.ts";
import { workItemStopped } from "./work-item-stopped.ts";

// One Run of the Bounded context DEP with every kind of friction: a Gap in the Architecture
// proposal, taken by an Amendment of the epic that adds a Clarification; a review that requests
// changes, answered by a Revision; a Stories pull request closed without a merge and opened
// again, with a person's commit; a Design whose Revision stopped; a red draft of code whose
// execution was refused a tool; and a claim with no pull request.

const DELIVERY = "aidlc-sandbox/depreciation";
const SERVICE = "aidlc-sandbox/depreciation-service";
const PERSON = "fabio-vitali";

function artifact(front: Record<string, unknown>, body = ""): string {
  return `---\n${stringify(front)}---\n\n${body}`;
}

const CLARIFICATION = [
  "## Clarifications",
  "",
  "### DEP-BR-002 · Which calendar closes a period",
  "",
  "**Answer:** the fiscal calendar.",
  `**Asked in:** [${DELIVERY}#2](https://github.com/${DELIVERY}/pull/2) · Amendment #3`,
  "",
  "### DEP-BR-001 · Another question",
  "",
  "**Answer:** something else.",
  `**Asked in:** [${DELIVERY}#9](https://github.com/${DELIVERY}/pull/9)`,
].join("\n");

function deliveryTexts(): Record<string, string> {
  return {
    "docs/specification.index.md": artifact({ code: "DEP" }),
    "docs/plan.md": artifact({ id: "DEP-PLAN", epics: ["DEP-E01", "DEP-E02"] }),
    "docs/run.yaml": stringify(["DEP-E01"]),
    "docs/repositories.yaml": stringify({ targets: [{ id: "depreciation-service", kind: "service", repository: "depreciation-service" }] }),
    "docs/epics/DEP-E01-periods.md": artifact({ id: "DEP-E01", covers: ["DEP-BR-001", "DEP-BR-002"] }, CLARIFICATION),
    "docs/epics/DEP-E02-schedules.md": artifact({ id: "DEP-E02", covers: [] }),
    "docs/stories/DEP-E01-S01-periods.md": artifact({ id: "DEP-E01-S01", epic: "DEP-E01", tasks: [{ id: "DEP-E01-S01-T1", target: "depreciation-service" }] }),
  };
}

function mainFiles(texts: Record<string, string>): ReportSnapshot["delivery"]["files"] {
  return { tree: Object.keys(texts).map((path) => ({ path, sha: `sha-${path}` })), texts };
}

function record(agent: string, startedAt: string, run: number, productSha: string, extra: Partial<Parameters<typeof renderedRecord>[0]> = {}): string {
  return renderedRecord({ agent, startedAt, durationMs: 5 * 60_000, run, productSha, ...extra });
}

const GAP_BODY = (rec: string) =>
  `# DEP architecture\n\n## Open questions\n\n### Gap upstream · Epic DEP-E01: the epic does not say which calendar closes a period\n\nThe specification leaves it open.\n\n### Q1 · Event names\n\nAssumed past tense.\n\n## What is proposed\n\nText.\n\n${rec}`;

function history(): HistoryPullRequest[] {
  const architectureProposal = record("architecture", "2026-12-07T17:50:00Z", 2, "bbbbbbb0000");
  const architectureRevision = record("architecture", "2026-12-08T08:00:00Z", 22, "ccccccc0000", { revision: true });
  return [
    pull({
      number: 1,
      headRef: "aidlc/planning/DEP",
      state: "closed",
      createdAt: "2026-12-07T15:00:00Z",
      closedAt: "2026-12-07T17:00:00Z",
      mergedAt: "2026-12-07T17:00:00Z",
      body: `# DEP Plan\n\n${record("planning", "2026-12-07T14:50:00Z", 1, "aaaaaaa0000")}`,
      commits: [{ sha: "p1", authorLogin: APP, message: "Plan", committedAt: "2026-12-07T15:00:00Z" }],
    }),
    pull({
      number: 2,
      url: `https://github.com/${DELIVERY}/pull/2`,
      headRef: "aidlc/architecture/DEP",
      state: "closed",
      createdAt: "2026-12-07T18:00:00Z",
      closedAt: "2026-12-08T10:00:00Z",
      mergedAt: "2026-12-08T10:00:00Z",
      // The proposal reported the Gap; the Revision's body, after the Amendment, marks it answered.
      bodyVersions: [GAP_BODY(architectureProposal)],
      body: GAP_BODY(architectureRevision).replace("The specification leaves it open.", "The specification leaves it open.\n\n**Answered** by #3."),
      reviews: [
        { id: 501, login: PERSON, state: "CHANGES_REQUESTED", body: "Name the events in the past tense.", submittedAt: "2026-12-07T19:00:00Z" },
        { id: 502, login: PERSON, state: "APPROVED", body: "", submittedAt: "2026-12-08T09:30:00Z" },
      ],
      lineComments: [
        { reviewId: 501, login: PERSON, path: "docs/adr/DEP-AD-001.md", line: 12, body: "Here.", createdAt: "2026-12-07T19:00:00Z" },
        { reviewId: 502, login: PERSON, path: "docs/adr/DEP-AD-001.md", line: 3, body: "Fine.", createdAt: "2026-12-08T09:30:00Z" },
      ],
      comments: [
        {
          id: 601,
          login: APP,
          createdAt: "2026-12-08T08:05:00Z",
          body: [
            "### Revision 1 of 3 · for the review of @fabio-vitali as Architect",
            "",
            `#### @fabio-vitali as Architect · [Changes requested](https://github.com/${DELIVERY}/pull/2#pullrequestreview-501)`,
            "",
            "| You asked | Done | Where |",
            "| --- | --- | --- |",
            "| Past tense | Renamed | [adr](x) |",
            "",
            "**Not changed:** nothing.",
            "",
            architectureRevision,
            revisionMarker(1),
          ].join("\n"),
        },
      ],
      commits: [
        { sha: "a1", authorLogin: APP, message: "Architecture", committedAt: "2026-12-07T18:00:00Z" },
        { sha: "a2", authorLogin: APP, message: "Revision 1", committedAt: "2026-12-08T08:04:00Z" },
      ],
    }),
    pull({
      number: 3,
      url: `https://github.com/${DELIVERY}/pull/3`,
      headRef: "aidlc/amend/planning/DEP-E01-1",
      state: "closed",
      createdAt: "2026-12-07T20:00:00Z",
      closedAt: "2026-12-07T21:00:00Z",
      mergedAt: "2026-12-07T21:00:00Z",
      body: [
        "# Amend DEP-E01",
        "",
        "## Gaps answered",
        "",
        "| Gap | Asked in | Done | Where |",
        "| --- | --- | --- | --- |",
        `| Which calendar | ${DELIVERY}#2 | Added a Clarification | [epic](x) |`,
        "",
        record("planning", "2026-12-07T19:50:00Z", 3, "bbbbbbb0000"),
        answersMarker([{ repository: DELIVERY, number: 2 }]),
      ].join("\n"),
      commits: [{ sha: "m1", authorLogin: APP, message: "Amend", committedAt: "2026-12-07T20:00:00Z" }],
    }),
    pull({
      number: 4,
      url: `https://github.com/${DELIVERY}/pull/4`,
      title: "DEP-E01 stories, first try",
      headRef: "aidlc/stories/DEP-E01",
      state: "closed",
      createdAt: "2026-12-08T11:00:00Z",
      closedAt: "2026-12-08T11:30:00Z",
      body: `# Stories\n\n${record("stories", "2026-12-08T10:50:00Z", 4, "ccccccc0000")}`,
      commits: [{ sha: "s1", authorLogin: APP, message: "Stories", committedAt: "2026-12-08T11:00:00Z" }],
    }),
    pull({
      number: 5,
      url: `https://github.com/${DELIVERY}/pull/5`,
      headRef: "aidlc/stories/DEP-E01",
      state: "closed",
      createdAt: "2026-12-08T12:00:00Z",
      closedAt: "2026-12-08T13:00:00Z",
      mergedAt: "2026-12-08T13:00:00Z",
      body: `# Stories\n\n## Open questions\n\n### Q1 · Story size\n\n**Decided** by @fabio-vitali.\n\n### Q2 · Order\n\nOpen.\n\n${record("stories", "2026-12-08T11:50:00Z", 5, "ccccccc0000")}`,
      commits: [
        { sha: "s2", authorLogin: APP, message: "Stories", committedAt: "2026-12-08T12:00:00Z" },
        { sha: "s3", authorLogin: PERSON, message: "Fix a typo by hand\n\nLong text.", committedAt: "2026-12-08T12:30:00Z" },
      ],
    }),
    pull({
      number: 6,
      url: `https://github.com/${DELIVERY}/pull/6`,
      headRef: "aidlc/design/DEP-E01",
      state: "open",
      createdAt: "2026-12-08T14:00:00Z",
      body: `# Design\n\n${record("design", "2026-12-08T13:50:00Z", 6, "ccccccc0000")}`,
      reviews: [{ id: 503, login: PERSON, state: "CHANGES_REQUESTED", body: "Show the empty state.", submittedAt: "2026-12-08T15:00:00Z" }],
      comments: [
        {
          id: 602,
          login: APP,
          createdAt: "2026-12-08T15:10:00Z",
          body: workItemStopped({
            repository: DELIVERY,
            branch: "aidlc/design/DEP-E01",
            pullRequest: 6,
            cause: "the agent job failed: the Agent ended `error_max_turns`",
            rerun: true,
            run: { url: `https://github.com/${DELIVERY}/actions/runs/66`, attempt: 1 },
            productSha: "ddddddd0000",
          }),
        },
      ],
      commits: [{ sha: "d1", authorLogin: APP, message: "Design", committedAt: "2026-12-08T14:00:00Z" }],
    }),
    pull({
      repository: SERVICE,
      number: 1,
      url: `https://github.com/${SERVICE}/pull/1`,
      headRef: "aidlc/code/DEP-E01-S01",
      state: "open",
      draft: true,
      createdAt: "2026-12-08T16:00:00Z",
      body: `# Code\n\n${record("code-service", "2026-12-08T15:40:00Z", 7, "eeeeeee0000", { denials: [{ tool: "Bash", input: "curl https://example.com" }] })}`,
      comments: [
        {
          id: 603,
          login: APP,
          createdAt: "2026-12-08T16:20:00Z",
          body: redDraftComment({
            story: "DEP-E01-S01",
            code: "DEP",
            failed: [
              { check: "rule-tests", skipped: false, failedNeeds: [], output: "::error::DEP-BR-001 has no test" },
              { check: "devkit", skipped: false, failedNeeds: [], output: null },
            ],
            runUrl: `https://github.com/${SERVICE}/actions/runs/77`,
            commit: "f00dfeed00",
          }),
        },
        {
          id: 604,
          login: APP,
          createdAt: "2026-12-08T16:40:00Z",
          body: redDraftComment({
            story: "DEP-E01-S01",
            code: "DEP",
            failed: [{ check: "operations", skipped: true, failedNeeds: [], output: null }],
            runUrl: `https://github.com/${SERVICE}/actions/runs/78`,
            commit: "ba5eba1100",
          }),
        },
      ],
      commits: [{ sha: "c1", authorLogin: APP, message: "Code", committedAt: "2026-12-08T16:00:00Z" }],
    }),
    // A person's own pull request on a branch no Agent worked on is not a Work item.
    pull({
      number: 13,
      author: PERSON,
      headRef: "aidlc/stories/DEP-E09",
      state: "closed",
      createdAt: "2026-12-09T08:00:00Z",
      closedAt: "2026-12-09T08:05:00Z",
      commits: [{ sha: "x1", authorLogin: PERSON, message: "Probe", committedAt: "2026-12-09T08:00:00Z" }],
    }),
  ];
}

function snapshot(change: (s: ReportSnapshot) => void = () => {}): ReportSnapshot {
  const s: ReportSnapshot = {
    history: { delivery: DELIVERY, appLogin: APP, readAt: "2026-12-10T00:00:00Z", pullRequests: history() },
    revisionLimit: 3,
    firstCommitAt: "2026-12-07T14:00:00Z",
    // The branches that exist: the design's open pull request, and a claim of DEP-E02's stories with none.
    delivery: { branches: ["aidlc/design/DEP-E01", "aidlc/stories/DEP-E02"], files: mainFiles(deliveryTexts()) },
    targets: { "depreciation-service": { branches: ["aidlc/code/DEP-E01-S01"], files: mainFiles({}), commits: [] } },
    catalog: [],
    devkitLibraries: [],
    coverage: {},
    planted: null,
  };
  change(s);
  return s;
}

const HISTORIES: RepositoryHistory[] = [];

function eventOf<K extends EvidenceEvent["kind"]>(events: readonly EvidenceEvent[], id: string, kind: K): Extract<EvidenceEvent, { kind: K }> {
  const found = events.find((e) => e.id === id);
  assert.ok(found, `no event ${id} among ${events.map((e) => e.id).join(", ")}`);
  assert.equal(found.kind, kind);
  return found as Extract<EvidenceEvent, { kind: K }>;
}

// ---------------------------------------------------------------------------------------------
// One case per kind of event

test("a review that requests changes is an event, with its text and its own line comments", () => {
  const event = eventOf(evidencePack(snapshot(), HISTORIES).events, "review:501", "changes-requested");
  assert.deepEqual(
    { ...event, context: undefined },
    {
      id: "review:501",
      kind: "changes-requested",
      repository: DELIVERY,
      workItem: "aidlc/architecture/DEP",
      pullRequest: 2,
      stage: "architecture",
      at: "2026-12-07T19:00:00Z",
      productSha: "bbbbbbb",
      execution: { repository: DELIVERY, run: "2", attempt: 2, artifact: "transcript-architecture-2", startedAt: "2026-12-07T17:50:00Z" },
      url: `https://github.com/${DELIVERY}/pull/2#pullrequestreview-501`,
      reviewer: PERSON,
      body: "Name the events in the past tense.",
      lineComments: [{ path: "docs/adr/DEP-AD-001.md", line: 12, body: "Here." }],
      context: undefined,
    },
  );
});

test("an approval or a comment review is no event", () => {
  const ids = evidencePack(snapshot(), HISTORIES).events.map((e) => e.id);
  assert.ok(!ids.includes("review:502"));
});

test("a Gap is an event, read from the body version that first reports it, with its section", () => {
  const event = eventOf(evidencePack(snapshot(), HISTORIES).events, `gap:${DELIVERY}#2:planning:DEP-E01`, "gap");
  assert.equal(event.gap, "Epic");
  assert.equal(event.artifact, "DEP-E01");
  assert.equal(event.at, "2026-12-07T17:50:00Z");
  assert.equal(event.productSha, "bbbbbbb");
  assert.equal(event.stage, "architecture");
  assert.match(event.text, /^### Gap upstream · Epic DEP-E01: the epic does not say/);
  assert.doesNotMatch(event.text, /Answered/);
});

test("a Gap that a Revision removed from the body is still an event", () => {
  const pack = evidencePack(
    snapshot((s) => {
      s.history = { ...s.history, pullRequests: s.history.pullRequests.map((p) => (p.number === 2 && p.repository === DELIVERY ? { ...p, body: "# DEP architecture\n\nNo questions." } : p)) };
    }),
    HISTORIES,
  );
  eventOf(pack.events, `gap:${DELIVERY}#2:planning:DEP-E01`, "gap");
});

test("a Work item stopped is an event with the cause its comment states and the product SHA it names", () => {
  const event = eventOf(evidencePack(snapshot(), HISTORIES).events, "stopped:602", "stopped");
  assert.equal(event.cause, "the agent job failed: the Agent ended `error_max_turns`");
  assert.equal(event.productSha, "ddddddd");
  assert.equal(event.url, `https://github.com/${DELIVERY}/pull/6#issuecomment-602`);
  assert.equal(event.stage, "design");
});

test("each event names the execution it follows, whose transcript may explain it", () => {
  const events = evidencePack(snapshot(), HISTORIES).events;
  const execution = (id: string) => events.find((e) => e.id === id)?.execution;
  // A review: the latest execution of its Work item that started before it.
  assert.deepEqual(execution("review:501"), { repository: DELIVERY, run: "2", attempt: 2, artifact: "transcript-architecture-2", startedAt: "2026-12-07T17:50:00Z" });
  // A stop: the run and the attempt its comment names; the run holds the artifact.
  assert.deepEqual(execution("stopped:602"), { repository: DELIVERY, run: "66", attempt: 1, artifact: null, startedAt: null });
  // Denials: the execution's own, in the repository whose stub ran it.
  assert.deepEqual(execution("denials:7/transcript-code-service-7"), { repository: DELIVERY, run: "7", attempt: 7, artifact: "transcript-code-service-7", startedAt: "2026-12-08T15:40:00Z" });
  // A Gap: the execution whose body first reported it.
  assert.equal(execution(`gap:${DELIVERY}#2:planning:DEP-E01`)?.artifact, "transcript-architecture-2");
  // A claim with no pull request has no Agent record.
  assert.equal(execution(`stopped:${DELIVERY}:aidlc/stories/DEP-E02`), null);
  // The `evidence` dispatch's pack marks no transcript.
  assert.ok(events.every((e) => e.transcript === undefined));
});

test("a claim with no pull request is a stopped Work item, keyed by its branch", () => {
  const event = eventOf(evidencePack(snapshot(), HISTORIES).events, `stopped:${DELIVERY}:aidlc/stories/DEP-E02`, "stopped");
  assert.equal(event.pullRequest, null);
  assert.equal(event.url, `https://github.com/${DELIVERY}/tree/aidlc/stories/DEP-E02`);
  assert.match(event.cause, /no pull request is open/);
});

test("a red draft is an event with the failed checks its comment names", () => {
  const event = eventOf(evidencePack(snapshot(), HISTORIES).events, "red-draft:603", "red-draft");
  assert.deepEqual(event.checks, ["rule-tests", "devkit"]);
  assert.equal(event.commit, "f00dfee");
  assert.equal(event.repository, SERVICE);
  assert.equal(event.productSha, "eeeeeee");
  assert.equal(event.stage, "code");
});

test("a red draft whose one check was skipped names that check and its commit", () => {
  const event = eventOf(evidencePack(snapshot(), HISTORIES).events, "red-draft:604", "red-draft");
  assert.deepEqual(event.checks, ["operations"]);
  assert.equal(event.commit, "ba5eba1");
});

test("an execution refused a tool is one event, with its denials and the link of its run", () => {
  const events = evidencePack(snapshot(), HISTORIES).events.filter((e) => e.kind === "permission-denials");
  assert.equal(events.length, 1);
  const event = eventOf(events, "denials:7/transcript-code-service-7", "permission-denials");
  assert.deepEqual(event.denials, ["Bash(curl https://example.com)"]);
  assert.equal(event.agent, "code-service");
  assert.equal(event.productSha, "eeeeeee");
  assert.equal(event.url, "https://github.com/aidlc-sandbox/depreciation/actions/runs/7");
});

test("a commit a person pushed onto a Work item's branch is an event; the agent App's are not", () => {
  const pack = evidencePack(snapshot(), HISTORIES);
  const event = eventOf(pack.events, "commit:s3", "person-commit");
  assert.equal(event.author, PERSON);
  assert.equal(event.productSha, "ccccccc");
  assert.equal(event.url, `https://github.com/${DELIVERY}/pull/5/commits/s3`);
  assert.deepEqual(
    pack.events.filter((e) => e.kind === "person-commit").map((e) => e.id),
    ["commit:s3"],
  );
});

test("a Work item pull request closed without a merge is an event; a person's own pull request is not a Work item", () => {
  const pack = evidencePack(snapshot(), HISTORIES);
  const event = eventOf(pack.events, `closed:${DELIVERY}#4`, "closed-without-merge");
  assert.equal(event.at, "2026-12-08T11:30:00Z");
  assert.equal(event.title, "DEP-E01 stories, first try");
  assert.ok(!pack.events.some((e) => e.pullRequest === 13));
});

test("the events are every kind of friction of the Run, oldest first", () => {
  assert.deepEqual(
    evidencePack(snapshot(), HISTORIES).events.map((e) => e.id),
    [
      `gap:${DELIVERY}#2:planning:DEP-E01`,
      "review:501",
      `closed:${DELIVERY}#4`,
      "commit:s3",
      "review:503",
      "stopped:602",
      "denials:7/transcript-code-service-7",
      "red-draft:603",
      "red-draft:604",
      `stopped:${DELIVERY}:aidlc/stories/DEP-E02`,
    ],
  );
});

// ---------------------------------------------------------------------------------------------
// Identifiers

test("reading the same snapshot twice gives the same identifiers; a new review adds one event and changes no other", () => {
  const first = evidencePack(snapshot(), HISTORIES).events.map((e) => e.id);
  assert.deepEqual(evidencePack(snapshot(), HISTORIES).events.map((e) => e.id), first);
  const later = evidencePack(
    snapshot((s) => {
      s.history = {
        ...s.history,
        pullRequests: s.history.pullRequests.map((p) =>
          p.number === 6 && p.repository === DELIVERY ? { ...p, reviews: [...p.reviews, { id: 504, login: PERSON, state: "CHANGES_REQUESTED", body: "Again.", submittedAt: "2026-12-09T09:00:00Z" }] } : p,
        ),
      };
    }),
    HISTORIES,
  ).events.map((e) => e.id);
  assert.deepEqual(
    later.filter((id) => !first.includes(id)),
    ["review:504"],
  );
  assert.deepEqual(
    later.filter((id) => id !== "review:504"),
    first,
  );
});

// ---------------------------------------------------------------------------------------------
// Context

test("a review's context is the part of the Revision reply that answers it", () => {
  const pack = evidencePack(snapshot(), HISTORIES);
  assert.deepEqual(eventOf(pack.events, "review:501", "changes-requested").context, {
    revision: 1,
    reply: "| You asked | Done | Where |\n| --- | --- | --- |\n| Past tense | Renamed | [adr](x) |",
  });
  assert.deepEqual(eventOf(pack.events, "review:503", "changes-requested").context, { revision: null, reply: null });
});

test("a Gap's context is the Amendment that took it, with its row, and the Clarification that names its pull request", () => {
  const event = eventOf(evidencePack(snapshot(), HISTORIES).events, `gap:${DELIVERY}#2:planning:DEP-E01`, "gap");
  assert.deepEqual(event.context.amendments, [
    { repository: DELIVERY, number: 3, url: `https://github.com/${DELIVERY}/pull/3`, state: "merged", answer: `| Which calendar | ${DELIVERY}#2 | Added a Clarification | [epic](x) |` },
  ]);
  assert.equal(event.context.clarifications.length, 1);
  assert.match(event.context.clarifications[0]!, /^### DEP-BR-002 · Which calendar closes a period/);
});

test("each Work item carries its Open questions, its Agent records and the run report's counts", () => {
  const pack = evidencePack(snapshot(), HISTORIES);
  const stories = pack.workItems.find((w) => w.branch === "aidlc/stories/DEP-E01")!;
  assert.deepEqual(stories.questions, [
    { pullRequest: 5, heading: "Q1 · Story size", decided: true },
    { pullRequest: 5, heading: "Q2 · Order", decided: false },
  ]);
  assert.deepEqual(stories.pullRequests, [4, 5]);
  assert.equal(stories.state, "merged");
  assert.equal(stories.firstPass, false);
  assert.equal(stories.executions, 2);
  assert.deepEqual(
    stories.records.map((r) => r.productSha),
    ["ccccccc", "ccccccc"],
  );
  const architecture = pack.workItems.find((w) => w.branch === "aidlc/architecture/DEP")!;
  assert.equal(architecture.revisions, 1);
  assert.equal(architecture.questions.length, 1);
});

test("the pack's counts are the run report's on the shared snapshot, the Retrospective's own Work item apart", () => {
  // The Retrospective's pull request, with a review that requests changes and a person's commit:
  // the report measures it, the pack it is judged from holds none of it.
  const s = snapshot((x) => {
    x.history = {
      ...x.history,
      pullRequests: [
        ...x.history.pullRequests,
        pull({
          number: 30,
          headRef: "aidlc/retrospective/DEP",
          createdAt: "2026-12-09T12:00:00Z",
          body: record("retrospective", "2026-12-09T11:50:00Z", 30, "ddddddd0000"),
          reviews: [{ id: 3001, login: PERSON, state: "CHANGES_REQUESTED", body: "Finding 3 names the wrong cause.", submittedAt: "2026-12-09T13:00:00Z" }],
          commits: [{ sha: "r1", authorLogin: PERSON, message: "Edit by hand", committedAt: "2026-12-09T13:30:00Z" }],
        }),
      ],
    };
  });
  const report = runReport(s);
  const pack = evidencePack(s, HISTORIES);
  assert.deepEqual(pack.firstPassApproval, report.firstPassApproval.filter((r) => r.type !== "retrospective"));
  assert.deepEqual(
    pack.workItems.map(({ questions: _q, records: _r, stage: _s, urls: _u, ...row }) => row),
    report.leadTime.workItems.filter((w) => w.type !== "retrospective"),
  );
  assert.equal(pack.runOver, report.runOver);
  assert.equal(report.leadTime.workItems.filter((w) => w.type === "retrospective").length, 1);
  assert.equal(pack.events.some((e) => e.workItem === "aidlc/retrospective/DEP"), false);
});

test("the pack holds nothing about the planted cases", () => {
  const without = evidencePack(snapshot(), HISTORIES);
  const withKey = evidencePack(
    snapshot((s) => {
      s.planted = { catalogReuse: "fiscal-calendar", nearMiss: "lease-amortisation", distantException: ["DEP-BR-002"] };
    }),
    HISTORIES,
  );
  assert.deepEqual(withKey, without);
  assert.doesNotMatch(JSON.stringify(withKey), /planted|lease-amortisation/i);
});

// ---------------------------------------------------------------------------------------------
// Applied Improvements

test("an applied Improvement is read from a commit's trailer, with its date and files; a commit without the trailer is not one", () => {
  const histories: RepositoryHistory[] = [
    {
      repository: "aidlc-sandbox/aidlc",
      ref: "main",
      commits: [
        { sha: "h1", date: "2026-12-20T10:00:00Z", message: "Ask the stories Skill for the empty state\n\nWhy.\n\nImprovement: aidlc-sandbox/depreciation#DEP-I01\nCo-Authored-By: Someone <a@b>", files: ["product/skills/story-with-tasks/SKILL.md"] },
        { sha: "h2", date: "2026-12-21T10:00:00Z", message: "Mention it\n\nImprovement: aidlc-sandbox/depreciation#DEP-I02 is discussed here.\n\nNo trailer.", files: ["README.md"] },
        { sha: "h3", date: "2026-12-22T10:00:00Z", message: "Improvement: aidlc-sandbox/depreciation#DEP-I03", files: ["x.md"] },
      ],
    },
    {
      repository: "aidlc-sandbox/reference",
      ref: "v0.7.0",
      commits: [{ sha: "r1", date: "2026-12-19T10:00:00Z", message: "Standards: name events\n\nImprovement: aidlc-sandbox/depreciation#DEP-I04", files: ["standards/b.md", "standards/a.md"] }],
    },
  ];
  assert.deepEqual(appliedImprovements(histories), [
    { improvement: "aidlc-sandbox/depreciation#DEP-I04", repository: "aidlc-sandbox/reference", sha: "r1", date: "2026-12-19T10:00:00Z", files: ["standards/a.md", "standards/b.md"] },
    { improvement: "aidlc-sandbox/depreciation#DEP-I01", repository: "aidlc-sandbox/aidlc", sha: "h1", date: "2026-12-20T10:00:00Z", files: ["product/skills/story-with-tasks/SKILL.md"] },
  ]);
  assert.deepEqual(improvementTrailers("Subject only"), []);
  const pack = evidencePack(snapshot(), histories);
  assert.deepEqual(pack.improvements.read, [
    { repository: "aidlc-sandbox/aidlc", ref: "main" },
    { repository: "aidlc-sandbox/reference", ref: "v0.7.0" },
  ]);
  assert.equal(pack.improvements.applied.length, 2);
});

// ---------------------------------------------------------------------------------------------
// The job summary

test("the summary counts the events per kind and lists each with its link", () => {
  const summary = evidenceSummary(evidencePack(snapshot(), HISTORIES));
  assert.match(summary, /\| Review requesting changes \| 2 \|/);
  assert.match(summary, /\| Work item stopped \| 2 \|/);
  assert.match(summary, /\| Red draft \| 2 \|/);
  assert.match(summary, /- \[`red-draft:603`\]\(https:\/\/github\.com\/aidlc-sandbox\/depreciation-service\/pull\/1#issuecomment-603\)/);
  assert.ok(summary.includes(CHECKS_MARKER) === false);
});
