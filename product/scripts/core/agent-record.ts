// The measured part of the Agent record (ADR-0012), read from the transcript that
// `claude -p --output-format stream-json --verbose` writes: the model, duration, turns, tokens,
// the subscription's five-hour and seven-day utilization, and what the Agent was refused. The
// product SHA, the inputs with their origin and the transcript link are known to the adapter
// before the run and are added there.
//
// The transcript is one JSON event per line. `rate_limit_event` is undocumented: its windows
// stay empty when the CLI does not write one, and the record never fails on its absence. A
// transcript cut short by the job's timeout has no `result` event and may end in half a line;
// what it holds is still read.
//
// Turns are the model's requests in the Agent's own session, which is what `--max-turns` counts
// (Claude Code 2.1.337, read from its bundled code and seen in the probe of ticket 81): each is
// one `message.id` among the `assistant` events, which the CLI writes one per content block. A
// subagent's events (`parent_tool_use_id`) and the CLI's own `<synthetic>` messages are not the
// Agent's requests. The result's `num_turns` is another measure: one more than the tool results,
// so a request that calls three tools in parallel adds three to it, and an execution can end
// `success` with a `num_turns` above its limit. A transcript cut short still shows its requests.
//
// One session may hold several `result` events: when a command the Agent ran in the background
// ends after its answer, the CLI resumes the session for the notification, with its own requests
// and result, and its own turn limit. Turns, duration, tokens and denials are added up over the
// whole session; the outcome is the first result that is not `success`, or the last.
//
// A stop at the subscription's usage limit is not an outcome of its own. In the pinned CLI
// (2.1.337, read from its bundled code; not seen live, since reaching the limit would spend the
// sandbox's budget) it is a `result` of subtype `success` with `is_error: true`, the text "You've
// hit your <limit> · resets <time>" and `api_error: "usage_limit_reached"`. The assistant message
// before it carries `error: "rate_limit"`, the same `api_error`, and in
// `api_error_params.rate_limit_info` the limit (`rateLimitType`) and its reset (`resetsAt`, in
// seconds). So `success` ends successfully only without `is_error`.

export type UtilizationWindow = { utilization: number; resetsAt: string | null };

export type AgentRecord = {
  model: string | null;
  /** The result's subtype: `success`, `error_max_turns`, `error_during_execution`, ... */
  outcome: string | null;
  durationMs: number | null;
  turns: number | null;
  tokens: { input: number; output: number; cacheRead: number; cacheCreation: number } | null;
  /** At the end of the execution: each window from the last `rate_limit_event` that carries it; null when none does. */
  utilization: { fiveHour: UtilizationWindow | null; sevenDay: UtilizationWindow | null };
  permissionDenials: Array<{ tool: string; input: string }>;
  /** The result says it is an error, a usage-limit stop included, though its subtype may be `success`. */
  isError: boolean;
  /** The result's text when it is an error, cut to one line. */
  errorText: string | null;
  /** The subscription's usage limit stopped the Agent: which limit, and when it resets. */
  usageLimit: { limit: string | null; resetsAt: string | null } | null;
};

const USAGE_LIMIT = "usage_limit_reached";
/** The model the CLI gives a message it wrote itself, such as an API error. */
const SYNTHETIC_MODEL = "<synthetic>";

type Json = Record<string, unknown>;

export function agentRecord(transcript: string): AgentRecord {
  const events = transcript.split("\n").flatMap(parseLine);
  const init = events.find((event) => event["type"] === "system" && event["subtype"] === "init");
  const results = events.filter((event) => event["type"] === "result");
  const result = results.find((event) => event["subtype"] !== "success") ?? results.at(-1);

  const utilization: AgentRecord["utilization"] = { fiveHour: null, sevenDay: null };
  for (const event of events) {
    if (event["type"] !== "rate_limit_event") continue;
    const info = asObject(event["rate_limit_info"]);
    const windows = asObject(info["unifiedWindows"]);
    const fiveHour = windowOf(windows["five_hour"]);
    const sevenDay = windowOf(windows["seven_day"]);
    if (fiveHour || sevenDay) {
      utilization.fiveHour = fiveHour ?? utilization.fiveHour;
      utilization.sevenDay = sevenDay ?? utilization.sevenDay;
    } else if (info["rateLimitType"] === "five_hour") {
      utilization.fiveHour = windowOf(info) ?? utilization.fiveHour;
    } else if (info["rateLimitType"] === "seven_day") {
      utilization.sevenDay = windowOf(info) ?? utilization.sevenDay;
    }
  }

  const usages = results.map((r) => asObject(r["usage"]));
  const isError = result?.["is_error"] === true;
  const resultText = text(result?.["result"]);
  const limitEvent = events.find((event) => event["api_error"] === USAGE_LIMIT);
  const limitInfo = asObject(asObject(limitEvent?.["api_error_params"])["rate_limit_info"]);
  const hitLimit = limitEvent !== undefined || (isError && /^You've hit your /.test(resultText ?? ""));
  return {
    model: text(init?.["model"]) ?? (result ? (Object.keys(asObject(result["modelUsage"]))[0] ?? null) : null),
    outcome: text(result?.["subtype"]),
    durationMs: sum(results.map((r) => r["duration_ms"])),
    turns: events.length === 0 ? null : modelRequests(events),
    tokens:
      results.length > 0
        ? {
            input: sum(usages.map((u) => u["input_tokens"])) ?? 0,
            output: sum(usages.map((u) => u["output_tokens"])) ?? 0,
            cacheRead: sum(usages.map((u) => u["cache_read_input_tokens"])) ?? 0,
            cacheCreation: sum(usages.map((u) => u["cache_creation_input_tokens"])) ?? 0,
          }
        : null,
    utilization,
    permissionDenials: results
      .flatMap((r) => (Array.isArray(r["permission_denials"]) ? (r["permission_denials"] as unknown[]) : []))
      .map((denial) => {
        const { tool_name, tool_input } = asObject(denial);
        return { tool: text(tool_name) ?? "unknown", input: inputOf(asObject(tool_input)) };
      }),
    isError,
    errorText: isError && resultText !== null ? resultText.replace(/\s+/g, " ").trim().slice(0, 300) : null,
    usageLimit: hitLimit
      ? {
          limit: text(limitInfo["rateLimitType"]) ?? resultText?.match(/^You've hit your (.+?)(?: · |\.|$)/)?.[1] ?? null,
          resetsAt: typeof limitInfo["resetsAt"] === "number" ? new Date(limitInfo["resetsAt"] * 1000).toISOString() : null,
        }
      : null,
  };
}

/** The model's requests in the Agent's own session: distinct message ids of its `assistant` events. */
function modelRequests(events: readonly Json[]): number {
  const ids = new Set<string>();
  for (const event of events) {
    if (event["type"] !== "assistant" || typeof event["parent_tool_use_id"] === "string") continue;
    const message = asObject(event["message"]);
    const id = text(message["id"]);
    if (id !== null && message["model"] !== SYNTHETIC_MODEL) ids.add(id);
  }
  return ids.size;
}

/** The sum of the counts among `values`; null when none is a count. */
function sum(values: readonly unknown[]): number | null {
  const counts = values.map(count).filter((value): value is number => value !== null);
  return counts.length === 0 ? null : counts.reduce((a, b) => a + b, 0);
}

function parseLine(line: string): Json[] {
  if (line.trim() === "") return [];
  try {
    const value: unknown = JSON.parse(line);
    return value === asObject(value) ? [value as Json] : [];
  } catch {
    return [];
  }
}

function windowOf(value: unknown): UtilizationWindow | null {
  const window = asObject(value);
  const utilization = window["utilization"];
  if (typeof utilization !== "number") return null;
  const resetsAt = window["resetsAt"];
  return { utilization, resetsAt: typeof resetsAt === "number" ? new Date(resetsAt * 1000).toISOString() : null };
}

/** What a denied call asked for, in one line: the command, the file, or the input itself. */
function inputOf(input: Json): string {
  const named = text(input["command"]) ?? text(input["file_path"]) ?? text(input["url"]) ?? text(input["pattern"]);
  return named ?? JSON.stringify(input);
}

function asObject(value: unknown): Json {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : {};
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
