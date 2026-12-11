import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { readTree } from "./files.ts";
import type { FileEntry } from "./snapshot.ts";
import { checkConfiguration, validateAgainst } from "./configuration.ts";

const fixture = (name: string): string => readFileSync(new URL(`fixtures/configuration/${name}`, import.meta.url), "utf8");
const AGENT = "product/agents/stories.md";
const SKILL = { path: "product/skills/story-with-tasks/SKILL.md", text: "" };
// The Reference index files, as the `test` workflow checks them out into .reference/.
const reference: FileEntry[] = ["standards", "catalog", "devkit"].map((family) => ({
  path: `.reference/${family}/index.yaml`,
  text: readFileSync(new URL(`fixtures/reference/${family}/index.yaml`, import.meta.url), "utf8"),
}));
// The real configuration, with the Reference index files its definitions' reads need, is the
// valid baseline; each case breaks one rule of it.
const real = [...readTree(fileURLToPath(new URL("../", import.meta.url)), "product"), ...reference];
// The fixture definition and an empty Skill stand in for the real `stories` Agent and its Skill.
const withAgent = (text = fixture("stories.md")): FileEntry[] => [
  ...real.filter((f) => f.path !== AGENT && !f.path.startsWith("product/skills/story-with-tasks/")),
  SKILL,
  { path: AGENT, text },
];

function edited(files: readonly FileEntry[], path: string, edit: (text: string) => string): FileEntry[] {
  assert.ok(files.some((f) => f.path === path), `${path} is in the snapshot`);
  return files.map((f) => (f.path === path ? { ...f, text: edit(f.text) } : f));
}
const rules = (files: readonly FileEntry[]): string[] => checkConfiguration(files).map((f) => `${f.rule} ${f.path}`);

test("the real product.yaml, both environment files, the schemas and the Agent definitions pass", () => {
  assert.deepEqual(checkConfiguration(real), []);
});

test("product.yaml: a team handle in the Approval matrix is refused", () => {
  const files = edited(real, "product/config/product.yaml", (t) =>
    t.replace("owners: [product-manager]", "owners: ['@aidlc-sandbox/product-manager']"),
  );
  assert.deepEqual(rules(files), ["schema product/config/product.yaml"]);
});

test("product.yaml: revision_limit, protected paths and mirror settings are required", () => {
  for (const key of ["revision_limit: 5", "protected_paths:", "jira_mirror:"]) {
    const files = edited(real, "product/config/product.yaml", (t) => t.replace(key, "unknown_key:"));
    assert.ok(rules(files).includes("schema product/config/product.yaml"), key);
  }
});

test("product.yaml: a ruleset with a bypass actor is refused", () => {
  const files = edited(real, "product/config/product.yaml", (t) => t.replace("bypass_actors: []", "bypass_actors: [admin]"));
  const findings = checkConfiguration(files);
  assert.ok(findings.length > 0);
  assert.ok(findings.every((f) => /^`baseline\.\w+\.ruleset\.bypass_actors` must NOT have more than 0 items$/.test(f.message)));
});

test("environment files: both must exist", () => {
  const files = real.filter((f) => f.path !== "product/config/environments/corporate.yaml");
  assert.deepEqual(rules(files), ["configuration-file product/config/environments/corporate.yaml"]);
});

test("environment files: corporate.yaml must have every key, null when unknown", () => {
  const missing = edited(real, "product/config/environments/corporate.yaml", (t) => t.replace("  cloud_id: null\n", ""));
  const findings = checkConfiguration(missing);
  assert.deepEqual(findings.map((f) => f.rule), ["schema"]);
  assert.match(findings[0]!.message, /cloud_id/);
  const extra = edited(real, "product/config/environments/corporate.yaml", (t) => `${t}\nmodel_provider: null\n`);
  assert.match(checkConfiguration(extra)[0]!.message, /unknown key `model_provider`/);
});

test("environment files: every Role is mapped, and no other", () => {
  const missingRole = edited(real, "product/config/environments/sandbox.yaml", (t) =>
    t.replace(/  ui-ux:\n(    .*\n){3}/, ""),
  );
  assert.deepEqual(rules(missingRole), ["schema product/config/environments/sandbox.yaml"]);
  const unknownRole = edited(real, "product/config/environments/sandbox.yaml", (t) =>
    t.replace("  ui-ux:\n", "  designer:\n"),
  );
  assert.ok(rules(unknownRole).every((r) => r === "schema product/config/environments/sandbox.yaml"));
});

test("environment files: the runtime is claude-code or gh-aw", () => {
  const files = edited(real, "product/config/environments/sandbox.yaml", (t) => t.replace(/^runtime: .*$/m, "runtime: copilot"));
  const findings = checkConfiguration(files);
  assert.equal(findings.length, 1);
  assert.match(findings[0]!.message, /`runtime` must be one of `claude-code`, `gh-aw`/);
});

test("a YAML syntax error is reported, not thrown", () => {
  const files = edited(real, "product/config/product.yaml", (t) => `${t}\n  bad: [indent\n`);
  assert.deepEqual(rules(files), ["yaml product/config/product.yaml"]);
});

test("a broken schema is reported", () => {
  const files = edited(real, "product/schemas/product.schema.json", (t) => t.slice(0, -10));
  assert.deepEqual(rules(files), ["schema-file product/schemas/product.schema.json"]);
});

test("Agent definition: a complete one passes", () => {
  assert.deepEqual(checkConfiguration(withAgent()), []);
});

test("Agent definition: model is opus or sonnet", () => {
  const findings = checkConfiguration(withAgent(fixture("stories.md").replace("model: sonnet", "model: haiku")));
  assert.deepEqual(findings.map((f) => f.message), ["`model` must be one of `opus`, `sonnet`"]);
});

test("Agent definition: effort is low, medium or high", () => {
  assert.deepEqual(checkConfiguration(withAgent(fixture("stories.md").replace("model: sonnet", "model: sonnet\neffort: high"))), []);
  const findings = checkConfiguration(withAgent(fixture("stories.md").replace("model: sonnet", "model: sonnet\neffort: max")));
  assert.deepEqual(findings.map((f) => f.message), ["`effort` must be one of `low`, `medium`, `high`"]);
});

test("Agent definition: tools are the abstract ones", () => {
  const findings = checkConfiguration(withAgent(fixture("stories.md").replace("tools: [read,", "tools: [Bash, read,")));
  assert.deepEqual(findings.map((f) => f.message), ["`tools.0` must be one of `read`, `edit`, `search`, `execute`"]);
});

test("Agent definition: commands need the execute tool", () => {
  const findings = checkConfiguration(withAgent(fixture("stories.md").replace("search, execute]", "search]")));
  assert.deepEqual(findings.map((f) => f.rule), ["schema"]);
  assert.match(findings[0]!.message, /`tools` must contain/);
});

test("Agent definition: timeout and max_turns are present", () => {
  for (const line of ["timeout: 30\n", "max_turns: 100\n"]) {
    const findings = checkConfiguration(withAgent(fixture("stories.md").replace(line, "")));
    assert.deepEqual(findings.map((f) => f.message), [`the file must have required property '${line.split(":")[0]}'`]);
  }
});

test("Agent definition: name is the file name and every Skill exists", () => {
  const renamed = checkConfiguration(withAgent(fixture("stories.md").replace("name: stories", "name: story")));
  assert.deepEqual(renamed.map((f) => f.rule), ["agent-name"]);
  const files = withAgent().filter((f) => f !== SKILL);
  assert.deepEqual(checkConfiguration(files).map((f) => f.rule), ["agent-skills"]);
});

test("Agent definition: every command prefix becomes an allow rule and every writes glob is readable by the path check", () => {
  const commands = checkConfiguration(withAgent(fixture("stories.md").replace("commands: [node product/scripts/coverage.ts]", 'commands: ["npm *"]')));
  assert.deepEqual(commands.map((f) => f.rule), ["agent-commands"]);
  const placeholder = checkConfiguration(withAgent(fixture("stories.md").replace("<epic>-S*", "<stage>-S*")));
  assert.deepEqual(placeholder.map((f) => f.message), ['`writes` "docs/stories/<stage>-S*-*.md" names the unknown placeholder <stage>']);
  const braces = checkConfiguration(withAgent(fixture("stories.md").replace("-S*-*.md", "-S*-*.{md,yaml}")));
  assert.deepEqual(braces.map((f) => f.rule), ["agent-writes"]);
});

test("Agent definition: every kind in reads is defined by the Reference index files", () => {
  assert.deepEqual(checkConfiguration(withAgent(fixture("stories.md").replace("reads: [standards.backend.coding]", "reads: [standards.backend, devkit.index]"))), []);
  const unknown = checkConfiguration(withAgent(fixture("stories.md").replace("reads: [standards.backend.coding]", "reads: [standards.backend.testing, glossary]")));
  assert.deepEqual(unknown.map((f) => f.message), [
    '`reads` names "standards.backend.testing", which no index file of the Reference repository defines',
    '`reads` names "glossary", which no index file of the Reference repository defines',
  ]);
});

test("Agent definition: reads cannot pass unchecked, and a broken index file is reported", () => {
  const without = withAgent().filter((f) => !f.path.startsWith(".reference/"));
  assert.deepEqual(rules(without), ["agent-reads product/agents/architecture.md", "agent-reads product/agents/code-app.md", "agent-reads product/agents/code-service.md", "agent-reads product/agents/design.md", "agent-reads product/agents/retrospective.md", "agent-reads product/agents/stories.md"]);
  const none = withAgent(fixture("stories.md").replace("reads: [standards.backend.coding]", "reads: []")).filter((f) => !f.path.startsWith(".reference/"));
  assert.deepEqual(rules(none), ["agent-reads product/agents/architecture.md", "agent-reads product/agents/code-app.md", "agent-reads product/agents/code-service.md", "agent-reads product/agents/design.md", "agent-reads product/agents/retrospective.md"]);
  const broken = edited(withAgent(), ".reference/devkit/index.yaml", () => "entries: [{ id: x }]\n");
  assert.deepEqual(rules(broken), ["reference-index .reference/standards/index.yaml"]);
});

test("Agent definition: Planning and Stories never see the Catalog", () => {
  const stories = checkConfiguration(withAgent(fixture("stories.md").replace("reads: [standards.backend.coding]", "reads: [catalog.capabilities, catalog.integration.approved]")));
  assert.deepEqual(stories.map((f) => f.message), [
    '`reads` names "catalog.capabilities": the stories Agent never sees the Catalog',
    '`reads` names "catalog.integration.approved": the stories Agent never sees the Catalog',
  ]);
  const planning = edited(real, "product/agents/planning.md", (t) => t.replace("reads: []", "reads: [catalog.index]"));
  assert.deepEqual(rules(planning), ["agent-catalog product/agents/planning.md"]);
});

test("Agent definition: an unknown field or no front matter is refused", () => {
  const extra = checkConfiguration(withAgent(fixture("stories.md").replace("model: sonnet", "model: sonnet\nallowedTools: [Bash]")));
  assert.deepEqual(extra.map((f) => f.message), ["the file has the unknown key `allowedTools`"]);
  const none = checkConfiguration(withAgent("The job, with no front matter."));
  assert.deepEqual(none.map((f) => f.rule), ["agent-front-matter"]);
});

const manifest = (): Record<string, unknown> => parseYaml(fixture("repositories.yaml")) as Record<string, unknown>;
const targets = (m: Record<string, unknown>): Record<string, unknown>[] => m["targets"] as Record<string, unknown>[];

test("manifest: per Target, identifier, kind, repository, scaffolder, consumed Contracts and decision", () => {
  assert.deepEqual(validateAgainst(real, "repository-manifest.schema.json", manifest()), []);
  for (const key of ["id", "kind", "repository", "scaffolder", "consumes", "decision"]) {
    const m = manifest();
    delete targets(m)[0]![key];
    assert.deepEqual(validateAgainst(real, "repository-manifest.schema.json", m), [`\`targets.0\` must have required property '${key}'`]);
  }
});

test("manifest: kind is service or app", () => {
  const m = manifest();
  targets(m)[1]!["kind"] = "library";
  assert.deepEqual(validateAgainst(real, "repository-manifest.schema.json", m), ["`targets.1.kind` must be one of `service`, `app`"]);
});

test("manifest: nothing about permissions, teams or rulesets", () => {
  for (const key of ["permissions", "teams", "ruleset"]) {
    const m = manifest();
    targets(m)[0]![key] = ["anything"];
    assert.deepEqual(validateAgainst(real, "repository-manifest.schema.json", m), [`\`targets.0\` has the unknown key \`${key}\``]);
  }
});
