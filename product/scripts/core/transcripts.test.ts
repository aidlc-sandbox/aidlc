import { test } from "node:test";
import assert from "node:assert/strict";
import type { EvidenceEvent, EvidencePack, Execution } from "./evidence-pack.ts";
import { downloadedMark, executionKey, executionsToRead, executionsToReadAgain, markTranscripts, transcriptCounts, transcriptPlans, type RunArtifacts } from "./transcripts.ts";

const DELIVERY = "aidlc-sandbox/depreciation";
const SERVICE = "aidlc-sandbox/depreciation-service";
const NOW = "2026-12-11T10:00:00Z";

const planning: Execution = { repository: DELIVERY, run: "100", attempt: 1, artifact: "transcript-planning-DEP-1", startedAt: "2026-12-05T09:00:00Z" };
const code: Execution = { repository: SERVICE, run: "200", attempt: 1, artifact: "transcript-code-DEP-E01-S01-1", startedAt: "2026-12-08T15:40:00Z" };
const stopped: Execution = { repository: DELIVERY, run: "300", attempt: 2, artifact: null, startedAt: null };
const old: Execution = { repository: DELIVERY, run: "50", attempt: 1, artifact: "transcript-planning-DEP-1", startedAt: "2026-10-01T09:00:00Z" };

function event(id: string, execution: Execution | null): EvidenceEvent {
  return { id, kind: "closed-without-merge", title: "t", repository: DELIVERY, workItem: "aidlc/planning/DEP", pullRequest: 1, stage: "planning", at: "2026-12-06T00:00:00Z", productSha: null, url: "u", execution };
}

function pack(events: EvidenceEvent[]): EvidencePack {
  return { delivery: DELIVERY, readAt: NOW, runOver: true, events, workItems: [], firstPassApproval: [], improvements: { read: [], applied: [] } };
}

const listed = (...artifacts: Array<[number, string, boolean?, number?]>): RunArtifacts => ({
  status: 200,
  artifacts: artifacts.map(([id, name, expired, size]) => ({ id, name, expired: expired ?? false, sizeInBytes: size ?? 1000 })),
});

test("only the executions behind events are read, each once, in the order of their first event", () => {
  const events = [event("a", planning), event("b", code), event("c", planning), event("d", null), event("e", stopped)];
  assert.deepEqual(executionsToRead(pack(events)).map(executionKey), [
    `${DELIVERY}/100/transcript-planning-DEP-1`,
    `${SERVICE}/200/transcript-code-DEP-E01-S01-1`,
    `${DELIVERY}/300/attempt-2`,
  ]);
});

test("a transcript still kept is downloaded into a folder named by its run and artifact", () => {
  const plans = transcriptPlans([planning], new Map([[executionKey(planning), listed([9, "changes-planning-DEP-1"], [7, "transcript-planning-DEP-1", false, 4096])]]), NOW);
  assert.deepEqual(plans.get(executionKey(planning)), { download: { id: 7, name: "transcript-planning-DEP-1", sizeInBytes: 4096, folder: "100/transcript-planning-DEP-1" } });
});

test("a stop names only its run: the transcript of its attempt is found there", () => {
  const plans = transcriptPlans([stopped], new Map([[executionKey(stopped), listed([1, "transcript-design-DEP-E01-1"], [2, "transcript-design-DEP-E01-2"], [3, "changes-design-DEP-E01-2"])]]), NOW);
  assert.deepEqual(plans.get(executionKey(stopped)), { download: { id: 2, name: "transcript-design-DEP-E01-2", sizeInBytes: 1000, folder: "300/transcript-design-DEP-E01-2" } });
});

test("an artifact past its retention, or gone with a run older than it, is expired", () => {
  const plans = transcriptPlans(
    [planning, old, { ...old, run: "51" }],
    new Map([
      [executionKey(planning), listed([7, "transcript-planning-DEP-1", true])],
      [executionKey(old), listed()],
      [`${DELIVERY}/51/transcript-planning-DEP-1`, { status: 404, artifacts: [] }],
    ]),
    NOW,
  );
  for (const plan of plans.values()) assert.equal("mark" in plan && plan.mark.status, "expired");
  assert.match(JSON.stringify(plans.get(executionKey(planning))), /kept 30 days/);
});

test("a run the App may not read, a recent run with no transcript, an unknown answer and no token are unreadable", () => {
  const plans = transcriptPlans(
    [planning, code, stopped],
    new Map([
      [executionKey(planning), { status: 403, artifacts: [] }],
      [executionKey(code), listed([4, "changes-code-DEP-E01-S01-1"])],
      [executionKey(stopped), { status: 502, artifacts: [] }],
    ]),
    NOW,
  );
  const reason = (e: Execution) => {
    const plan = plans.get(executionKey(e))!;
    assert.ok("mark" in plan && plan.mark.status === "unreadable");
    return "reason" in plan.mark ? plan.mark.reason : "";
  };
  assert.match(reason(planning), /may not read the artifacts of run 100/);
  assert.match(reason(code), /holds no `transcript-code-DEP-E01-S01-1`: its Agent may not have started/);
  assert.match(reason(stopped), /answered 502/);
  // A stop's run that is gone, with no start time to tell its age, is unreadable rather than expired.
  const gone = transcriptPlans([stopped], new Map([[executionKey(stopped), { status: 404, artifacts: [] }]]), NOW).get(executionKey(stopped))!;
  assert.ok("mark" in gone && gone.mark.status === "unreadable");
  const none = transcriptPlans([planning], null, NOW).get(executionKey(planning))!;
  assert.ok("mark" in none && none.mark.status === "unreadable" && /no token/.test(none.mark.reason));
});

test("gh-aw's artifact of the Agent is unreadable without a download: it holds no transcript.jsonl and takes nothing of the budget", () => {
  const ghAw: Execution = { repository: DELIVERY, run: "400", attempt: 1, artifact: "84d70929-agent", startedAt: "2026-12-10T08:13:00Z" };
  const plans = transcriptPlans([ghAw, planning], new Map([[executionKey(ghAw), listed([5, "84d70929-agent", false, 900])], [executionKey(planning), listed([7, "transcript-planning-DEP-1", false, 900])]]), NOW, 1000);
  const mark = plans.get(executionKey(ghAw))!;
  assert.ok("mark" in mark && mark.mark.status === "unreadable" && /`84d70929-agent` is gh-aw's artifact of the Agent/.test(mark.mark.reason));
  assert.ok("download" in plans.get(executionKey(planning))!);
});

test("the budget leaves out a transcript that would not fit and keeps the smaller ones after it", () => {
  const executions = [planning, code, stopped];
  const listings = new Map([
    [executionKey(planning), listed([1, "transcript-planning-DEP-1", false, 600])],
    [executionKey(code), listed([2, "transcript-code-DEP-E01-S01-1", false, 600])],
    [executionKey(stopped), listed([3, "transcript-design-DEP-E01-2", false, 300])],
  ]);
  const plans = transcriptPlans(executions, listings, NOW, 1000);
  assert.ok("download" in plans.get(executionKey(planning))!);
  const left = plans.get(executionKey(code))!;
  assert.ok("mark" in left && left.mark.status === "unreadable" && /budget/.test(left.mark.reason));
  assert.ok("download" in plans.get(executionKey(stopped))!);
});

test("a download is present only when it gave transcript.jsonl", () => {
  const download = { name: "transcript-planning-DEP-1", folder: "100/transcript-planning-DEP-1" };
  assert.deepEqual(downloadedMark(download, { files: ["transcript.jsonl", "stderr.txt"] }), { status: "present", folder: "100/transcript-planning-DEP-1" });
  assert.equal(downloadedMark(download, { files: ["stderr.txt"] }).status, "unreadable");
  assert.deepEqual(downloadedMark(download, { error: "the storage answered 503" }), { status: "unreadable", reason: "downloading `transcript-planning-DEP-1` failed: the storage answered 503" });
});

test("every event of the pack is marked present, expired or unreadable", () => {
  const events = [event("a", planning), event("b", code), event("c", planning), event("d", null), event("e", stopped)];
  const marks = new Map([
    [executionKey(planning), { status: "present" as const, folder: "100/transcript-planning-DEP-1" }],
    [executionKey(code), { status: "expired" as const, reason: "gone" }],
  ]);
  const marked = markTranscripts(pack(events), marks);
  assert.deepEqual(
    marked.events.map((e) => `${e.id}:${e.transcript?.status}`),
    ["a:present", "b:expired", "c:present", "d:unreadable", "e:unreadable"],
  );
  assert.match(JSON.stringify(marked.events[3]!.transcript), /no Agent record/);
  assert.deepEqual(transcriptCounts(marked), { present: 2, expired: 1, unreadable: 2 });
  // A Revision reads again only the transcripts its committed pack marks present.
  assert.deepEqual(executionsToReadAgain(marked).map(executionKey), [executionKey(planning)]);
});
