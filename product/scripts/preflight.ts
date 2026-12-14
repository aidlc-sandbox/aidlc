// The Preflight's executors (core: core/preflight.ts). Both run the same catalog.
//
//   node product/scripts/preflight.ts [--check <id> | --owner <owner>] [--json]
//       [--environment <name>] [--home <owner/name>]
//     The command, run by hand by each owner from the root of a checkout of the home repository,
//     with the caller's own GitHub token: GH_TOKEN, else GITHUB_TOKEN, else `gh auth token`. The
//     environment file is `--environment`, else AIDLC_ENVIRONMENT; the home repository `--home`,
//     else GITHUB_REPOSITORY, else the checkout's `origin`. It only reads and never makes a model
//     request: a check that reads with a secret of a home environment answers `check by hand:
//     run the preflight workflow with <id>`. Prints the report as a Markdown table, or with
//     `--json` the same result as JSON, and exits 1 when the Preflight is red.
//
// The `preflight` workflow, started by hand, one job per home environment:
//
//   node product/scripts/preflight.ts guard
//     No secret. Reads the selection (CHECK, OWNER, where `all` is every owner) and the environment file AIDLC_ENVIRONMENT
//     names, and writes to GITHUB_OUTPUT the logins admitted (`actors`), the jobs that have
//     checks to run (`jobs`) and the CLI to install for the model request, `claude-code` or
//     `copilot` (`cli`), at the version the environment file pins (`cli_version`); both are
//     empty when there is no request to make.
//   node product/scripts/preflight.ts job <environment> <file>
//     In the job of that environment, runs the selected checks that belong to it and writes
//     their results to <file>. A read is made with what the key names: a path with GH_TOKEN (the
//     provisioning App's read-only token), `PROXY_REVIEWER_TOKEN <path>` with that secret,
//     `AGENT_PRIVATE_KEY <path>` and `PROVISIONING_PRIVATE_KEY <path>` with the token the step
//     minted from that key (AGENT_APP_TOKEN, PROVISIONING_APP_TOKEN), `JIRA_API_TOKEN <path>`
//     with the scripts' Jira token, and `<model token> model <alias>` as one minimal request
//     through the runtime's CLI: Claude Code's, or Copilot's on `engine: copilot`. Only GETs are
//     made, and one POST that reads, the Jira workflow `jira-site.ts plan` reads too.
//   node product/scripts/preflight.ts report <folder>
//     No secret. Merges the jobs' results found under <folder>, names a selected check no job
//     reported as a `fail`, writes the report to the job summary and exits 1 when it is red.

import { execFile, execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { frontMatterOf } from "./artifacts.ts";
import { readEnvironment, readProduct } from "./configuration.ts";
import {
  evaluateCheck,
  HOME_ENVIRONMENTS,
  jobOf,
  JIRA_SITE,
  mergedResults,
  modelToken,
  workflowPlan,
  preflightReport,
  selectChecks,
  type Answer,
  type Check,
  type CheckResult,
  type HomeEnvironment,
  type PreflightContext,
  valueAt,
} from "./core/preflight.ts";
import { siteInputs } from "./core/jira-site.ts";
import { github } from "./github.ts";
import { jiraClient } from "./jira.ts";
import { siteSnapshot } from "./jira-site-snapshot.ts";
import { required } from "./repository.ts";

const ROUNDS = 20;
const PARALLEL = 8;
const ROOT = process.cwd();

/** The model aliases the Agent definitions name. */
function models(): string[] {
  const folder = join(ROOT, "product/agents");
  const aliases = readdirSync(folder)
    .filter((f) => f.endsWith(".md"))
    .map((f) => frontMatterOf(readFileSync(join(folder, f), "utf8"))?.["model"])
    .filter((m): m is string => typeof m === "string");
  return [...new Set(aliases)].sort();
}

function selection(check: string | undefined, owner: string | undefined): { id?: string; owner?: string } {
  if (check && owner) throw new Error("give a check or an owner, not both");
  return { ...(check ? { id: check } : {}), ...(owner ? { owner } : {}) };
}

/** Evaluates the checks, reading what they ask for, until each has a result. */
async function evaluate(checks: readonly Check[], context: PreflightContext, read: (key: string) => Promise<Answer>): Promise<CheckResult[]> {
  const reads: Record<string, Answer> = {};
  const results = new Map<string, CheckResult>();
  for (let round = 0; results.size < checks.length; round++) {
    if (round === ROUNDS) throw new Error(`the checks still read after ${ROUNDS} rounds: ${checks.filter((c) => !results.has(c.id)).map((c) => c.id).join(", ")}`);
    const needed = new Set<string>();
    for (const check of checks.filter((c) => !results.has(c.id))) {
      const evaluation = evaluateCheck(check, context, reads);
      if ("need" in evaluation) evaluation.need.forEach((key) => needed.add(key));
      else results.set(check.id, evaluation);
    }
    const keys = [...needed];
    for (let i = 0; i < keys.length; i += PARALLEL) {
      await Promise.all(keys.slice(i, i + PARALLEL).map(async (key) => (reads[key] = await read(key))));
    }
  }
  return checks.map((c) => results.get(c.id)!);
}

async function githubRead(token: string | undefined, path: string, what: string): Promise<Answer> {
  if (!token) return { status: 0, body: `no token: ${what} was not minted` };
  const response = await github(token, "GET", path);
  return { status: response.status, body: response.body, expiration: response.expiration };
}

// ---------------------------------------------------------------------------------------------
// The command.

async function command(): Promise<void> {
  const { values } = parseArgs({
    options: {
      check: { type: "string" },
      owner: { type: "string" },
      json: { type: "boolean", default: false },
      environment: { type: "string" },
      home: { type: "string" },
    },
  });
  const environmentName = values.environment ?? process.env["AIDLC_ENVIRONMENT"];
  const environment = readEnvironment(ROOT, environmentName);
  const context: PreflightContext = {
    product: readProduct(ROOT),
    environment,
    environmentName: environmentName!,
    home: values.home ?? process.env["GITHUB_REPOSITORY"] ?? homeFromOrigin(),
    now: new Date().toISOString(),
    executor: "command",
    models: models(),
  };
  const token = process.env["GH_TOKEN"] || process.env["GITHUB_TOKEN"] || execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim();
  const checks = selectChecks(selection(values.check, values.owner), environment);
  const report = preflightReport(await evaluate(checks, context, (path) => githubRead(token, path, "the caller's token")));
  console.log(values.json ? JSON.stringify({ red: report.red, results: report.results }, null, 2) : report.markdown);
  process.exitCode = report.red ? 1 : 0;
}

/** `owner/name` of the checkout's `origin` on GitHub. */
function homeFromOrigin(): string {
  const url = execFileSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" }).trim();
  const match = url.match(/[/:]([^/:]+\/[^/]+?)(?:\.git)?$/);
  if (!match) throw new Error(`the home repository is not in origin's URL ${url}: give --home`);
  return match[1]!;
}

// ---------------------------------------------------------------------------------------------
// The workflow.

function workflowContext(): PreflightContext {
  const name = required("AIDLC_ENVIRONMENT");
  return {
    product: readProduct(ROOT),
    environment: readEnvironment(ROOT, name),
    environmentName: name,
    home: required("GITHUB_REPOSITORY"),
    now: new Date().toISOString(),
    executor: "workflow",
    models: models(),
  };
}

function selectedChecks(context: PreflightContext): Check[] {
  const owner = process.env["OWNER"]?.trim();
  return selectChecks(selection(process.env["CHECK"]?.trim() || undefined, owner && owner !== "all" ? owner : undefined), context.environment);
}

function output(values: Record<string, string>): void {
  const file = required("GITHUB_OUTPUT");
  for (const [key, value] of Object.entries(values)) appendFileSync(file, `${key}=${value}\n`);
}

function guard(): void {
  const context = workflowContext();
  const checks = selectedChecks(context);
  const operator = valueAt(context.environment, "github.operator");
  if (typeof operator !== "string") throw new Error("github.operator has no value: nobody may start the preflight workflow");
  const { jobs, modelRequest } = workflowPlan(checks, context.environment);
  output({ actors: JSON.stringify([operator]), jobs: JSON.stringify(jobs), cli: modelRequest?.cli ?? "", cli_version: modelRequest?.version ?? "" });
  console.log(`${checks.length} checks: ${jobs.map((job) => `${job} ${checks.filter((c) => jobOf(c) === job).length}`).join(", ")}`);
}

async function job(environmentName: string, file: string): Promise<void> {
  if (!(HOME_ENVIRONMENTS as readonly string[]).includes(environmentName)) throw new Error(`no job is called ${environmentName}: the jobs are ${HOME_ENVIRONMENTS.join(", ")}`);
  const context = workflowContext();
  const checks = selectedChecks(context).filter((c) => jobOf(c) === (environmentName as HomeEnvironment));
  const results = (await evaluate(checks, context, (key) => readInWorkflow(key, context))).map((r) => ({ ...r, detail: redacted(r.detail) }));
  writeFileSync(file, `${JSON.stringify(results, null, 2)}\n`);
  for (const r of results) console.log(`${r.outcome}: ${r.id}`);
}

/** The secrets a job holds, as its step's environment gives them. */
const SECRETS = ["GH_TOKEN", "AGENT_APP_TOKEN", "PROVISIONING_APP_TOKEN", "PROXY_REVIEWER_TOKEN", "JIRA_API_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN", "ANTHROPIC_API_KEY", "COPILOT_GITHUB_TOKEN"];

/** A detail with every secret's value taken out: an answer that quotes its credential reaches no artifact or summary. */
function redacted(detail: string): string {
  return SECRETS.map((name) => process.env[name]).reduce<string>((text, value) => (value && value.length >= 8 ? text.split(value).join("***") : text), detail);
}

async function readInWorkflow(key: string, context: PreflightContext): Promise<Answer> {
  if (key.startsWith("/")) return githubRead(process.env["GH_TOKEN"], key, "the provisioning App's token");
  const space = key.indexOf(" ");
  if (space < 1) throw new Error(`the core asked for ${JSON.stringify(key)}, which is neither a path nor a secret's read`);
  const secret = key.slice(0, space);
  const rest = key.slice(space + 1);
  if (secret === "PROXY_REVIEWER_TOKEN") return githubRead(process.env["PROXY_REVIEWER_TOKEN"], rest, "PROXY_REVIEWER_TOKEN");
  if (secret === "AGENT_PRIVATE_KEY") return githubRead(process.env["AGENT_APP_TOKEN"], rest, "the agent App's token");
  if (secret === "PROVISIONING_PRIVATE_KEY") return githubRead(process.env["PROVISIONING_APP_TOKEN"], rest, "the provisioning App's token");
  if (secret === "JIRA_API_TOKEN") return jiraRead(rest, context);
  if (secret === modelToken(context.environment) && rest.startsWith("model ")) return modelRequest(secret, rest.slice("model ".length));
  throw new Error(`no reader for ${secret}`);
}

async function jiraRead(path: string, context: PreflightContext): Promise<Answer> {
  const env = context.environment as { jira: { cloud_id: string; authentication: "basic" | "bearer" } };
  const jira = jiraClient(env.jira.cloud_id, env.jira.authentication, required("JIRA_API_TOKEN"), process.env["JIRA_EMAIL"]);
  try {
    if (path === JIRA_SITE) {
      const inputs = siteInputs(context.environment);
      if ("refusals" in inputs) return { status: 200, body: null };
      return { status: 200, body: await siteSnapshot(jira, inputs) };
    }
    const response = await jira.request("GET", `${jira.base}${path}`);
    return { status: response.status, body: response.body };
  } catch (error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status !== "number") throw error;
    return { status, body: (error as Error).message.slice(0, 200) };
  }
}

/** Runs a CLI in an empty folder with only the environment it is given; never throws. */
async function runCli(file: string, args: readonly string[], env: Record<string, string>): Promise<{ code: number; stdout: string; stderr: string }> {
  const folder = mkdtempSync(join(tmpdir(), "model-request-"));
  try {
    return await new Promise((resolve) => {
      const child = execFile(file, args, { cwd: folder, env: { PATH: process.env["PATH"] ?? "", HOME: process.env["HOME"] ?? folder, ...env }, timeout: 180_000, maxBuffer: 4_000_000 }, (error, stdout, stderr) =>
        resolve({ code: error ? (typeof error.code === "number" ? error.code : 1) : 0, stdout, stderr }),
      );
      child.stdin?.end();
    });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const PROMPT = "Answer with the single word: ready";

/** One minimal request, one line and one turn, through the runtime's pinned CLI, with no tool and no instruction file. */
async function modelRequest(token: string, alias: string): Promise<Answer> {
  const value = process.env[token];
  if (!value) return { status: 0, body: `${token} is empty in the agent environment` };
  const secret = { [token]: value };
  const tail = (text: string): string => text.trim().split("\n").slice(-3).join(" ");
  if (token === "COPILOT_GITHUB_TOKEN") {
    // The CLI errors when the organization's Copilot catalog has no such model (Early check 2).
    const { code, stdout, stderr } = await runCli("copilot", ["-p", PROMPT, "--model", alias, "--silent"], { ...secret, COPILOT_AUTO_UPDATE: "false" });
    if (code === 0) return { status: 200, body: { result: tail(stdout), models: [alias] } };
    return { status: code, body: tail(`${stdout}\n${stderr}`) || `the CLI exited with ${code}` };
  }
  const args = ["-p", PROMPT, "--model", alias, "--max-turns", "1", "--output-format", "json", "--tools", "", "--strict-mcp-config", "--disable-slash-commands", "--setting-sources", ""];
  const { code, stdout, stderr } = await runCli("claude", args, { ...secret, CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1" });
  type Result = { is_error?: boolean; result?: string; modelUsage?: Record<string, unknown> };
  const result = ((): Result | null => {
    try {
      return JSON.parse(stdout) as Result;
    } catch {
      return null; // Not the CLI's JSON: the error is on stderr.
    }
  })();
  if (code === 0 && result && result.is_error === false) return { status: 200, body: { result: result.result, models: Object.keys(result.modelUsage ?? {}) } };
  return { status: code || 1, body: result?.result ?? (tail(stderr) || `the CLI exited with ${code}`) };
}

async function report(folder: string): Promise<void> {
  const context = workflowContext();
  const reported = filesUnder(folder)
    .filter((f) => f.endsWith(".json"))
    .flatMap((file) => JSON.parse(readFileSync(file, "utf8")) as CheckResult[]);
  const { red, markdown } = preflightReport(mergedResults(selectedChecks(context), reported));
  console.log(markdown);
  const summary = process.env["GITHUB_STEP_SUMMARY"];
  if (summary) appendFileSync(summary, `${markdown}\n`);
  process.exitCode = red ? 1 : 0;
}

function filesUnder(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesUnder(join(folder, entry.name)) : [join(folder, entry.name)]));
}

// ---------------------------------------------------------------------------------------------

const [mode, ...rest] = process.argv.slice(2);
if (mode === "guard") guard();
else if (mode === "job") await job(rest[0] ?? "", rest[1] ?? "");
else if (mode === "report") await report(rest[0] ?? "");
else await command();
