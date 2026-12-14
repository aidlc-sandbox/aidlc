// The safe-triggering and guardrail checklists as checks over workflow files (ADR-0017):
//
// - no workflow is triggered by `pull_request_target`;
// - every step action is pinned by a full commit SHA (a Docker image by digest);
// - every Agent job uses the `agent` environment, carries the login guard and declares
//   minimal `permissions`;
// - every caller stub passes `secrets: inherit`;
// - the `gate` environment and the Proxy reviewer's token are the `record` job's of `review`
//   alone, and the Preflight's `gate` job's, which only reads with them; both carry the login
//   guard (ADR-0015).
//
// An Agent job is a job that runs the Claude Code CLI (by name, path or package) or uses an
// action whose name says Claude Code or adapter, or that uses the `agent` environment and so
// holds its secrets. A reader is not one: a job in the `agent` environment that runs no Agent,
// mints a token, and references no secret but the agent App's two, only in steps that mint a
// token with read permissions alone. It writes nothing and spends nothing, so it runs for every
// login: the required checks that read the Reference or the Delivery repository, the home
// repository's `test`, the adapter's `guard` (reads of private repositories, ADR-0012). The
// login guard is an `if:` that checks both `github.actor` and `github.triggering_actor` with no
// `||`, on the job itself or on a job it needs. A status
// function (`always()`, `!cancelled()`, `failure()`) is allowed only next to the job's own
// guard: on a job that inherits its guard, it would run the job when the guarding job was
// skipped. A job must say `!cancelled()` to run after a check that failed, because GitHub
// skips a job when any job before it failed, a dependency's dependency included. It skips it
// too when a job before it was skipped by its own `if:`: a job after one that a condition
// skips, a condition that is no login guard, either repeats that condition or says a status
// function (`skip-propagates`), or a check meant to run for an app is skipped with the
// service's build.
// A caller stub is a job of a skeleton workflow (under product/skeletons/) that calls another
// repository's reusable workflow: the home repository at `@main` by design, so its ref is
// not pinned. A home workflow pins every other repository's reusable workflow by SHA.
// Local composite actions (.github/actions/**/action.yml) are checked for pinning.
//
// The gh-aw adapter (ADR-0013): a lock file `gh aw compile` writes
// (.github/workflows/aidlc-agent-*.lock.yml) is checked for pinning and its jobs for the agent
// environment; the login guard and the permissions are its caller's. The job that calls it is
// an Agent job: it carries the login guard and grants no more than the generated jobs ask for
// (`actions: read`; write on `contents`, `issues` and `pull-requests`). A called workflow may not
// ask for more than its caller grants, even in a job it skips, so every job that calls a
// workflow reaching a lock file grants the same; no other calling job grants any write. No job
// with steps, and no workflow as a whole, grants write to the run's token outside a lock file:
// the Product writes with an App's token, minted in the job that needs it.
//
// The size of a workflow tree: GitHub reads a workflow together with every workflow it calls,
// each as often as it is called, and past a size it refuses the run at startup ("Maximum object
// size exceeded"), in a job it would skip too. A lock file is about 200,000 characters, so a
// workflow and all it calls stay under a budget, the caller stubs included.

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
export const GH_AW_LOCK = /^\.github\/workflows\/aidlc-agent-[a-z0-9-]+\.lock\.yml$/;
/** What the generated jobs ask for: their callers grant it, and nothing more. */
const GH_AW_GRANTS: Readonly<Record<string, string>> = { actions: "read", contents: "write", issues: "write", "pull-requests": "write" };
const SKELETON_WORKFLOW = /^product\/skeletons\/.+\/\.github\/workflows\/[^/]+\.ya?ml$/;
const COMPOSITE_ACTION = /^\.github\/actions\/.+\/action\.ya?ml$/;
const FULL_SHA = /@[0-9a-f]{40}$/;
// `claude` as a command word, at a path such as ~/.local/bin/claude, or as the npm package.
const RUNS_CLAUDE = /(?:^|[\s;&|(`$/])claude(?:\s|$)|@anthropic-ai\/claude-code/m;
const AGENT_ACTION = /claude-code|adapter/;
const STATUS_FUNCTION = /\b(?:always|failure|cancelled)\s*\(/;
// The jobs that may hold the credential that approves as a Role (ADR-0015): the one that records
// a decision, and the Preflight's, which proves the credential with one read.
const GATE_JOBS = [
  { path: ".github/workflows/review.yml", id: "record" },
  { path: ".github/workflows/preflight.yml", id: "gate" },
];
const PROXY_SECRET = /\bsecrets\.PROXY_REVIEWER\w*/;

/**
 * The characters a workflow and all it calls may hold. Seen on 2026-12-09 with the lock files of
 * gh-aw v1.2.2: a tree of 4,458,814 characters starts and one of 4,874,536 does not, and the
 * sandbox's own tree stopped at about 4,660,000. The budget stays under the tree seen to start.
 * It was 4,300,000 until the seventh Agent's lock file (2026-12-11), which left `aidlc.yml` at
 * about 4,320,000 once the Skills' templates were no longer inlined into the prompts.
 */
export const WORKFLOW_TREE_BUDGET = 4_450_000;

export function checkWorkflowInvariants(files: readonly FileEntry[], treeBudget: number = WORKFLOW_TREE_BUDGET): Finding[] {
  const reaching = reachingGhAw(files);
  const findings = files.flatMap((file) => {
    if (HOME_WORKFLOW.test(file.path)) return checkWorkflow(file, false, reaching);
    if (SKELETON_WORKFLOW.test(file.path)) return checkWorkflow(file, true, reaching);
    if (COMPOSITE_ACTION.test(file.path)) return checkCompositeAction(file);
    return [];
  });
  return [...findings, ...checkTreeSizes(files, treeBudget)];
}

/** The characters of each workflow together with every home workflow it calls, each as often as it is called. */
export function workflowTreeSizes(files: readonly FileEntry[]): Map<string, number> {
  const workflows = new Map<string, { size: number; calls: string[] }>();
  for (const file of files) {
    if (!HOME_WORKFLOW.test(file.path) && !SKELETON_WORKFLOW.test(file.path)) continue;
    let workflow: unknown;
    try {
      workflow = parseYaml(file.text);
    } catch {
      continue;
    }
    const jobs = isRecord(workflow) && isRecord(workflow["jobs"]) ? Object.values(workflow["jobs"]) : [];
    workflows.set(file.path, { size: file.text.length, calls: jobs.flatMap((job) => (isRecord(job) ? (calledWorkflow(job["uses"]) ?? []) : [])) });
  }
  const sizes = new Map<string, number>();
  const sizeOf = (path: string, above: readonly string[]): number => {
    const known = sizes.get(path);
    if (known !== undefined) return known;
    const workflow = workflows.get(path);
    // A workflow that is not here, or that calls itself, adds nothing: GitHub refuses the second.
    if (!workflow || above.includes(path)) return 0;
    const size = workflow.size + workflow.calls.reduce((sum, called) => sum + sizeOf(called, [...above, path]), 0);
    sizes.set(path, size);
    return size;
  };
  for (const path of workflows.keys()) sizeOf(path, []);
  return sizes;
}

function checkTreeSizes(files: readonly FileEntry[], budget: number): Finding[] {
  return [...workflowTreeSizes(files)].flatMap(([path, size]) =>
    size > budget
      ? [{ path, rule: "workflow-tree-size", message: `holds ${size} characters with the workflows it calls, each as often as it is called, and GitHub refuses a run past about 4.5 million: the budget is ${budget}` }]
      : [],
  );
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

/** The home workflow a job calls, as a path: `./.github/...`, or a stub's `<home>/.github/...@main`. */
function calledWorkflow(uses: unknown): string | null {
  if (typeof uses !== "string") return null;
  const match = uses.match(/^(?:\.\/|[^@]*?\/)(\.github\/workflows\/[^/@]+\.ya?ml)(?:@.+)?$/);
  return match ? match[1]! : null;
}

/** The home workflows from which a lock file is called, however deep, the lock files included. */
function reachingGhAw(files: readonly FileEntry[]): Set<string> {
  const calls = new Map<string, string[]>();
  for (const file of files) {
    if (!HOME_WORKFLOW.test(file.path)) continue;
    let workflow: unknown;
    try {
      workflow = parseYaml(file.text);
    } catch {
      continue;
    }
    const jobs = isRecord(workflow) && isRecord(workflow["jobs"]) ? Object.values(workflow["jobs"]) : [];
    calls.set(file.path, jobs.flatMap((job) => (isRecord(job) ? (calledWorkflow(job["uses"]) ?? []) : [])));
  }
  const reaching = new Set([...calls.keys()].filter((path) => GH_AW_LOCK.test(path)));
  for (let grew = true; grew; ) {
    grew = false;
    for (const [path, called] of calls) {
      if (!reaching.has(path) && called.some((c) => reaching.has(c))) {
        reaching.add(path);
        grew = true;
      }
    }
  }
  return reaching;
}

function checkWorkflow(file: FileEntry, isSkeleton: boolean, reaching: ReadonlySet<string>): Finding[] {
  const findings: Finding[] = [];
  const finding = (rule: string, message: string) => findings.push({ path: file.path, rule, message });
  const workflow = parse(file, findings);
  if (!workflow) return findings;

  if (triggers(workflow["on"]).includes("pull_request_target")) {
    finding("no-pull-request-target", "is triggered by pull_request_target");
  }

  const jobs: Record<string, Job> = isRecord(workflow["jobs"]) ? (workflow["jobs"] as Record<string, Job>) : {};
  const isLock = GH_AW_LOCK.test(file.path);
  if (!isLock && writes(workflow["permissions"]).length > 0) {
    finding("token-read-only", `grants the run's token write for every job (${writes(workflow["permissions"]).join(", ")})`);
  }
  for (const [id, job] of Object.entries(jobs)) {
    if (!isRecord(job)) continue;

    const called = calledWorkflow(job.uses);
    if (called !== null) {
      const callsLock = GH_AW_LOCK.test(called);
      if (callsLock && !isGuarded(id, jobs, new Set())) {
        finding("agent-login-guard", `job "${id}" calls the gh-aw workflow ${called} without a login guard on github.actor and github.triggering_actor`);
      }
      const problem = callGrantsProblem(job.permissions, reaching.has(called));
      if (problem) finding("gh-aw-grants", `job "${id}" calls ${called} and ${problem}`);
    }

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

    if (!isLock && called === null && writes(job.permissions).length > 0) {
      finding("token-read-only", `job "${id}" grants the run's token write (${writes(job.permissions).join(", ")}): only the gh-aw adapter's generated jobs may`);
    }

    const gate = environmentName(job) === "gate";
    const proxySecret = PROXY_SECRET.test(JSON.stringify(job));
    if (gate || proxySecret) {
      if (!isSkeleton && GATE_JOBS.some((g) => file.path === g.path && id === g.id)) {
        if (!gate) finding("gate-alone", `job "${id}" reads the Proxy reviewer's token outside the gate environment`);
      } else {
        finding("gate-alone", `job "${id}" ${gate ? "uses the gate environment" : "reads the Proxy reviewer's token"}, which only the record job of review and the gate job of preflight may`);
      }
      if (gate && !isGuarded(id, jobs, new Set())) finding("gate-login-guard", `job "${id}" uses the gate environment without a login guard on github.actor and github.triggering_actor`);
    }

    if (!isAgentJob(job)) continue;
    if (environmentName(job) !== "agent") {
      finding("agent-environment", `Agent job "${id}" does not use the agent environment`);
    }
    // A lock file's jobs are guarded, and granted, by the job that calls it.
    if (isLock) continue;
    if (!isGuarded(id, jobs, new Set())) {
      finding("agent-login-guard", `Agent job "${id}" carries no login guard on github.actor and github.triggering_actor`);
    }
    const problem = permissionsProblem(job.permissions);
    if (problem) finding("agent-permissions", `Agent job "${id}" ${problem}`);
  }
  for (const [id, ancestor, condition] of propagatedSkips(jobs)) {
    finding("skip-propagates", `job "${id}" is skipped whenever "${ancestor}" is (${condition}): repeat the condition or say a status function`);
  }
  return findings;
}

/** The condition of a job's `if:`, without `${{ }}` and with its spaces collapsed. */
function condition(job: Job | undefined): string {
  if (!job || typeof job.if !== "string") return "";
  return job.if.trim().replace(/^\$\{\{([\s\S]*)\}\}$/, "$1").replace(/\s+/g, " ").trim();
}

function needsOf(job: Job): string[] {
  const needs = typeof job.needs === "string" ? [job.needs] : Array.isArray(job.needs) ? job.needs : [];
  return needs.filter((need): need is string => typeof need === "string");
}

/**
 * Each job that GitHub skips because a job before it, a dependency's dependency included, was
 * skipped by a condition of its own: one that says no status function and reads no login.
 * Neither job says a status function, and the later one does not repeat the condition.
 */
function propagatedSkips(jobs: Record<string, Job>): [string, string, string][] {
  const skips: [string, string, string][] = [];
  for (const [id, job] of Object.entries(jobs)) {
    if (!isRecord(job) || STATUS_FUNCTION.test(condition(job))) continue;
    const ancestors = new Set<string>();
    const pending = needsOf(job);
    while (pending.length > 0) {
      const need = pending.pop() as string;
      if (ancestors.has(need) || !isRecord(jobs[need])) continue;
      ancestors.add(need);
      pending.push(...needsOf(jobs[need] as Job));
    }
    for (const ancestor of ancestors) {
      const skippedBy = condition(jobs[ancestor]);
      if (skippedBy === "" || STATUS_FUNCTION.test(skippedBy)) continue;
      // A login guard, whole or not (agent-login-guard judges it), is meant to skip what follows.
      if (skippedBy.includes("github.actor")) continue;
      if (condition(job).includes(skippedBy)) continue;
      skips.push([id, ancestor, skippedBy]);
    }
  }
  return skips;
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
  const runsAgent = steps(job).some(
    (s) =>
      (typeof s["run"] === "string" && RUNS_CLAUDE.test(s["run"])) ||
      (typeof s["uses"] === "string" && AGENT_ACTION.test(s["uses"])),
  );
  return runsAgent || (environmentName(job) === "agent" && !isReader(job));
}

const APP_TOKEN_ACTION = /^actions\/create-github-app-token@/;
const SECRET = /\bsecrets\.(\w+)/g;
const AGENT_APP_SECRETS: ReadonlySet<string> = new Set(["AGENT_CLIENT_ID", "AGENT_PRIVATE_KEY"]);

/** A job that mints a token, whose secrets are the agent App's alone, used only to mint read-only tokens. */
function isReader(job: Job): boolean {
  const secretsOf = (value: unknown) => [...JSON.stringify(value ?? null).matchAll(SECRET)].map((m) => m[1]!);
  const { steps: _, ...rest } = job as Record<string, unknown>;
  if (secretsOf(rest).length > 0 || !steps(job).some((step) => secretsOf(step).length > 0)) return false;
  return steps(job).every((step) => {
    const secrets = secretsOf(step);
    if (secrets.length === 0) return true;
    if (!secrets.every((name) => AGENT_APP_SECRETS.has(name))) return false;
    if (typeof step["uses"] !== "string" || !APP_TOKEN_ACTION.test(step["uses"]) || !isRecord(step["with"])) return false;
    const permissions = Object.entries(step["with"]).filter(([key]) => key.startsWith("permission-"));
    return permissions.length > 0 && permissions.every(([, level]) => level === "read");
  });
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

/** The scopes a `permissions` value grants write on; `write-all` counts as all of them. */
function writes(permissions: unknown): string[] {
  if (permissions === "write-all") return ["write-all"];
  return isRecord(permissions) ? Object.entries(permissions).flatMap(([scope, level]) => (level === "write" ? [scope] : [])) : [];
}

/** A calling job grants exactly what the gh-aw jobs ask for when its workflow reaches them, and no write otherwise. */
function callGrantsProblem(permissions: unknown, reachesGhAw: boolean): string | null {
  const granted = isRecord(permissions) ? permissions : {};
  const written = Object.entries(granted).filter(([, level]) => level === "write");
  if (!reachesGhAw) return written.length > 0 ? `grants write (${written.map(([scope]) => scope).join(", ")}) to a workflow that reaches no gh-aw workflow` : null;
  const missing = Object.entries(GH_AW_GRANTS).filter(([scope, level]) => granted[scope] !== level && !(level === "read" && granted[scope] === "write"));
  const extra = written.filter(([scope]) => GH_AW_GRANTS[scope] !== "write");
  const problems = [
    ...(missing.length > 0 ? [`does not grant ${missing.map(([scope, level]) => `${scope}: ${level}`).join(", ")}, which the gh-aw jobs ask for`] : []),
    ...(extra.length > 0 ? [`grants write beyond the gh-aw jobs' (${extra.map(([scope]) => scope).join(", ")})`] : []),
  ];
  return problems.length > 0 ? problems.join("; ") : null;
}

function permissionsProblem(permissions: unknown): string | null {
  if (permissions === undefined) return "declares no job-level permissions";
  if (!isRecord(permissions)) return `has permissions "${String(permissions)}"; list each scope as read or none`;
  const written = Object.entries(permissions)
    .filter(([, level]) => level !== "read" && level !== "none")
    .map(([scope, level]) => `${scope}: ${String(level)}`);
  return written.length > 0 ? `grants more than read: ${written.join(", ")}` : null;
}

