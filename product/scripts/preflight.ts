// The Preflight's command (core: core/preflight.ts). Run by hand by each owner, from the root of
// a checkout of the home repository, with the caller's own GitHub token. It only reads, and
// never makes a model request. A check that reads with a secret of a home environment answers
// `check by hand: run the preflight workflow with <id>`.
//
//   node product/scripts/preflight.ts [--check <id> | --owner <owner>] [--json]
//       [--environment <name>] [--home <owner/name>]
//
// The environment file is `--environment`, else AIDLC_ENVIRONMENT. The home repository is
// `--home`, else GITHUB_REPOSITORY, else the checkout's `origin`. The token is GH_TOKEN, else
// GITHUB_TOKEN, else `gh auth token`. Prints the report as a Markdown table, or with `--json` the
// same result as JSON, and exits 1 when the Preflight is red.

import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { readEnvironment, readProduct } from "./configuration.ts";
import { evaluateCheck, preflightReport, selectChecks, type Answer, type CheckResult, type PreflightContext } from "./core/preflight.ts";
import { github } from "./github.ts";

const ROUNDS = 20;
const PARALLEL = 8;

const { values } = parseArgs({
  options: {
    check: { type: "string" },
    owner: { type: "string" },
    json: { type: "boolean", default: false },
    environment: { type: "string" },
    home: { type: "string" },
  },
});
if (values.check !== undefined && values.owner !== undefined) throw new Error("give --check or --owner, not both");

const root = process.cwd();
const environmentName = values.environment ?? process.env["AIDLC_ENVIRONMENT"];
const environment = readEnvironment(root, environmentName);
const context: PreflightContext = {
  product: readProduct(root),
  environment,
  environmentName: environmentName!,
  home: values.home ?? process.env["GITHUB_REPOSITORY"] ?? homeFromOrigin(),
  now: new Date().toISOString(),
  executor: "command",
};
const token = process.env["GH_TOKEN"] || process.env["GITHUB_TOKEN"] || execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim();

const checks = selectChecks({ ...(values.check ? { id: values.check } : {}), ...(values.owner ? { owner: values.owner } : {}) }, environment);
const reads: Record<string, Answer> = {};
const results = new Map<string, CheckResult>();

for (let round = 0; results.size < checks.length; round++) {
  if (round === ROUNDS) throw new Error(`the checks still read after ${ROUNDS} rounds: ${checks.filter((c) => !results.has(c.id)).map((c) => c.id).join(", ")}`);
  const needed = new Set<string>();
  for (const check of checks.filter((c) => !results.has(c.id))) {
    const evaluation = evaluateCheck(check, context, reads);
    if ("need" in evaluation) evaluation.need.forEach((path) => needed.add(path));
    else results.set(check.id, evaluation);
  }
  const paths = [...needed];
  for (let i = 0; i < paths.length; i += PARALLEL) {
    await Promise.all(
      paths.slice(i, i + PARALLEL).map(async (path) => {
        const response = await github(token, "GET", path);
        reads[path] = { status: response.status, body: response.body, expiration: response.expiration };
      }),
    );
  }
}

const report = preflightReport(checks.map((c) => results.get(c.id)!));
console.log(values.json ? JSON.stringify({ red: report.red, results: report.results }, null, 2) : report.markdown);
process.exitCode = report.red ? 1 : 0;

/** `owner/name` of the checkout's `origin` on GitHub. */
function homeFromOrigin(): string {
  const url = execFileSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" }).trim();
  const match = url.match(/[/:]([^/:]+\/[^/]+?)(?:\.git)?$/);
  if (!match) throw new Error(`the home repository is not in origin's URL ${url}: give --home`);
  return match[1]!;
}
