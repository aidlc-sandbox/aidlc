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

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { readEnvironment, readProduct } from "./configuration.ts";
import { isRepositoryName, planStartRun, specificationPathProblems, STANDARDS_INDEX, type StartRunPlan } from "./core/start-run.ts";
import { github, summary } from "./github.ts";
import { configureRepository, createRepository, output, readFolder, required } from "./repository.ts";

const SKELETON = "product/skeletons/delivery";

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

async function create(planFile: string): Promise<void> {
  const plan = JSON.parse(readFileSync(planFile, "utf8")) as StartRunPlan;
  await createRepository(required("GH_TOKEN"), plan);
  await summary(`### Delivery repository created\n\n- \`${plan.organization}/${plan.name}\` (${plan.create.visibility})`);
}

async function configure(planFile: string): Promise<void> {
  const plan = JSON.parse(readFileSync(planFile, "utf8")) as StartRunPlan;
  const done = await configureRepository(required("GH_TOKEN"), required("APP_SLUG"), plan);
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
