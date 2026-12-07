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
};

type Json = Record<string, unknown>;

export function agentRecord(transcript: string): AgentRecord {
  const events = transcript.split("\n").flatMap(parseLine);
  const init = events.find((event) => event["type"] === "system" && event["subtype"] === "init");
  const result = events.findLast((event) => event["type"] === "result");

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

  const usage = result ? asObject(result["usage"]) : null;
  return {
    model: text(init?.["model"]) ?? (result ? (Object.keys(asObject(result["modelUsage"]))[0] ?? null) : null),
    outcome: text(result?.["subtype"]),
    durationMs: count(result?.["duration_ms"]),
    turns: count(result?.["num_turns"]),
    tokens: usage
      ? {
          input: count(usage["input_tokens"]) ?? 0,
          output: count(usage["output_tokens"]) ?? 0,
          cacheRead: count(usage["cache_read_input_tokens"]) ?? 0,
          cacheCreation: count(usage["cache_creation_input_tokens"]) ?? 0,
        }
      : null,
    utilization,
    permissionDenials: (Array.isArray(result?.["permission_denials"]) ? (result["permission_denials"] as unknown[]) : []).map((denial) => {
      const { tool_name, tool_input } = asObject(denial);
      return { tool: text(tool_name) ?? "unknown", input: inputOf(asObject(tool_input)) };
    }),
  };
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
