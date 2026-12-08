// The checks of an Architecture pull request that the Catalog consultation leaves out (ADR-0009,
// ADR-0010): the architecture decisions' shape and the Standards they cite, and the repository
// manifest with the Contracts it names. Required checks of a Delivery repository and part of the
// self-checks of the Skills `architecture-decision` and `contract`.
//
// Decisions, `docs/adr/<code>-AD-nnn-<slug>.md`:
// - `id` is `<code>-AD-nnn`, unique, and the file name starts with it;
// - `status` is `accepted` (the Gate accepts the decision as written) or `superseded`;
// - `standards` lists the Standards rules the decision applies and `deviates-from` those it
//   deviates from, each a rule of the Standards at the pinned tag, never both; every deviation
//   is named in the body, where it is argued;
// - `reuses` is a list (the Catalog consultation checks its entries) and `targets` names
//   Targets of the manifest;
// - the body has the sections Context, Decision, Considered options and Consequences, in order.
//
// Manifest, `docs/repositories.yaml`, and Contracts, `docs/contracts/<target>/`:
// - the manifest validates against its schema, which admits no permission, team or ruleset;
// - Target identifiers and repository names are unique;
// - `scaffolder` is an identifier of the Devkit index, and `decision` an architecture decision;
// - `consumes` names other Targets of the manifest that have a Contract;
// - every `service` has a Contract, and every Contract folder is a Target's;
// - a Contract folder holds only `openapi.yaml` (OpenAPI 3.1) and `asyncapi.yaml` (AsyncAPI
//   3.0), and every operation has an identifier unique in the Target, because a Task names an
//   operation as `<target>#<operationId>`.
//
// The snapshot is already read and parsed; the cores report every problem, and an empty list
// means the check passes.

import { Ajv2020 } from "ajv/dist/2020.js";
import type { Problem } from "./coverage.ts";

export const DECISIONS = "docs/adr";
export const MANIFEST = "docs/repositories.yaml";
export const CONTRACTS = "docs/contracts";
export const STATUSES = ["accepted", "superseded"] as const;
export const SECTIONS = ["Context", "Decision", "Considered options", "Consequences"] as const;
export const CONTRACT_FILES = ["openapi.yaml", "asyncapi.yaml"] as const;

/** One decision file: its path, parsed front matter and body. */
export type Decision = { path: string; frontMatter: Record<string, unknown> | null; body: string };

export type DecisionsSnapshot = {
  /** The Bounded context code, from the Specification index. */
  code: string;
  decisions: readonly Decision[];
  /** Every rule identifier of the Standards at the pinned tag, such as `SEC-001`. */
  standardsRules: readonly string[];
  /** The Target identifiers of the manifest; null when there is no readable manifest. */
  targets: readonly string[] | null;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function checkDecisions(snapshot: DecisionsSnapshot): Problem[] {
  const problems: Problem[] = [];
  const rules = new Set(snapshot.standardsRules);
  const targets = snapshot.targets === null ? null : new Set(snapshot.targets);
  const idPattern = new RegExp(`^${snapshot.code}-AD-\\d{3}$`);
  const seen = new Map<string, string>();

  if (snapshot.decisions.length === 0) problems.push({ path: DECISIONS, message: "holds no architecture decision" });
  for (const decision of snapshot.decisions) {
    const at = (message: string): void => {
      problems.push({ path: decision.path, message });
    };
    const fm = decision.frontMatter;
    if (fm === null) {
      at("has no YAML front matter");
      continue;
    }

    const id = fm["id"];
    if (typeof id !== "string" || !idPattern.test(id)) at(`\`id\` must be ${snapshot.code}-AD-nnn, not ${JSON.stringify(id ?? null)}`);
    else {
      const name = decision.path.slice(decision.path.lastIndexOf("/") + 1, -".md".length);
      const slug = name.startsWith(`${id}-`) ? name.slice(id.length + 1) : "";
      if (!SLUG.test(slug)) at(`the file name must be ${id}-<slug>.md, with a kebab-case slug`);
      const other = seen.get(id);
      if (other !== undefined) at(`\`id\` ${id} is also the id of ${other}`);
      else seen.set(id, decision.path);
    }

    const status = fm["status"];
    if (typeof status !== "string" || !(STATUSES as readonly string[]).includes(status)) {
      at(`\`status\` must be one of ${STATUSES.join(", ")}, not ${JSON.stringify(status ?? null)}`);
    }

    const applied = listOf(fm, "standards", at);
    const deviations = listOf(fm, "deviates-from", at);
    for (const [key, list] of [["standards", applied], ["deviates-from", deviations]] as const) {
      for (const rule of list ?? []) {
        if (!rules.has(rule)) at(`\`${key}\` names ${rule}, which is not a rule of the Standards at the pinned tag`);
      }
    }
    for (const rule of deviations ?? []) {
      if (applied?.includes(rule)) at(`${rule} is both applied (\`standards\`) and deviated from (\`deviates-from\`)`);
      if (!decision.body.includes(rule)) at(`deviates from ${rule} without naming it in the body, where the deviation is argued`);
    }

    listOf(fm, "reuses", at);
    const named = listOf(fm, "targets", at);
    if (targets !== null) {
      for (const target of named ?? []) {
        if (!targets.has(target)) at(`\`targets\` names ${target}, which is not a Target of ${MANIFEST}`);
      }
    }

    const missing = missingSections(decision.body);
    if (missing !== null) at(missing);
  }
  return problems;
}

/** The front matter list of strings at `key`; reported and null when absent or malformed. */
function listOf(fm: Record<string, unknown>, key: string, at: (message: string) => void): string[] | null {
  const value = fm[key];
  if (Array.isArray(value) && value.every((v) => typeof v === "string")) return value as string[];
  at(`\`${key}\` must be a list of identifiers, empty when there is none`);
  return null;
}

/** Why the body's `##` sections are not Context, Decision, Considered options and Consequences in order; null when they are. */
function missingSections(body: string): string | null {
  const headings = withoutCodeBlocks(body)
    .split(/\r?\n/)
    .filter((line) => /^##\s/.test(line))
    .map((line) => line.replace(/^##\s+/, "").trim());
  let from = 0;
  for (const section of SECTIONS) {
    const at = headings.indexOf(section, from);
    if (at < 0) return `needs the sections ${SECTIONS.map((s) => `"## ${s}"`).join(", ")}, in this order; "## ${section}" is missing or out of order`;
    from = at + 1;
  }
  return null;
}

function withoutCodeBlocks(text: string): string {
  return text.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");
}

/** The rule identifiers a Standards file defines: headings `### <PREFIX>-nnn <title>`. */
export function standardsRulesOf(text: string): string[] {
  return [...text.matchAll(/^###\s+([A-Z]{2,5}-\d{3})\b/gm)].map((m) => m[1]!);
}

/** One file under `docs/contracts/<target>/`: parsed YAML, or why it does not parse. */
export type ContractFile = { target: string; file: string; value: unknown } | { target: string; file: string; error: string };

export type ManifestSnapshot = {
  /** The parsed manifest, or why it could not be read. */
  manifest: { value: unknown } | { error: string };
  /** The repository manifest schema. */
  schema: object;
  /** Identifiers of the Devkit index. */
  devkit: readonly string[];
  /** The `id` of every architecture decision. */
  decisions: readonly string[];
  contracts: readonly ContractFile[];
};

type ManifestTarget = { id: string; kind: string; repository: string; scaffolder: string; consumes: string[]; decision: string };

export function checkManifest(snapshot: ManifestSnapshot): Problem[] {
  const problems: Problem[] = [];
  const at = (path: string, message: string): void => {
    problems.push({ path, message });
  };

  if ("error" in snapshot.manifest) {
    at(MANIFEST, snapshot.manifest.error);
    return problems;
  }
  const ajv = new Ajv2020({ strict: true, allErrors: true });
  const validate = ajv.compile(snapshot.schema);
  if (!validate(snapshot.manifest.value)) {
    for (const e of validate.errors ?? []) {
      const extra = e.keyword === "additionalProperties" ? ` (${String((e.params as { additionalProperty?: unknown }).additionalProperty)})` : "";
      at(MANIFEST, `${e.instancePath || "/"} ${e.message ?? "is invalid"}${extra}`);
    }
    return problems;
  }

  const targets = (snapshot.manifest.value as { targets: ManifestTarget[] }).targets;
  const byId = new Map<string, ManifestTarget>();
  const repositories = new Set<string>();
  const devkit = new Set(snapshot.devkit);
  const decisions = new Set(snapshot.decisions);
  const contractTargets = new Set(snapshot.contracts.map((c) => c.target));

  for (const target of targets) {
    if (byId.has(target.id)) at(MANIFEST, `the Target ${target.id} is listed more than once`);
    byId.set(target.id, target);
    if (repositories.has(target.repository)) at(MANIFEST, `the repository name ${target.repository} is given to more than one Target`);
    repositories.add(target.repository);
    if (!devkit.has(target.scaffolder)) at(MANIFEST, `${target.id}: the scaffolder ${target.scaffolder} is not in the Devkit index at the pinned tag`);
    if (!decisions.has(target.decision)) at(MANIFEST, `${target.id}: the decision ${target.decision} is not an architecture decision under ${DECISIONS}/`);
    if (target.kind === "service" && !contractTargets.has(target.id)) at(MANIFEST, `${target.id} is a service with no Contract under ${CONTRACTS}/${target.id}/`);
    if (target.kind === "app" && contractTargets.has(target.id)) at(MANIFEST, `${target.id} is an app: only a service has a Contract of its own under ${CONTRACTS}/`);
  }
  for (const target of targets) {
    for (const provider of target.consumes) {
      if (provider === target.id) at(MANIFEST, `${target.id} consumes itself`);
      else if (!byId.has(provider)) at(MANIFEST, `${target.id} consumes ${provider}, which is not a Target of the manifest`);
      else if (!contractTargets.has(provider)) at(MANIFEST, `${target.id} consumes ${provider}, which has no Contract under ${CONTRACTS}/${provider}/`);
    }
  }

  const operations = new Map<string, string>();
  for (const contract of snapshot.contracts) {
    const path = `${CONTRACTS}/${contract.target}/${contract.file}`;
    if (!byId.has(contract.target)) {
      at(path, `${contract.target} is not a Target of the manifest`);
      continue;
    }
    if (!(CONTRACT_FILES as readonly string[]).includes(contract.file)) {
      at(path, `a Contract folder holds only ${CONTRACT_FILES.join(" and ")}`);
      continue;
    }
    if ("error" in contract) {
      at(path, contract.error);
      continue;
    }
    const ids = contract.file === "openapi.yaml" ? openApiOperations(contract.value, path, at) : asyncApiOperations(contract.value, path, at);
    for (const id of ids) {
      const key = `${contract.target}#${id}`;
      const other = operations.get(key);
      if (other !== undefined) at(path, `the operation ${key} is also defined in ${other}`);
      else operations.set(key, path);
    }
  }
  return problems;
}

/** The operation identifiers of one Contract file, OpenAPI or AsyncAPI; none when it is not one. */
export function contractOperations(file: string, value: unknown): string[] {
  const ignore = (): void => {};
  if (file === "openapi.yaml") return openApiOperations(value, file, ignore);
  if (file === "asyncapi.yaml") return asyncApiOperations(value, file, ignore);
  return [];
}

const HTTP_METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];

/** The `operationId` of every operation of an OpenAPI 3.1 document; reports what is wrong. */
function openApiOperations(value: unknown, path: string, at: (path: string, message: string) => void): string[] {
  if (!isRecord(value) || typeof value["openapi"] !== "string" || !/^3\.1\.\d+$/.test(value["openapi"])) {
    at(path, "is not an OpenAPI 3.1 document: `openapi` must be 3.1.x");
    return [];
  }
  const ids: string[] = [];
  let operations = 0;
  const paths = isRecord(value["paths"]) ? value["paths"] : {};
  for (const [route, item] of Object.entries(paths)) {
    if (!isRecord(item)) continue;
    for (const method of HTTP_METHODS) {
      const operation = item[method];
      if (!isRecord(operation)) continue;
      operations += 1;
      const id = operation["operationId"];
      if (typeof id !== "string" || id.trim() === "") at(path, `${method.toUpperCase()} ${route} has no \`operationId\``);
      else ids.push(id);
    }
  }
  if (operations === 0) at(path, "defines no operation under `paths`");
  return ids;
}

/** The keys of `operations` of an AsyncAPI 3.0 document, its operation identifiers; reports what is wrong. */
function asyncApiOperations(value: unknown, path: string, at: (path: string, message: string) => void): string[] {
  if (!isRecord(value) || typeof value["asyncapi"] !== "string" || !/^3\.0\.\d+$/.test(value["asyncapi"])) {
    at(path, "is not an AsyncAPI 3.0 document: `asyncapi` must be 3.0.x");
    return [];
  }
  const operations = value["operations"];
  if (!isRecord(operations) || Object.keys(operations).length === 0) {
    at(path, "defines no operation under `operations`");
    return [];
  }
  return Object.keys(operations);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
