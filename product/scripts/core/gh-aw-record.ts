// The measured part of the Agent record on the gh-aw adapter (ADR-0013), read from the artifacts
// gh-aw uploads for each run, as the Claude Code adapter reads it from the transcript
// (agent-record.ts). A job after gh-aw's `safe_outputs` downloads them and renders the record
// (pull-request-body.ts) in place of the one written before the run.
//
// gh-aw v1.2.2 names each artifact with a prefix of its call, `<prefix>agent` and so on, and
// makes its `conclusion` job wait for every job of the workflow: so the record job cannot follow
// it, and `<prefix>usage`, which `conclusion` uploads, is not there yet. The record reads
// `<prefix>agent`:
// - `agent-session.jsonl`, the engine's session as gh-aw writes it: each event carries in
//   `data` gh-aw's own fields, the same whatever the engine. The model of `session.init`; a
//   model request per `messageId` among the events that carry one, outside a subagent
//   (`parentToolUseId`) and outside the CLI's `<synthetic>` messages, as agent-record.ts counts
//   them; per `session.result`, its `status`, `durationMs` and `permissionDenials`. gh-aw writes
//   the engine's refusals in a result of their own (`sourceType: system`) and leaves the final
//   result's list empty, so they are gathered from every result. On the two runs of the
//   fixtures this agrees with the engine's transcript.
// - `agent_usage.json`, gh-aw's measure of the Agent's tokens and of its cost in AI credits.
// - `sandbox/firewall/logs/audit.jsonl`, the network firewall's log: a request to a domain is
//   blocked when its decision is `TCP_DENIED` or `NONE_NONE` or its status 403 or 407, gh-aw's
//   own rule. The lines with no domain, `NONE_NONE` connections that ended before their headers,
//   are not requests: on both runs of the fixtures gh-aw's summary counts none of them blocked.
//
// and `<prefix>detection`: `execution.json` says whether threat detection ran, and
// `detection_usage.json` what it cost, a model call of gh-aw's own that the Agent did not make.
//
// Anything it cannot read stays unknown and is named in `missing`: the record never shows a zero
// it did not read.

import type { AgentRecord } from "./agent-record.ts";

/** The artifacts the record job downloads, each named `<prefix><name>`. */
export const GH_AW_RECORD_ARTIFACTS = { context: "record-context", agent: "agent", detection: "detection" } as const;
/** The Agent record's context, which the agent job writes to its run folder and uploads, before the Agent starts, as `<prefix>record-context`. */
export const GH_AW_RECORD_CONTEXT = "record-context.json";

/** The artifacts the record reads. */
type ArtifactKind = "agent" | "detection";

/** One downloaded artifact: its name and its files by path. */
export type GhAwArtifact = { name: string; files: Readonly<Record<string, string>> };

export type GhAwArtifacts = {
  /** The prefix of this call's artifacts, which names the missing ones. */
  prefix: string;
  /** `<prefix>agent`, null when it was not uploaded or not downloaded. */
  agent: GhAwArtifact | null;
  /** `<prefix>detection`, null when it was not uploaded. */
  detection: GhAwArtifact | null;
};

export type GhAwRecord = Pick<AgentRecord, "model" | "outcome" | "durationMs" | "turns" | "tokens" | "permissionDenials"> & {
  /** The domains the network firewall blocked, with the requests it refused each; null when not read. */
  firewallDenials: Array<{ domain: string; requests: number }> | null;
  /** The Agent's cost, in gh-aw's AI credits. */
  aiCredits: number | null;
  /** Threat detection's cost in AI credits, or that it did not run. */
  detection: number | "did not run" | null;
  /** What could not be read, each naming its artifact and file. */
  missing: string[];
};

type Json = Record<string, unknown>;

const SESSION = "agent-session.jsonl";
const USAGE = "agent_usage.json";
const FIREWALL = "sandbox/firewall/logs/audit.jsonl";
const SYNTHETIC_MODEL = "<synthetic>";

export function ghAwRecord(artifacts: GhAwArtifacts): GhAwRecord {
  const files = new ArtifactReader(artifacts);
  const session = files.read("agent", SESSION);
  const usage = files.object("agent", USAGE);
  const firewall = files.read("agent", FIREWALL);
  return {
    ...sessionOf(session, files),
    tokens: tokensOf(usage, files),
    firewallDenials: firewall === null ? null : firewallOf(firewall),
    aiCredits: usage === null ? null : files.counted(usage, "agent", USAGE, "ai_credits", "no AI credits"),
    detection: detectionOf(files),
    missing: files.missing,
  };
}

/** The model, outcome, duration, requests and refused tools of the Agent's session. */
function sessionOf(session: string | null, files: ArtifactReader): Pick<GhAwRecord, "model" | "outcome" | "durationMs" | "turns" | "permissionDenials"> {
  if (session === null) return { model: null, outcome: null, durationMs: null, turns: null, permissionDenials: [] };
  const events = session.split("\n").flatMap(parseLine);
  const data = (event: Json) => asObject(event["data"]);
  const init = events.find((event) => event["type"] === "session.init");
  const results = events.filter((event) => event["type"] === "session.result").map(data);
  const finals = results.filter((result) => typeof result["status"] === "string");
  const final = finals.find((result) => result["status"] !== "success") ?? finals.at(-1);
  if (final === undefined) files.note("agent", SESSION, "holds no result of the Agent's session");
  const model = text(data(init ?? {})["model"]);
  if (model === null) files.note("agent", SESSION, "names no model");

  const requests = new Set<string>();
  for (const event of events) {
    const d = data(event);
    const id = text(d["messageId"]);
    if (id !== null && typeof d["parentToolUseId"] !== "string" && d["model"] !== SYNTHETIC_MODEL) requests.add(id);
  }

  const denials = new Map<string, { tool: string; input: string }>();
  for (const result of results) {
    for (const denial of Array.isArray(result["permissionDenials"]) ? (result["permissionDenials"] as unknown[]) : []) {
      const { tool_name, tool_use_id, tool_input } = asObject(denial);
      const key = text(tool_use_id) ?? `#${denials.size}`;
      if (!denials.has(key)) denials.set(key, { tool: text(tool_name) ?? "unknown", input: inputOf(asObject(tool_input)) });
    }
  }

  // No event that names its message is no count of requests, not a count of zero.
  if (requests.size === 0) files.note("agent", SESSION, "names no model request");
  return {
    model,
    outcome: final ? text(final["status"]) : null,
    durationMs: sum(finals.map((result) => result["durationMs"])),
    turns: requests.size === 0 ? null : requests.size,
    permissionDenials: [...denials.values()],
  };
}

function tokensOf(usage: Json | null, files: ArtifactReader): AgentRecord["tokens"] {
  if (usage === null) return null;
  const [input, output, cacheRead, cacheCreation] = ["input_tokens", "output_tokens", "cache_read_tokens", "cache_write_tokens"].map((key) => count(usage[key]));
  if (input == null || output == null || cacheRead == null || cacheCreation == null) {
    files.note("agent", USAGE, "does not count every kind of token");
    return null;
  }
  return { input, output, cacheRead, cacheCreation };
}

/** Each domain the firewall blocked, with its blocked requests, in the order of its first. */
function firewallOf(log: string): NonNullable<GhAwRecord["firewallDenials"]> {
  const blocked = new Map<string, number>();
  for (const event of log.split("\n").flatMap(parseLine)) {
    if (event["event"] !== "http_access") continue;
    const domain = text(event["host"]);
    if (domain === null || domain === "" || domain === "-") continue;
    const decision = text(event["decision"]) ?? "";
    if (/TCP_DENIED|NONE_NONE/.test(decision) || event["status"] === 403 || event["status"] === 407) blocked.set(domain, (blocked.get(domain) ?? 0) + 1);
  }
  return [...blocked].map(([domain, requests]) => ({ domain, requests }));
}

/** Threat detection's AI credits; "did not run" when its execution never started. */
function detectionOf(files: ArtifactReader): GhAwRecord["detection"] {
  const execution = files.object("detection", "execution.json");
  if (execution === null) return null;
  if (execution["state"] === "not_started") return "did not run";
  const usage = files.object("detection", "detection_usage.json");
  return usage === null ? null : files.counted(usage, "detection", "detection_usage.json", "ai_credits", "no AI credits");
}

/** Reads the artifacts' files, and keeps what could not be read of them. */
class ArtifactReader {
  readonly missing: string[] = [];
  private readonly artifacts: GhAwArtifacts;

  constructor(artifacts: GhAwArtifacts) {
    this.artifacts = artifacts;
  }

  /** A file's text; null, and named, when its artifact or the file is not there. */
  read(which: ArtifactKind, path: string): string | null {
    const artifact = this.artifacts[which];
    if (artifact === null) {
      const named = `\`${this.artifacts.prefix}${which}\` was not uploaded`;
      if (!this.missing.includes(named)) this.missing.push(named);
      return null;
    }
    const content = artifact.files[path];
    if (content === undefined) this.missing.push(`\`${artifact.name}\` has no \`${path}\``);
    return content ?? null;
  }

  /** A file that holds one JSON object; null, and named, when it is not there or not one. */
  object(which: ArtifactKind, path: string): Json | null {
    const content = this.read(which, path);
    if (content === null) return null;
    try {
      const value: unknown = JSON.parse(content);
      if (value === asObject(value)) return value as Json;
    } catch {}
    this.note(which, path, "is not a JSON object");
    return null;
  }

  /** A count in an object read from a file; null, and named, when it is not one. */
  counted(object: Json, which: ArtifactKind, path: string, key: string, absent: string): number | null {
    const value = count(object[key]);
    if (value === null) this.note(which, path, `has ${absent}`);
    return value;
  }

  note(which: ArtifactKind, path: string, problem: string): void {
    this.missing.push(`\`${path}\` of \`${this.artifacts[which]?.name ?? `${this.artifacts.prefix}${which}`}\` ${problem}`);
  }
}

/** What a denied call asked for, in one line, as agent-record.ts writes it. */
function inputOf(input: Json): string {
  const named = text(input["command"]) ?? text(input["file_path"]) ?? text(input["url"]) ?? text(input["pattern"]);
  return named ?? JSON.stringify(input);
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

function asObject(value: unknown): Json {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : {};
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
