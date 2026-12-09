// The safe-triggering and guardrail checklists as checks over workflow files (ADR-0017):
//
// - no workflow is triggered by `pull_request_target`;
// - every step action is pinned by a full commit SHA (a Docker image by digest);
// - every Agent job uses the `agent` environment, carries the login guard and declares
//   minimal `permissions`;
// - every caller stub passes `secrets: inherit`;
// - the `gate` environment and the Proxy reviewer's token are the `record` job's of `review`
//   alone, and that job carries the login guard (ADR-0015).
//
// An Agent job is a job that runs the Claude Code CLI (by name, path or package) or uses an
// action whose name says Claude Code or adapter, or that uses the `agent` environment and so
// holds its secrets. The login guard is an `if:` that checks both `github.actor` and
// `github.triggering_actor` with no `||`, on the job itself or on a job it needs. A status
// function (`always()`, `!cancelled()`, `failure()`) is allowed only next to the job's own
// guard: on a job that inherits its guard, it would run the job when the guarding job was
// skipped. A job must say `!cancelled()` to run after a check that failed, because GitHub
// skips a job when any job before it failed, a dependency's dependency included.
// A caller stub is a job of a skeleton workflow (under product/skeletons/) that calls another
// repository's reusable workflow: the home repository at `@main` by design, so its ref is
// not pinned. A home workflow pins every other repository's reusable workflow by SHA.
// Local composite actions (.github/actions/**/action.yml) are checked for pinning.

import { parse as parseYaml } from "yaml";
import { isRecord, type FileEntry, type Finding } from "./snapshot.ts";

type Job = {
  if?: unknown;
  needs?: unknown;
  environment?: unknown;
  permissions?: unknown;
  uses?: unknown;
  secrets?: unknown;
  steps?: unknown;
};

const HOME_WORKFLOW = /^\.github\/workflows\/[^/]+\.ya?ml$/;
const SKELETON_WORKFLOW = /^product\/skeletons\/.+\/\.github\/workflows\/[^/]+\.ya?ml$/;
const COMPOSITE_ACTION = /^\.github\/actions\/.+\/action\.ya?ml$/;
const FULL_SHA = /@[0-9a-f]{40}$/;
// `claude` as a command word, at a path such as ~/.local/bin/claude, or as the npm package.
const RUNS_CLAUDE = /(?:^|[\s;&|(`$/])claude(?:\s|$)|@anthropic-ai\/claude-code/m;
const AGENT_ACTION = /claude-code|adapter/;
const STATUS_FUNCTION = /\b(?:always|failure|cancelled)\s*\(/;
// The one job that may hold the credential that approves as a Role (ADR-0015).
const GATE_JOB = { path: ".github/workflows/review.yml", id: "record" };
const PROXY_SECRET = /\bsecrets\.PROXY_REVIEWER\w*/;

export function checkWorkflowInvariants(files: readonly FileEntry[]): Finding[] {
  return files.flatMap((file) => {
    if (HOME_WORKFLOW.test(file.path)) return checkWorkflow(file, false);
    if (SKELETON_WORKFLOW.test(file.path)) return checkWorkflow(file, true);
    if (COMPOSITE_ACTION.test(file.path)) return checkCompositeAction(file);
    return [];
  });
}

function parse(file: FileEntry, findings: Finding[]): Record<string, unknown> | null {
  let document: unknown;
  try {
    document = parseYaml(file.text);
  } catch (error) {
    findings.push({ path: file.path, rule: "workflow-yaml", message: `does not parse: ${(error as Error).message}` });
    return null;
  }
  if (isRecord(document)) return document;
  findings.push({ path: file.path, rule: "workflow-yaml", message: "is not a mapping" });
  return null;
}

function checkCompositeAction(file: FileEntry): Finding[] {
  const findings: Finding[] = [];
  const action = parse(file, findings);
  const runs = action && isRecord(action["runs"]) ? action["runs"] : {};
  for (const uses of stepActions({ steps: runs["steps"] })) {
    if (!isPinned(uses)) {
      findings.push({ path: file.path, rule: "pinned-by-sha", message: `${uses} is not pinned by a full commit SHA` });
    }
  }
  return findings;
}

function checkWorkflow(file: FileEntry, isSkeleton: boolean): Finding[] {
  const findings: Finding[] = [];
  const finding = (rule: string, message: string) => findings.push({ path: file.path, rule, message });
  const workflow = parse(file, findings);
  if (!workflow) return findings;

  if (triggers(workflow["on"]).includes("pull_request_target")) {
    finding("no-pull-request-target", "is triggered by pull_request_target");
  }

  const jobs: Record<string, Job> = isRecord(workflow["jobs"]) ? (workflow["jobs"] as Record<string, Job>) : {};
  for (const [id, job] of Object.entries(jobs)) {
    if (!isRecord(job)) continue;

    for (const action of stepActions(job)) {
      if (!isPinned(action)) finding("pinned-by-sha", `job "${id}": ${action} is not pinned by a full commit SHA`);
    }

    if (typeof job.uses === "string" && !job.uses.startsWith("./")) {
      if (isSkeleton && job.secrets !== "inherit") {
        finding("stub-secrets-inherit", `job "${id}" calls ${job.uses} without secrets: inherit`);
      }
      if (!isSkeleton && !FULL_SHA.test(job.uses)) {
        finding("pinned-by-sha", `job "${id}": ${job.uses} is not pinned by a full commit SHA`);
      }
    }

    const gate = environmentName(job) === "gate";
    const proxySecret = PROXY_SECRET.test(JSON.stringify(job));
    if (gate || proxySecret) {
      if (!isSkeleton && file.path === GATE_JOB.path && id === GATE_JOB.id) {
        if (!gate) finding("gate-alone", `job "${id}" reads the Proxy reviewer's token outside the gate environment`);
      } else {
        finding("gate-alone", `job "${id}" ${gate ? "uses the gate environment" : "reads the Proxy reviewer's token"}, which only the record job of review may`);
      }
      if (gate && !isGuarded(id, jobs, new Set())) finding("gate-login-guard", `job "${id}" uses the gate environment without a login guard on github.actor and github.triggering_actor`);
    }

    if (!isAgentJob(job)) continue;
    if (environmentName(job) !== "agent") {
      finding("agent-environment", `Agent job "${id}" does not use the agent environment`);
    }
    if (!isGuarded(id, jobs, new Set())) {
      finding("agent-login-guard", `Agent job "${id}" carries no login guard on github.actor and github.triggering_actor`);
    }
    const problem = permissionsProblem(job.permissions);
    if (problem) finding("agent-permissions", `Agent job "${id}" ${problem}`);
  }
  return findings;
}

function triggers(on: unknown): string[] {
  if (typeof on === "string") return [on];
  if (Array.isArray(on)) return on.filter((t): t is string => typeof t === "string");
  if (isRecord(on)) return Object.keys(on);
  return [];
}

function steps(job: Pick<Job, "steps">): Record<string, unknown>[] {
  return Array.isArray(job.steps) ? job.steps.filter(isRecord) : [];
}

function stepActions(job: Pick<Job, "steps">): string[] {
  return steps(job)
    .map((s) => s["uses"])
    .filter((u): u is string => typeof u === "string");
}

function isPinned(action: string): boolean {
  if (action.startsWith("./")) return true;
  if (action.startsWith("docker://")) return /@sha256:[0-9a-f]{64}$/.test(action);
  return FULL_SHA.test(action);
}

function isAgentJob(job: Job): boolean {
  if (environmentName(job) === "agent") return true;
  return steps(job).some(
    (s) =>
      (typeof s["run"] === "string" && RUNS_CLAUDE.test(s["run"])) ||
      (typeof s["uses"] === "string" && AGENT_ACTION.test(s["uses"])),
  );
}

function environmentName(job: Job): string | undefined {
  if (typeof job.environment === "string") return job.environment;
  if (isRecord(job.environment) && typeof job.environment["name"] === "string") return job.environment["name"];
  return undefined;
}

function isGuarded(id: string, jobs: Record<string, Job>, seen: Set<string>): boolean {
  const job = jobs[id];
  if (!job || seen.has(id)) return false;
  seen.add(id);
  const condition = typeof job.if === "string" ? job.if : "";
  if (condition.includes("||")) return false;
  if (condition.includes("github.actor") && condition.includes("github.triggering_actor")) return true;
  if (STATUS_FUNCTION.test(condition)) return false;
  const needs = typeof job.needs === "string" ? [job.needs] : Array.isArray(job.needs) ? job.needs : [];
  return needs.some((need) => typeof need === "string" && isGuarded(need, jobs, seen));
}

function permissionsProblem(permissions: unknown): string | null {
  if (permissions === undefined) return "declares no job-level permissions";
  if (!isRecord(permissions)) return `has permissions "${String(permissions)}"; list each scope as read or none`;
  const written = Object.entries(permissions)
    .filter(([, level]) => level !== "read" && level !== "none")
    .map(([scope, level]) => `${scope}: ${String(level)}`);
  return written.length > 0 ? `grants more than read: ${written.join(", ")}` : null;
}

