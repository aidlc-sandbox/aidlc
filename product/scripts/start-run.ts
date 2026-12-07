// Executor of start-run (core: core/start-run.ts), called by the home repository's start-run
// workflow. Run from the root of a checkout of the home repository.
//
//   environment
//     Prints, as GITHUB_OUTPUT lines, the operator and the Reference repository at its pinned
//     tag, from the environment file that AIDLC_ENVIRONMENT names.
//   plan <reference checkout> <plan file>
//     Reads the dispatch (CONTEXT, CODE, SPECIFICATION, ACTOR, TRIGGERING_ACTOR, GITHUB_REF,
//     GITHUB_REPOSITORY), the Product configuration, the delivery skeleton, the Standards index
//     and the specification, and asks GitHub with GH_TOKEN whether the repository exists. Prints
//     every refusal and exits non-zero, or writes the plan.
//   create <plan file>
//     With the provisioning App's token (GH_TOKEN): creates the repository, or fails when the
//     name exists.
//   configure <plan file>
//     With a provisioning App token for the new repository (GH_TOKEN) and the App's slug
//     (APP_SLUG): pushes the two commits, then applies the settings, team access, the ruleset,
//     the `agent` environment and Actions retention. The workflow writes the environment's
//     secrets.

import { execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { parse } from "yaml";
import { readEnvironment, readProduct } from "./configuration.ts";
import { withTeamIds } from "./core/ownership.ts";
import { isRepositoryName, planStartRun, specificationPathProblems, STANDARDS_INDEX, type StartRunPlan, type SnapshotFile } from "./core/start-run.ts";
import { call, github, summary } from "./github.ts";

const SKELETON = "product/skeletons/delivery";

function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") throw new Error(`${name} is not set`);
  return value;
}

function readFolder(folder: string): SnapshotFile[] {
  const files: SnapshotFile[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) files.push({ path: relative(folder, full).split(sep).join("/"), text: readFileSync(full, "utf8") });
    }
  };
  walk(folder);
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

function githubOf(environment: unknown): Record<string, unknown> {
  return (environment as { github: Record<string, unknown> }).github;
}

async function environment(): Promise<void> {
  const settings = githubOf(readEnvironment(".", process.env["AIDLC_ENVIRONMENT"]));
  for (const key of ["organization", "operator", "reference_repository", "reference_tag"]) {
    if (typeof settings[key] !== "string") throw new Error(`the environment file has no value for github.${key} yet`);
  }
  output({
    operator: String(settings["operator"]),
    reference_repository: `${String(settings["organization"])}/${String(settings["reference_repository"])}`,
    reference_tag: String(settings["reference_tag"]),
  });
}

/** Step outputs: appended to GITHUB_OUTPUT in Actions, printed elsewhere. */
function output(values: Record<string, string>): void {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}\n`).join("");
  const file = process.env["GITHUB_OUTPUT"];
  if (file) appendFileSync(file, lines);
  else process.stdout.write(lines);
}

async function repositoryExists(token: string, owner: string, name: string): Promise<boolean> {
  const response = await github(token, "GET", `/repos/${owner}/${name}`);
  if (response.status === 200) return true;
  if (response.status === 404) return false;
  throw new Error(`GET /repos/${owner}/${name} answered ${response.status}`);
}

async function plan(referenceRoot: string, planFile: string): Promise<void> {
  const product = readProduct(".");
  const env = readEnvironment(".", process.env["AIDLC_ENVIRONMENT"]);
  const request = { context: required("CONTEXT"), code: required("CODE"), specification: required("SPECIFICATION") };
  const specificationFile = join(referenceRoot, request.specification);
  const specificationText =
    specificationPathProblems(request.specification).length === 0 && existsSync(specificationFile) ? readFileSync(specificationFile, "utf8") : null;
  const organization = String(githubOf(env)["organization"]);

  const result = planStartRun({
    request,
    actor: required("ACTOR"),
    triggeringActor: required("TRIGGERING_ACTOR"),
    ref: required("GITHUB_REF"),
    homeRepository: required("GITHUB_REPOSITORY"),
    product,
    environment: env,
    standardsIndex: parse(readFileSync(join(referenceRoot, STANDARDS_INDEX), "utf8")),
    specificationText,
    skeleton: readFolder(SKELETON),
    repositoryExists: isRepositoryName(request.context) && (await repositoryExists(required("GH_TOKEN"), organization, request.context)),
  });

  if ("refusals" in result) {
    const lines = ["### The Run is refused", "", "Nothing was created.", "", ...result.refusals.map((r) => `- ${r}`)];
    await summary(lines.join("\n"));
    for (const refusal of result.refusals) console.log(`::error title=start-run refused::${refusal.replace(/\n/g, " ")}`);
    process.exitCode = 1;
    return;
  }
  writeFileSync(planFile, `${JSON.stringify(result.plan, null, 2)}\n`);
  console.log(`planned ${result.plan.organization}/${result.plan.name}: ${planFile}`);
  output({ name: result.plan.name });
}

function pushCommits(plan: StartRunPlan, token: string, slug: string, botId: number): void {
  const work = mkdtempSync(join(process.env["RUNNER_TEMP"] ?? tmpdir(), "start-run-"));
  const git = (...args: string[]): void => {
    execFileSync("git", ["-C", work, ...args], { stdio: ["ignore", "inherit", "inherit"] });
  };
  const author = `${slug}[bot]`;
  const email = `${botId}+${slug}[bot]@users.noreply.github.com`;
  git("init", "--quiet", "--initial-branch=main");
  for (const commit of plan.commits) {
    for (const file of commit.files) {
      mkdirSync(dirname(join(work, file.path)), { recursive: true });
      writeFileSync(join(work, file.path), file.text);
    }
    git("add", "--all");
    git("-c", `user.name=${author}`, "-c", `user.email=${email}`, "commit", "--quiet", "--message", commit.message);
  }
  const server = process.env["GITHUB_SERVER_URL"] ?? "https://github.com";
  const basic = Buffer.from(`x-access-token:${token}`).toString("base64");
  git("-c", `http.extraHeader=AUTHORIZATION: basic ${basic}`, "push", "--quiet", `${server}/${plan.organization}/${plan.name}.git`, "main");
}

async function create(planFile: string): Promise<void> {
  const plan = JSON.parse(readFileSync(planFile, "utf8")) as StartRunPlan;
  // POST answers 422 when the name exists: creation never overwrites.
  await call(required("GH_TOKEN"), "POST", `/orgs/${plan.organization}/repos`, plan.create, [201]);
  await summary(`### Delivery repository created\n\n- \`${plan.organization}/${plan.name}\` (${plan.create.visibility})`);
}

async function configure(planFile: string): Promise<void> {
  const plan = JSON.parse(readFileSync(planFile, "utf8")) as StartRunPlan;
  const token = required("GH_TOKEN");
  const slug = required("APP_SLUG");
  const repo = `/repos/${plan.organization}/${plan.name}`;
  const done: string[] = [];

  const bot = (await call(token, "GET", `/users/${encodeURIComponent(`${slug}[bot]`)}`)) as { id: number };
  pushCommits(plan, token, slug, bot.id);
  done.push(...plan.commits.map((c, i) => `commit ${i + 1}: ${c.message.split("\n")[0]} (${c.files.map((f) => `\`${f.path}\``).join(", ")})`));

  await call(token, "PATCH", repo, plan.settings);
  done.push(`settings: ${Object.entries(plan.settings).map(([k, v]) => `${k} \`${v}\``).join(", ")}`);

  const teamIds: Record<string, number> = {};
  for (const { team, permission } of plan.teams) {
    await call(token, "PUT", `/orgs/${plan.organization}/teams/${team}/repos/${plan.organization}/${plan.name}`, { permission });
    teamIds[team] = ((await call(token, "GET", `/orgs/${plan.organization}/teams/${team}`)) as { id: number }).id;
  }
  done.push(`team access: ${plan.teams.map((t) => `\`${t.team}\` ${t.permission}`).join(", ")}`);

  await call(token, "POST", `${repo}/rulesets`, withTeamIds(plan.ruleset, teamIds), [201]);
  done.push(`ruleset \`${plan.ruleset.name}\``);

  const environment = `${repo}/environments/${plan.agentEnvironment.name}`;
  await call(token, "PUT", environment, { deployment_branch_policy: { protected_branches: false, custom_branch_policies: true } });
  for (const name of plan.agentEnvironment.deploymentBranches) {
    await call(token, "POST", `${environment}/deployment-branch-policies`, { name, type: "branch" });
  }
  done.push(`environment \`${plan.agentEnvironment.name}\` admitting ${plan.agentEnvironment.deploymentBranches.map((b) => `\`${b}\``).join(", ")}`);

  await call(token, "PUT", `${repo}/actions/permissions/artifact-and-log-retention`, { days: plan.actionsRetentionDays });
  done.push(`Actions retention ${plan.actionsRetentionDays} days`);

  await summary([...done.map((d) => `- ${d}`), ""].join("\n"));
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "environment" && args.length === 0) await environment();
  else if (command === "plan" && args.length === 2) await plan(args[0]!, args[1]!);
  else if (command === "create" && args.length === 1) await create(args[0]!);
  else if (command === "configure" && args.length === 1) await configure(args[0]!);
  else {
    console.error("usage: start-run.ts environment | plan <reference checkout> <plan file> | create <plan file> | configure <plan file>");
    process.exitCode = 2;
  }
} catch (error) {
  console.log(`::error title=start-run::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
