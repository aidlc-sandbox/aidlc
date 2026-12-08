import { test } from "node:test";
import assert from "node:assert/strict";
import { agentRecord } from "./agent-record.ts";

// Hand-written `claude -p --output-format stream-json --verbose` transcripts, shaped like the
// ones Claude Code 2.1.337 wrote on 2026-12-07, with the fields the record does not read cut.

const init = { type: "system", subtype: "init", model: "claude-sonnet-5-5", tools: ["Bash", "Glob", "Grep", "Read"], mcp_servers: [], permissionMode: "dontAsk" };
const assistant = { type: "assistant", message: { content: [{ type: "tool_use", id: "toolu_1", name: "Bash", input: { command: "touch made.txt" } }] } };
const denied = { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "toolu_1", is_error: true, content: "Permission to use Bash has been denied" }] } };

function rateLimit(fiveHour: number, sevenDay: number) {
  return {
    type: "rate_limit_event",
    rate_limit_info: {
      status: "allowed",
      resetsAt: 1796651400,
      rateLimitType: "five_hour",
      overageStatus: "rejected",
      isUsingOverage: false,
      unifiedWindows: {
        five_hour: { utilization: fiveHour, resetsAt: 1796651400, status: "allowed" },
        seven_day: { utilization: sevenDay, resetsAt: 1796781600, status: "allowed" },
      },
    },
  };
}

const result = {
  type: "result",
  subtype: "success",
  is_error: false,
  duration_ms: 183_250,
  duration_api_ms: 170_002,
  num_turns: 14,
  usage: { input_tokens: 31, cache_creation_input_tokens: 20_480, cache_read_input_tokens: 402_113, output_tokens: 9_870 },
  modelUsage: { "claude-sonnet-5-5": { inputTokens: 31, outputTokens: 9_870 } },
  permission_denials: [
    { tool_name: "Bash", tool_use_id: "toolu_1", tool_input: { command: "touch made.txt", description: "Create made.txt" } },
    { tool_name: "Write", tool_use_id: "toolu_2", tool_input: { file_path: "/etc/hosts", content: "x" } },
  ],
  terminal_reason: "completed",
};

const transcript = (...events: unknown[]): string => events.map((event) => JSON.stringify(event)).join("\n") + "\n";

test("the record reads model, duration, turns, tokens and denials from the transcript", () => {
  const record = agentRecord(transcript(init, assistant, denied, rateLimit(0.15, 0.14), result));
  assert.deepEqual(record, {
    model: "claude-sonnet-5-5",
    outcome: "success",
    durationMs: 183_250,
    turns: 14,
    tokens: { input: 31, output: 9_870, cacheRead: 402_113, cacheCreation: 20_480 },
    utilization: {
      fiveHour: { utilization: 0.15, resetsAt: "2026-12-07T13:50:00.000Z" },
      sevenDay: { utilization: 0.14, resetsAt: "2026-12-09T02:00:00.000Z" },
    },
    permissionDenials: [
      { tool: "Bash", input: "touch made.txt" },
      { tool: "Write", input: "/etc/hosts" },
    ],
    isError: false,
    errorText: null,
    usageLimit: null,
  });
});

test("utilization comes from the last rate_limit_event", () => {
  const record = agentRecord(transcript(init, rateLimit(0.15, 0.14), assistant, denied, rateLimit(0.31, 0.2), result));
  assert.equal(record.utilization.fiveHour?.utilization, 0.31);
  assert.equal(record.utilization.sevenDay?.utilization, 0.2);
});

test("without a rate_limit_event the utilization is empty and the rest is still read", () => {
  const record = agentRecord(transcript(init, assistant, denied, result));
  assert.deepEqual(record.utilization, { fiveHour: null, sevenDay: null });
  assert.equal(record.turns, 14);
  assert.equal(record.permissionDenials.length, 2);
});

test("an event with only one window, as the SDK documents it, fills that window", () => {
  const sevenDayOnly = { type: "rate_limit_event", rate_limit_info: { status: "allowed_warning", rateLimitType: "seven_day", utilization: 0.81, resetsAt: 1796781600 } };
  const record = agentRecord(transcript(init, rateLimit(0.15, 0.14), sevenDayOnly, result));
  assert.deepEqual(record.utilization, {
    fiveHour: { utilization: 0.15, resetsAt: "2026-12-07T13:50:00.000Z" },
    sevenDay: { utilization: 0.81, resetsAt: "2026-12-09T02:00:00.000Z" },
  });
});

test("an execution stopped at max_turns records why", () => {
  const stopped = { ...result, subtype: "error_max_turns", is_error: true, num_turns: 101, permission_denials: [] };
  const record = agentRecord(transcript(init, assistant, stopped));
  assert.equal(record.outcome, "error_max_turns");
  assert.equal(record.turns, 101);
  assert.deepEqual(record.permissionDenials, []);
});

test("a transcript cut short has no result: what it has is kept, the rest is empty", () => {
  const cut = transcript(init, assistant, rateLimit(0.4, 0.3)) + '{"type":"assistant","mess';
  assert.deepEqual(agentRecord(cut), {
    model: "claude-sonnet-5-5",
    outcome: null,
    durationMs: null,
    turns: null,
    tokens: null,
    utilization: {
      fiveHour: { utilization: 0.4, resetsAt: "2026-12-07T13:50:00.000Z" },
      sevenDay: { utilization: 0.3, resetsAt: "2026-12-09T02:00:00.000Z" },
    },
    permissionDenials: [],
    isError: false,
    errorText: null,
    usageLimit: null,
  });
  assert.equal(agentRecord("").model, null);
});

test("without an init event the model comes from the result's model usage", () => {
  assert.equal(agentRecord(transcript(result)).model, "claude-sonnet-5-5");
});

// Seen on depreciation-app#2: a background command the Agent started ended after its answer,
// and the CLI resumed the session for the notification with one more turn and a second result.
const resumed = {
  ...result,
  duration_ms: 2_304,
  num_turns: 1,
  usage: { input_tokens: 4, cache_creation_input_tokens: 1_237, cache_read_input_tokens: 236_119, output_tokens: 155 },
  permission_denials: [],
};

test("a session the CLI resumed after the answer counts every result: turns, duration, tokens and denials", () => {
  const record = agentRecord(transcript(init, assistant, denied, result, { ...init }, resumed));
  assert.equal(record.outcome, "success");
  assert.equal(record.turns, 15);
  assert.equal(record.durationMs, 185_554);
  assert.deepEqual(record.tokens, { input: 35, output: 10_025, cacheRead: 638_232, cacheCreation: 21_717 });
  assert.deepEqual(record.permissionDenials, [
    { tool: "Bash", input: "touch made.txt" },
    { tool: "Write", input: "/etc/hosts" },
  ]);
});

test("a resumed session keeps the first result that did not succeed as its outcome", () => {
  const stopped = { ...result, subtype: "error_max_turns", is_error: true };
  assert.equal(agentRecord(transcript(init, stopped, resumed)).outcome, "error_max_turns");
});

// A stop at the usage limit, in the shape the 2.1.337 CLI's bundled code writes it (not seen live).
test("a stop at the usage limit is an error of subtype success, with the limit and its reset", () => {
  const refused = {
    type: "assistant",
    message: { content: [{ type: "text", text: "You've hit your session limit · resets 6pm (UTC)" }] },
    error: "rate_limit",
    is_api_error_message: true,
    api_error: "usage_limit_reached",
    api_error_params: { rate_limit_info: { status: "rejected", isUsingOverage: false, rateLimitType: "five_hour", resetsAt: 1796752800 } },
  };
  const stop = { ...result, is_error: true, num_turns: 9, result: "You've hit your session limit · resets 6pm (UTC)", api_error: "usage_limit_reached", permission_denials: [] };
  const record = agentRecord([init, assistant, refused, stop].map((e) => JSON.stringify(e)).join("\n"));
  assert.equal(record.outcome, "success");
  assert.equal(record.isError, true);
  assert.deepEqual(record.usageLimit, { limit: "five_hour", resetsAt: "2026-12-08T18:00:00.000Z" });
  assert.equal(record.errorText, "You've hit your session limit · resets 6pm (UTC)");

  // Without the API's fields, the text alone still says it.
  const bare = agentRecord([init, { ...result, is_error: true, result: "You've hit your weekly limit · resets Dec 10" }].map((e) => JSON.stringify(e)).join("\n"));
  assert.deepEqual(bare.usageLimit, { limit: "weekly limit", resetsAt: null });
});

test("a successful result is no error and no usage limit", () => {
  const record = agentRecord([init, assistant, result].map((e) => JSON.stringify(e)).join("\n"));
  assert.deepEqual([record.isError, record.errorText, record.usageLimit], [false, null, null]);
});
