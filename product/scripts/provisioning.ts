// Executor of provisioning (core: core/provisioning.ts), called by the home repository's
// provisioning workflow. Run from the root of a checkout of the home repository.
//
//   dispatch
//     Reads the dispatch (PAYLOAD_REPOSITORY, ACTOR, TRIGGERING_ACTOR, GITHUB_REF) and the
//     environment file that AIDLC_ENVIRONMENT names. Prints every refusal and exits non-zero, or
//     prints, as GITHUB_OUTPUT lines, the Delivery repository, the Reference repository at its
//     pinned tag, and the admitted actors.
//   plan <delivery checkout> <reference checkout> <plan file>
//     With the Delivery repository (DELIVERY) checked out at main and the Reference repository at
//     its pinned tag, reads the manifest, the decisions and the Contracts, and asks GitHub with
//     GH_TOKEN for the rules of the Delivery repository's main and for every repository the
//     manifest names. Runs each new Target's rename script, then prints every refusal and exits
//     non-zero, or writes the plan and prints the names of the repositories to create.
//   create <plan file>
//     With the provisioning App's token (GH_TOKEN): creates each repository, or fails when a
//     name exists.
//   configure <plan file>
//     With a provisioning App token for the new repositories (GH_TOKEN) and the App's slug
//     (APP_SLUG): pushes each first commit, then applies the baseline. The workflow writes the
//     environments' secrets.

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { frontMatterOf } from "./artifacts.ts";
import { readEnvironment, readProduct } from "./configuration.ts";
import { CONTRACTS, DECISIONS, MANIFEST, type ContractFile } from "./core/architecture.ts";
import {
  deliveryOfDispatch,
  planProvisioning,
  provisioningActors,
  STUB,
  targetsToCreate,
  WITHOUT_EXAMPLE,
  type ExistingRepository,
  type ProvisioningPlan,
  type ProvisioningSnapshot,
} from "./core/provisioning.ts";
import type { SnapshotFile } from "./core/repository-plan.ts";
import { call, github, summary } from "./github.ts";
import { configureRepository, createRepository, output, readFolder, required } from "./repository.ts";

const OVERLAY = "product/skeletons/target-overlay";
const SCHEMA = "product/schemas/repository-manifest.schema.json";

function environmentFile(): unknown {
  return readEnvironment(".", process.env["AIDLC_ENVIRONMENT"]);
}

async function refuse(refusals: string[]): Promise<void> {
  await summary(["### Provisioning is refused", "", "Nothing was created.", "", ...refusals.map((r) => `- ${r}`), ""].join("\n"));
  for (const refusal of refusals) console.log(`::error title=provisioning refused::${refusal.replace(/\n/g, " ")}`);
  process.exitCode = 1;
}

async function dispatch(): Promise<void> {
  const env = environmentFile();
  const result = deliveryOfDispatch({
    repository: process.env["PAYLOAD_REPOSITORY"] ?? null,
    actor: required("ACTOR"),
    triggeringActor: required("TRIGGERING_ACTOR"),
    ref: required("GITHUB_REF"),
    environment: env,
  });
  if ("refusals" in result) return refuse(result.refusals);
  const settings = (env as { github: Record<string, unknown> }).github;
  for (const key of ["reference_repository", "reference_tag"]) {
    if (typeof settings[key] !== "string") return refuse([`the environment file has no value for github.${key} yet`]);
  }
  output({
    delivery: result.delivery,
    delivery_name: result.delivery.split("/")[1]!,
    reference_repository: `${String(settings["organization"])}/${String(settings["reference_repository"])}`,
    reference_tag: String(settings["reference_tag"]),
    actors: JSON.stringify(provisioningActors(env)),
  });
}

function readYaml(file: string): { value: unknown } | { error: string } {
  try {
    return { value: parse(readFileSync(file, "utf8")) as unknown };
  } catch (error) {
    return { error: `does not parse as YAML: ${(error as Error).message.split("\n")[0]}` };
  }
}

function decisionIds(root: string): string[] {
  const dir = join(root, DECISIONS);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .map((name) => frontMatterOf(readFileSync(join(dir, name), "utf8"))?.["id"])
    .filter((id): id is string => typeof id === "string");
}

function contractsOf(root: string): { parsed: ContractFile[]; texts: SnapshotFile[] } {
  const parsed: ContractFile[] = [];
  const texts: SnapshotFile[] = [];
  const dir = join(root, CONTRACTS);
  if (!existsSync(dir)) return { parsed, texts };
  for (const target of readdirSync(dir).sort()) {
    if (!statSync(join(dir, target)).isDirectory()) {
      parsed.push({ target, file: "", error: "is a file: a Contract lives in a folder named after its Target" });
      continue;
    }
    for (const file of readdirSync(join(dir, target)).sort()) {
      const path = join(dir, target, file);
      if (!statSync(path).isFile()) continue;
      const result = readYaml(path);
      parsed.push("value" in result ? { target, file, value: result.value } : { target, file, error: result.error });
      texts.push({ path: `${target}/${file}`, text: readFileSync(path, "utf8") });
    }
  }
  return { parsed, texts };
}

async function existingRepositories(token: string, organization: string, manifest: { value: unknown } | { error: string }): Promise<Record<string, ExistingRepository>> {
  const targets = "value" in manifest ? (manifest.value as { targets?: unknown } | null)?.targets : undefined;
  const names = Array.isArray(targets) ? targets.map((t) => (t as { repository?: unknown } | null)?.repository).filter((n): n is string => typeof n === "string" && /^[a-z0-9-]+$/.test(n)) : [];
  const existing: Record<string, ExistingRepository> = {};
  for (const name of [...new Set(names)]) {
    const repository = await github(token, "GET", `/repos/${organization}/${name}`);
    if (repository.status === 404) continue;
    if (repository.status !== 200) throw new Error(`GET /repos/${organization}/${name} answered ${repository.status}`);
    const stub = await github(token, "GET", `/repos/${organization}/${name}/contents/${STUB}`);
    const content = (stub.body as { content?: unknown } | null)?.content;
    existing[name] = { stub: stub.status === 200 && typeof content === "string" ? Buffer.from(content, "base64").toString("utf8") : null };
  }
  return existing;
}

async function plan(deliveryRoot: string, referenceRoot: string, planFile: string): Promise<void> {
  const token = required("GH_TOKEN");
  const delivery = required("DELIVERY");
  const env = environmentFile();
  const organization = String((env as { github: Record<string, unknown> }).github["organization"]);
  const manifest = existsSync(join(deliveryRoot, MANIFEST)) ? readYaml(join(deliveryRoot, MANIFEST)) : { error: "is missing at main" };
  const contracts = contractsOf(deliveryRoot);
  const rules = await call(token, "GET", `/repos/${delivery}/rules/branches/main`);
  const stubFile = join(deliveryRoot, STUB);

  const snapshot: ProvisioningSnapshot = {
    homeRepository: required("GITHUB_REPOSITORY"),
    product: readProduct("."),
    environment: env,
    delivery,
    mainRules: Array.isArray(rules) ? rules : [],
    deliveryStub: existsSync(stubFile) ? readFileSync(stubFile, "utf8") : null,
    manifest,
    manifestSchema: JSON.parse(readFileSync(SCHEMA, "utf8")) as object,
    decisions: decisionIds(deliveryRoot),
    contracts: contracts.parsed,
    contractTexts: contracts.texts,
    devkitIndex: parse(readFileSync(join(referenceRoot, "devkit/index.yaml"), "utf8")),
    existing: await existingRepositories(token, organization, manifest),
    overlay: readFolder(OVERLAY),
  };

  const targets = targetsToCreate(snapshot);
  if ("refusals" in targets) return refuse(targets.refusals);

  const scaffolds: Record<string, SnapshotFile[]> = {};
  for (const target of targets.create) {
    const destination = join(mkdtempSync(join(process.env["RUNNER_TEMP"] ?? tmpdir(), "scaffold-")), target.repository);
    const script = join(referenceRoot, target.scaffolderPath, "rename.ts");
    if (!existsSync(script)) return refuse([`${target.id}: the scaffolder ${target.scaffolder} has no rename.ts in ${target.scaffolderPath}`]);
    execFileSync(process.execPath, [script, WITHOUT_EXAMPLE, target.id, destination], { stdio: ["ignore", "inherit", "inherit"] });
    scaffolds[target.id] = readFolder(destination);
  }

  const result = planProvisioning(snapshot, scaffolds);
  if ("refusals" in result) return refuse(result.refusals);
  writeFileSync(planFile, `${JSON.stringify(result.plan, null, 2)}\n`);
  const lines = [
    `### Provisioning of \`${delivery}\``,
    "",
    ...result.plan.targets.map((t) => `- to create: \`${t.organization}/${t.name}\`, the ${t.kind} \`${t.target}\` (${t.commits[0]!.files.length} files in its first commit)`),
    ...result.plan.provisioned.map((id) => `- already a Target of \`${delivery}\`, left alone: \`${id}\``),
    result.plan.targets.length === 0 ? "\nNothing to create." : "",
  ];
  await summary(lines.join("\n"));
  output({ names: result.plan.targets.map((t) => t.name).join(","), count: String(result.plan.targets.length) });
}

async function create(planFile: string): Promise<void> {
  const plan = JSON.parse(readFileSync(planFile, "utf8")) as ProvisioningPlan;
  const token = required("GH_TOKEN");
  for (const target of plan.targets) {
    await createRepository(token, target);
    await summary(`- created \`${target.organization}/${target.name}\` (${target.create.visibility})`);
  }
}

async function configure(planFile: string): Promise<void> {
  const plan = JSON.parse(readFileSync(planFile, "utf8")) as ProvisioningPlan;
  for (const target of plan.targets) {
    const done = await configureRepository(required("GH_TOKEN"), required("APP_SLUG"), target);
    await summary([`#### \`${target.organization}/${target.name}\``, "", ...done.map((d) => `- ${d}`), ""].join("\n"));
  }
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "dispatch" && args.length === 0) await dispatch();
  else if (command === "plan" && args.length === 3) await plan(args[0]!, args[1]!, args[2]!);
  else if (command === "create" && args.length === 1) await create(args[0]!);
  else if (command === "configure" && args.length === 1) await configure(args[0]!);
  else {
    console.error("usage: provisioning.ts dispatch | plan <delivery checkout> <reference checkout> <plan file> | create <plan file> | configure <plan file>");
    process.exitCode = 2;
  }
} catch (error) {
  console.log(`::error title=provisioning::${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
