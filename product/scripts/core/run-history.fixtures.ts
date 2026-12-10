// Hand-written fixtures of the Run history (ADR-0017), shared by the tests of run-history.ts and
// run-report.ts: a pull request with the defaults of an open Agent proposal, and an Agent record
// rendered by the adapter's own renderer, so that a change of its format breaks the reading.

import type { AgentRecord } from "./agent-record.ts";
import { agentRecordSection } from "./pull-request-body.ts";
import type { HistoryPullRequest } from "./run-history.ts";

export const APP = "aidlc-sandbox-agent[bot]";

/** A record as the adapter renders it into a body or a Revision reply. */
export function renderedRecord(input: {
  agent: string;
  startedAt: string;
  durationMs: number | null;
  run: number;
  revision?: boolean;
  fiveHour?: number;
  resetsAt?: string;
  productSha?: string;
  denials?: AgentRecord["permissionDenials"];
}): string {
  const record: AgentRecord = {
    model: "claude-sonnet-5-5",
    outcome: "success",
    durationMs: input.durationMs,
    turns: 12,
    tokens: { input: 1000, output: 300, cacheRead: 5000, cacheCreation: 200 },
    utilization: {
      fiveHour: input.fiveHour === undefined ? null : { utilization: input.fiveHour, resetsAt: input.resetsAt ?? "2026-12-08T20:00:00.000Z" },
      sevenDay: null,
    },
    permissionDenials: input.denials ?? [],
    isError: false,
    errorText: null,
    usageLimit: null,
  };
  return agentRecordSection(record, {
    agent: input.agent,
    definitionUrl: `https://github.com/aidlc-sandbox/aidlc/blob/abc/product/agents/${input.agent}.md`,
    productRepository: "aidlc-sandbox/aidlc",
    productSha: input.productSha ?? "abcdef0123456789",
    cliVersion: "2.1.337",
    effort: "medium",
    maxTurns: 100,
    startedAt: input.startedAt,
    inputs: [{ input: "docs/plan.md", origin: "Delivery repository" }],
    transcript: { artifact: `transcript-${input.agent}-${input.run}`, runUrl: `https://github.com/aidlc-sandbox/depreciation/actions/runs/${input.run}`, retentionDays: 30 },
    ...(input.revision ? { label: "Agent record of this Revision" } : {}),
  });
}

export function pull(overrides: Partial<HistoryPullRequest>): HistoryPullRequest {
  return {
    repository: "aidlc-sandbox/depreciation",
    number: 1,
    title: "DEP Plan",
    url: "https://github.com/aidlc-sandbox/depreciation/pull/1",
    author: APP,
    headRef: "aidlc/planning/DEP",
    baseRef: "main",
    state: "open",
    draft: false,
    createdAt: "2026-12-07T14:47:53Z",
    closedAt: null,
    mergedAt: null,
    body: "",
    bodyVersions: [],
    reviews: [],
    lineComments: [],
    comments: [],
    commits: [],
    checkRuns: [],
    ...overrides,
  };
}
