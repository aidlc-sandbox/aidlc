import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { agentRecord } from "./agent-record.ts";
import { ghAwRecord, type GhAwArtifact } from "./gh-aw-record.ts";
import { ghAwRecordSection, preRunRecordSection, withMeasuredRecord, type PreRunRecordContext } from "./pull-request-body.ts";
import { recordsIn } from "./run-history.ts";

// The real artifacts of two runs of the `planning` Agent on gh-aw (checks/fixtures/gh-aw-runs/README.md).
const RUNS = join(import.meta.dirname, "../../../checks/fixtures/gh-aw-runs");

/** An artifact's files by path, as the executor reads them from its download; null when it is not there. */
function artifact(run: string, name: string): GhAwArtifact | null {
  const folder = join(RUNS, run, name);
  if (!existsSync(folder)) return null;
  const files: Record<string, string> = {};
  const walk = (relative: string): void => {
    for (const entry of readdirSync(join(folder, relative))) {
      const path = relative === "" ? entry : `${relative}/${entry}`;
      if (statSync(join(folder, path)).isDirectory()) walk(path);
      else files[path] = readFileSync(join(folder, path), "utf8");
    }
  };
  walk("");
  return { name, files };
}

function run(id: string, prefix: string) {
  return {
    agent: artifact(id, `${prefix}agent`),
    detection: artifact(id, `${prefix}detection`),
    transcript: agentRecord(readFileSync(join(RUNS, id, `${prefix}agent/agent-stdio.log`), "utf8")),
    /** gh-aw's own count of what its firewall blocked, written by `conclusion`. */
    firewall: JSON.parse(readFileSync(join(RUNS, id, `${prefix}usage/activity/summary.json`), "utf8")).firewall as { blocked_domains: string[]; requests_by_domain: Record<string, { blocked: number }> },
  };
}

/** Run 48430425404, on 2026-12-09: threat detection did not run. */
const undetected = run("48430425404", "978716e9-");
/** Run 48502076608, on 2026-12-10: threat detection ran and found nothing. */
const detected = run("48502076608", "84d70929-");

test("each run's record: model, requests, duration, outcome and refused tools agree with the engine's transcript", () => {
  const record = ghAwRecord({ prefix: "84d70929-", agent: detected.agent, detection: detected.detection });
  assert.equal(record.model, "claude-opus-5-5");
  assert.equal(record.outcome, "success");
  assert.equal(record.turns, 23);
  assert.equal(record.durationMs, 324_716);
  assert.deepEqual(record.permissionDenials, [{ tool: "Bash", input: "mkdir -p /home/runner/work/aidlc/aidlc/docs/epics && ls /home/runner/work/aidlc/aidlc/docs" }]);

  const other = ghAwRecord({ prefix: "978716e9-", agent: undetected.agent, detection: undetected.detection });
  assert.equal(other.turns, 21);
  assert.equal(other.durationMs, 370_446);
  assert.deepEqual(other.permissionDenials, [{ tool: "Bash", input: "mkdir -p docs/epics" }]);

  for (const [read, transcript] of [[record, detected.transcript], [other, undetected.transcript]] as const) {
    for (const field of ["model", "outcome", "turns", "durationMs", "permissionDenials"] as const) assert.deepEqual(read[field], transcript[field], field);
  }
});

test("tokens and AI credits come from gh-aw's usage, and threat detection's credits are counted apart", () => {
  const a = ghAwRecord({ prefix: "978716e9-", agent: undetected.agent, detection: undetected.detection });
  assert.deepEqual(a.tokens, { input: 44, output: 45_542, cacheRead: 1_902_122, cacheCreation: 143_812 });
  assert.deepEqual(a.tokens, undetected.transcript.tokens);
  assert.equal(a.aiCredits, 201.05004);
  assert.equal(a.detection, "did not run");
  assert.deepEqual(a.missing, []);

  const b = ghAwRecord({ prefix: "84d70929-", agent: detected.agent, detection: detected.detection });
  assert.deepEqual(b.tokens, { input: 48, output: 37_649, cacheRead: 2_052_231, cacheCreation: 129_723 });
  assert.deepEqual(b.tokens, detected.transcript.tokens);
  assert.equal(b.aiCredits, 181.22332);
  assert.equal(b.detection, 37.38412);
  assert.deepEqual(b.missing, []);
});

test("the firewall's denials are each domain it blocked, with its requests, as gh-aw's own summary counts them", () => {
  for (const r of [undetected, detected]) {
    const expected = r.firewall.blocked_domains.map((domain) => ({ domain, requests: r.firewall.requests_by_domain[domain]!.blocked }));
    assert.deepEqual(expected, [], "neither run was blocked");
    assert.deepEqual(ghAwRecord({ prefix: "", agent: r.agent, detection: r.detection }).firewallDenials, expected);
  }

  // The second run's log, as the firewall would have written it had the Agent asked three times for an unlisted domain.
  const log = detected.agent!.files["sandbox/firewall/logs/audit.jsonl"]!;
  const denied = JSON.stringify({ _schema: "audit/v0.29.11", timestamp: "2026-12-10T08:15:02.120Z", event: "http_access", client: "172.30.0.30", host: "registry.npmjs.org:443", dest: "-:-", method: "CONNECT", status: 403, decision: "TCP_DENIED", url: "registry.npmjs.org:443" });
  const agent = { ...detected.agent!, files: { ...detected.agent!.files, "sandbox/firewall/logs/audit.jsonl": `${log}${denied}\n${denied}\n${denied}\n` } };
  assert.deepEqual(ghAwRecord({ prefix: "84d70929-", agent, detection: detected.detection }).firewallDenials, [{ domain: "registry.npmjs.org:443", requests: 3 }]);
});

test("a missing artifact or file is named, and what it holds stays unknown, never zero", () => {
  const none = ghAwRecord({ prefix: "84d70929-", agent: null, detection: null });
  assert.deepEqual(
    { turns: none.turns, durationMs: none.durationMs, tokens: none.tokens, aiCredits: none.aiCredits, firewallDenials: none.firewallDenials, detection: none.detection },
    { turns: null, durationMs: null, tokens: null, aiCredits: null, firewallDenials: null, detection: null },
  );
  assert.deepEqual(none.missing, ["`84d70929-agent` was not uploaded", "`84d70929-detection` was not uploaded"]);

  const { "agent_usage.json": _usage, ...rest } = detected.agent!.files;
  const partial = ghAwRecord({ prefix: "84d70929-", agent: { ...detected.agent!, files: rest }, detection: detected.detection });
  assert.equal(partial.turns, 23);
  assert.equal(partial.tokens, null);
  assert.equal(partial.aiCredits, null);
  assert.deepEqual(partial.missing, ["`84d70929-agent` has no `agent_usage.json`"]);

  // A session in which no event names its message, as another engine's might: requests unknown, not zero.
  const session = detected.agent!.files["agent-session.jsonl"]!.replaceAll('"messageId"', '"messageRef"');
  const unnamed = ghAwRecord({ prefix: "84d70929-", agent: { ...detected.agent!, files: { ...detected.agent!.files, "agent-session.jsonl": session } }, detection: detected.detection });
  assert.equal(unnamed.turns, null);
  assert.deepEqual(unnamed.missing, ["`agent-session.jsonl` of `84d70929-agent` names no model request"]);
});

const context: PreRunRecordContext = {
  agent: "planning",
  definitionUrl: "https://github.com/aidlc-sandbox/aidlc/blob/3f7e09de7abaff5ed22801c9e1b93af414253d1e/product/agents/planning.md",
  productRepository: "aidlc-sandbox/aidlc",
  productSha: "3f7e09de7abaff5ed22801c9e1b93af414253d1e",
  runtime: "gh-aw v1.2.2, engine `claude` (Claude Code CLI 2.1.337)",
  model: "opus",
  effort: "high",
  maxTurns: 200,
  startedAt: "2026-12-10T08:13:20.000Z",
  inputs: [{ input: "`docs/specification/`", origin: "`main` of aidlc-sandbox/gh-aw-proof-2" }],
  runUrl: "https://github.com/aidlc-sandbox/aidlc/actions/runs/48502076608",
};

test("the record reads back as the Claude Code adapter's does: duration, turns, outcome, tokens, Product, denials, transcript", () => {
  const record = ghAwRecord({ prefix: "84d70929-", agent: detected.agent, detection: detected.detection });
  const section = ghAwRecordSection(record, { ...context, transcript: { artifact: "84d70929-agent", retentionDays: 90 } });
  const [read] = recordsIn(section);
  assert.deepEqual(read, {
    agent: "planning",
    revision: false,
    model: "claude-opus-5-5",
    startedAt: "2026-12-10T08:13:00Z",
    durationMs: 325_000,
    turns: 23,
    outcome: "success",
    tokens: { input: 2_182_002, cacheRead: 2_052_231, output: 37_649 },
    fiveHour: null,
    sevenDay: null,
    productSha: "3f7e09d",
    // Cut to 80 characters, as on the Claude Code adapter.
    denials: ["Bash(mkdir -p /home/runner/work/aidlc/aidlc/docs/epics && ls /home/runner/work/aidlc…)"],
    transcript: "artifact `84d70929-agent` of [the run](https://github.com/aidlc-sandbox/aidlc/actions/runs/48502076608)",
  });
  assert.match(section, /^\| Runtime \| gh-aw v1\.2\.2, engine `claude` \(Claude Code CLI 2\.1\.337\), gh-aw adapter \|$/m);
  assert.match(section, /^\| Cost \| 181\.22 AI credits, and 37\.38 AI credits for threat detection \|$/m);
  assert.match(section, /^\| `docs\/specification\/` \| `main` of aidlc-sandbox\/gh-aw-proof-2 \|$/m);
  assert.doesNotMatch(section, /Not read/);
});

test("the record shows the firewall's denials beside the engine's, and names what it could not read", () => {
  const record = { ...ghAwRecord({ prefix: "978716e9-", agent: undetected.agent, detection: null }), firewallDenials: [{ domain: "registry.npmjs.org:443", requests: 3 }] };
  const section = ghAwRecordSection(record, { ...context, label: "Agent record of this Revision", transcript: { artifact: "978716e9-agent", retentionDays: 90 } });
  const [read] = recordsIn(section);
  assert.equal(read!.revision, true);
  assert.deepEqual(read!.denials, ["Bash(mkdir -p docs/epics)", "firewall(registry.npmjs.org:443, 3 requests)"]);
  assert.match(section, /^\| Cost \| 201\.05 AI credits; threat detection not reported \|$/m);
  assert.match(section, /^\| Not read \| `978716e9-detection` was not uploaded \|$/m);
  assert.match(section, /· 2 denials<\/summary>/);
});

test("the measured record takes the place of the one written before the run, and of itself on a re-run", () => {
  const measured = (prefix: string, label?: string) =>
    ghAwRecordSection(ghAwRecord({ prefix: "84d70929-", agent: detected.agent, detection: detected.detection }), { ...context, ...(label ? { label } : {}), transcript: { artifact: `${prefix}agent`, retentionDays: 90 } });
  const review = "<details><summary><b>How your review reaches the Agent</b></summary>\n\n- One point per comment.\n</details>";
  const body = (record: string) => ["**Planning** · DEP · by the `planning` Agent", "The Plan.", review, record, "---\n<sub>Northwind AI-SDLC · Work item `aidlc/planning/DEP`</sub>"].join("\n\n");

  const replaced = withMeasuredRecord(body(preRunRecordSection(context)), measured("84d70929-"), "84d70929-agent");
  assert.equal(replaced, body(measured("84d70929-")));
  assert.equal(withMeasuredRecord(replaced!, measured("84d70929-"), "84d70929-agent"), replaced);

  const label = "Agent record of this Revision";
  assert.equal(withMeasuredRecord(body(preRunRecordSection({ ...context, label })), measured("84d70929-", label), "84d70929-agent"), body(measured("84d70929-", label)));
  // Another execution's record is never taken for this one's.
  assert.equal(withMeasuredRecord(body(measured("978716e9-")), measured("84d70929-"), "84d70929-agent"), null);
  assert.equal(withMeasuredRecord(body(""), measured("84d70929-"), "84d70929-agent"), null);
});
