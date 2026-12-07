// The Product configuration is the single source (ADR-0010), so a broken one is caught here,
// on every push, and not by a failed Run.
//
// - every JSON Schema under product/schemas/ compiles;
// - product/config/product.yaml validates against product.schema.json;
// - both environment files exist and validate against environment.schema.json;
// - every Agent definition's front matter validates against agent-definition.schema.json,
//   its `name` is its file name, every Skill it names exists under product/skills/, every
//   command prefix can become a Claude Code allow rule, every `writes` glob can be read by
//   the adapter's path check, and every kind in `reads` is defined by the index files of the
//   Reference repository at its pinned tag, which the `test` workflow checks out into
//   `.reference/`. Without that checkout a definition that reads anything is reported;
// - the Planning and Stories Agents read no kind of the Catalog (ADR-0009).
//
// The repository manifest lives in Delivery repositories; its schema is exercised by the
// tests through validateAgainst().

import { Ajv2020, type ErrorObject, type ValidateFunction } from "ajv/dist/2020.js";
import { parse as parseYaml } from "yaml";
import { isCommandPrefix } from "../product/scripts/core/claude-code-flags.ts";
import { writesProblems } from "../product/scripts/core/path-check.ts";
import { REFERENCE_INDEXES, referenceIndexes, unknownKinds, type ReferenceIndexes } from "../product/scripts/core/reference-reads.ts";
import { splitFrontMatter } from "./front-matter.ts";
import type { FileEntry, Finding } from "./snapshot.ts";

export const SCHEMAS = "product/schemas/";
export const PRODUCT_YAML = "product/config/product.yaml";
export const ENVIRONMENTS = "product/config/environments/";
export const ENVIRONMENT_NAMES = ["corporate", "sandbox"] as const;
export const AGENTS = "product/agents/";
const SKILLS = "product/skills/";
/** The Agents that never see the Catalog (ADR-0009). */
export const BLIND_TO_CATALOG = ["planning", "stories"] as const;
/** Where the static checks find the Reference repository's index files. */
export const REFERENCE_CHECKOUT = ".reference/";

type Validators = { get: (id: string) => ValidateFunction | undefined; findings: Finding[] };

export function checkConfiguration(files: readonly FileEntry[]): Finding[] {
  const validators = compileSchemas(files);
  const findings = [...validators.findings];
  const byPath = new Map(files.map((f) => [f.path, f]));
  const validate = (path: string, schema: string, value: unknown): void => {
    const validator = validators.get(schema);
    if (!validator) {
      const path = `${SCHEMAS}${schema}`;
      if (!findings.some((f) => f.path === path)) findings.push({ path, rule: "schema-file", message: "the schema is missing" });
      return;
    }
    findings.push(...errorsOf(validator, value).map((message) => ({ path, rule: "schema", message })));
  };
  const validateYamlFile = (path: string, schema: string): void => {
    const file = byPath.get(path);
    if (!file) {
      findings.push({ path, rule: "configuration-file", message: "the file is missing" });
      return;
    }
    const parsed = parseYamlText(file.text);
    if ("error" in parsed) findings.push({ path, rule: "yaml", message: parsed.error });
    else validate(path, schema, parsed.value);
  };

  validateYamlFile(PRODUCT_YAML, "product.schema.json");

  const environments = environmentFiles(files);
  for (const name of ENVIRONMENT_NAMES) {
    if (!environments.some((f) => f.path === `${ENVIRONMENTS}${name}.yaml`)) {
      findings.push({ path: `${ENVIRONMENTS}${name}.yaml`, rule: "configuration-file", message: "the file is missing" });
    }
  }
  for (const env of environments) validateYamlFile(env.path, "environment.schema.json");

  const protectedPaths = protectedPathsOf(byPath.get(PRODUCT_YAML));
  const indexes = referenceIndexesOf(byPath);
  if (indexes !== null && "path" in indexes) findings.push(indexes);
  for (const agent of files.filter((f) => isAgentDefinition(f.path))) {
    const { frontMatter } = splitFrontMatter(agent.text);
    if (!frontMatter) {
      findings.push({ path: agent.path, rule: "agent-front-matter", message: "needs YAML front matter" });
      continue;
    }
    validate(agent.path, "agent-definition.schema.json", frontMatter);
    const name = agent.path.slice(AGENTS.length, -".md".length);
    if (frontMatter["name"] !== name) {
      findings.push({ path: agent.path, rule: "agent-name", message: `front matter \`name\` must be "${name}"` });
    }
    const skills = Array.isArray(frontMatter["skills"]) ? frontMatter["skills"] : [];
    for (const skill of skills) {
      if (typeof skill === "string" && !byPath.has(`${SKILLS}${skill}/SKILL.md`)) {
        findings.push({ path: agent.path, rule: "agent-skills", message: `names the Skill "${skill}", which has no ${SKILLS}${skill}/SKILL.md` });
      }
    }
    for (const prefix of strings(frontMatter["commands"])) {
      if (!isCommandPrefix(prefix)) {
        findings.push({ path: agent.path, rule: "agent-commands", message: `the command prefix ${JSON.stringify(prefix)} cannot become a \`Bash(<prefix> *)\` rule` });
      }
    }
    for (const glob of strings(frontMatter["writes"])) {
      for (const problem of writesProblems(glob, protectedPaths)) findings.push({ path: agent.path, rule: "agent-writes", message: `\`writes\` "${glob}" ${problem}` });
    }
    const reads = strings(frontMatter["reads"]);
    if ((BLIND_TO_CATALOG as readonly string[]).includes(name)) {
      for (const kind of reads.filter((k) => k === "catalog" || k.startsWith("catalog."))) {
        findings.push({ path: agent.path, rule: "agent-catalog", message: `\`reads\` names "${kind}": the ${name} Agent never sees the Catalog` });
      }
    }
    if (reads.length > 0 && indexes === null) {
      findings.push({ path: agent.path, rule: "agent-reads", message: `\`reads\` cannot be checked: check out the Reference repository at its pinned tag into ${REFERENCE_CHECKOUT}` });
    } else if (indexes !== null && !("path" in indexes)) {
      for (const kind of unknownKinds(reads, indexes)) {
        findings.push({ path: agent.path, rule: "agent-reads", message: `\`reads\` names "${kind}", which no index file of the Reference repository defines` });
      }
    }
  }
  return findings;
}

/** The Reference index files of the snapshot: null when absent, a finding when unreadable. */
function referenceIndexesOf(byPath: ReadonlyMap<string, FileEntry>): ReferenceIndexes | Finding | null {
  const [standards, catalog, devkit] = REFERENCE_INDEXES.map((path) => byPath.get(`${REFERENCE_CHECKOUT}${path}`));
  if (!standards || !catalog || !devkit) return null;
  const parsed = [standards, catalog, devkit].map((file) => ({ file, result: parseYamlText(file.text) }));
  const broken = parsed.find((p) => "error" in p.result);
  if (broken && "error" in broken.result) return { path: broken.file.path, rule: "yaml", message: broken.result.error };
  const [s, c, d] = parsed.map((p) => ("value" in p.result ? p.result.value : null));
  try {
    return referenceIndexes({ standards: s, catalog: c, devkit: d });
  } catch (error) {
    return { path: `${REFERENCE_CHECKOUT}${REFERENCE_INDEXES[0]}`, rule: "reference-index", message: messageOf(error) };
  }
}

/** product.yaml's protected paths, or none when it does not parse (reported above). */
function protectedPathsOf(file: FileEntry | undefined): string[] {
  if (!file) return [];
  const parsed = parseYamlText(file.text);
  if ("error" in parsed || typeof parsed.value !== "object" || parsed.value === null) return [];
  return strings((parsed.value as Record<string, unknown>)["protected_paths"]);
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** Validates `value` against the schema `schema` (its file name) of the snapshot; returns the error messages. */
export function validateAgainst(files: readonly FileEntry[], schema: string, value: unknown): string[] {
  const validators = compileSchemas(files);
  const validator = validators.get(schema);
  if (!validator) throw new Error(`no usable schema ${schema}: ${validators.findings.map((f) => f.message).join("; ")}`);
  return errorsOf(validator, value);
}

/** The environment files: every `<name>.yaml` directly under the environments folder. */
export function environmentFiles(files: readonly FileEntry[]): Array<FileEntry & { name: string }> {
  return files
    .filter((f) => f.path.startsWith(ENVIRONMENTS) && /^[^/]+\.yaml$/.test(f.path.slice(ENVIRONMENTS.length)))
    .map((f) => ({ ...f, name: f.path.slice(ENVIRONMENTS.length, -".yaml".length) }));
}

export function isAgentDefinition(path: string): boolean {
  return path.startsWith(AGENTS) && /^[^/]+\.md$/.test(path.slice(AGENTS.length));
}

export function parseYamlText(text: string): { value: unknown } | { error: string } {
  try {
    return { value: parseYaml(text) };
  } catch (error) {
    return { error: error instanceof Error ? error.message.split("\n")[0]! : String(error) };
  }
}

function compileSchemas(files: readonly FileEntry[]): Validators {
  const findings: Finding[] = [];
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  const ids: string[] = [];
  for (const file of files) {
    if (!file.path.startsWith(SCHEMAS) || !file.path.endsWith(".schema.json")) continue;
    const id = file.path.slice(SCHEMAS.length);
    try {
      const schema: unknown = JSON.parse(file.text);
      ajv.addSchema(schema as object, id);
      ids.push(id);
    } catch (error) {
      findings.push({ path: file.path, rule: "schema-file", message: messageOf(error) });
    }
  }
  const compiled = new Map<string, ValidateFunction>();
  for (const id of ids) {
    try {
      const validator = ajv.getSchema(id);
      if (validator) compiled.set(id, validator);
    } catch (error) {
      findings.push({ path: `${SCHEMAS}${id}`, rule: "schema-file", message: messageOf(error) });
    }
  }
  return { get: (id) => compiled.get(id), findings };
}

function errorsOf(validator: ValidateFunction, value: unknown): string[] {
  if (validator(value)) return [];
  // `if` and the items tried by `contains` only restate the error that follows them.
  return (validator.errors ?? []).filter((e) => e.keyword !== "if" && !e.schemaPath.includes("/contains/")).map(describe);
}

function describe(error: ErrorObject): string {
  const where = error.instancePath === "" ? "the file" : `\`${error.instancePath.slice(1).replaceAll("/", ".")}\``;
  const params = error.params as Record<string, unknown>;
  if (error.keyword === "additionalProperties") return `${where} has the unknown key \`${String(params["additionalProperty"])}\``;
  if (error.keyword === "enum") return `${where} must be one of ${(params["allowedValues"] as unknown[]).map((v) => `\`${String(v)}\``).join(", ")}`;
  return `${where} ${error.message ?? "is invalid"}`;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message.split("\n")[0]! : String(error);
}
