// Executor helpers that start-run and provisioning share (core: core/repository-plan.ts): read a
// folder of the product as files, create a planned repository, push its commits and apply its
// baseline. The environment's secrets are written by the workflows with `gh secret set`.

import { execFileSync } from "node:child_process";
import { appendFileSync, chmodSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { withTeamIds } from "./core/ownership.ts";
import type { RepositoryPlan, SnapshotFile } from "./core/repository-plan.ts";
import { call } from "./github.ts";

export function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") throw new Error(`${name} is not set`);
  return value;
}

/** Step outputs: appended to GITHUB_OUTPUT in Actions, printed elsewhere. */
export function output(values: Record<string, string>): void {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}\n`).join("");
  const file = process.env["GITHUB_OUTPUT"];
  if (file) appendFileSync(file, lines);
  else process.stdout.write(lines);
}

/** Every file under a folder, paths relative to it, in order; an executable file is marked. */
export function readFolder(folder: string): SnapshotFile[] {
  const files: SnapshotFile[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const file: SnapshotFile = { path: relative(folder, full).split(sep).join("/"), text: readFileSync(full, "utf8") };
        if ((statSync(full).mode & 0o111) !== 0) file.executable = true;
        files.push(file);
      }
    }
  };
  walk(folder);
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

/** Creates the repository. POST answers 422 when the name exists: creation never overwrites. */
export async function createRepository(token: string, plan: RepositoryPlan): Promise<void> {
  await call(token, "POST", `/orgs/${plan.organization}/repos`, plan.create, [201]);
}

function pushCommits(plan: RepositoryPlan, token: string, slug: string, botId: number): void {
  const work = mkdtempSync(join(process.env["RUNNER_TEMP"] ?? tmpdir(), `${plan.name}-`));
  const git = (...args: string[]): void => {
    execFileSync("git", ["-C", work, ...args], { stdio: ["ignore", "inherit", "inherit"] });
  };
  const author = `${slug}[bot]`;
  const email = `${botId}+${slug}[bot]@users.noreply.github.com`;
  git("init", "--quiet", "--initial-branch=main");
  git("config", "core.fileMode", "true");
  for (const commit of plan.commits) {
    for (const file of commit.files) {
      const path = join(work, file.path);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, file.text);
      chmodSync(path, file.executable ? 0o755 : 0o644);
    }
    git("add", "--all");
    git("-c", `user.name=${author}`, "-c", `user.email=${email}`, "commit", "--quiet", "--message", commit.message);
  }
  const server = process.env["GITHUB_SERVER_URL"] ?? "https://github.com";
  const basic = Buffer.from(`x-access-token:${token}`).toString("base64");
  git("-c", `http.extraHeader=AUTHORIZATION: basic ${basic}`, "push", "--quiet", `${server}/${plan.organization}/${plan.name}.git`, "main");
}

/**
 * With a token of the creating App for the new repository and the App's slug: pushes the
 * commits, then applies the settings, team access, the ruleset, the `agent` environment and
 * Actions retention. Returns what was done, one line each, for the job summary.
 */
export async function configureRepository(token: string, slug: string, plan: RepositoryPlan): Promise<string[]> {
  const repo = `/repos/${plan.organization}/${plan.name}`;
  const done: string[] = [];

  const bot = (await call(token, "GET", `/users/${encodeURIComponent(`${slug}[bot]`)}`)) as { id: number };
  pushCommits(plan, token, slug, bot.id);
  done.push(...plan.commits.map((c, i) => `commit ${i + 1}: ${c.message.split("\n")[0]} (${c.files.length} files)`));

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
  return done;
}
