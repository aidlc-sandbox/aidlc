import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "yaml";
import type { FullAgentDefinition } from "./agent-work.ts";
import {
  bundlePrerequisites,
  ghAwAllowedFiles,
  ghAwBash,
  ghAwChunkStarts,
  ghAwFrontMatter,
  ghAwModel,
  ghAwPrompt,
  ghAwProtectedExclusions,
  ghAwWorkflow,
  withChunkStartsUnindented,
  withCommentsKept,
  type GhAwEnvironment,
  type GhAwSource,
} from "./gh-aw-workflow.ts";

const planning: FullAgentDefinition = {
  name: "planning",
  description: "Plans",
  model: "opus",
  effort: "high",
  tools: ["read", "search", "edit", "execute"],
  commands: ["node"],
  timeout: 30,
  max_turns: 100,
  skills: ["plan"],
  reads: [],
  writes: ["docs/plan.md", "docs/epics/<code>-E*.md"],
};

const service: FullAgentDefinition = {
  ...planning,
  name: "code-service",
  commands: ["./mvnw", "node"],
  timeout: 60,
  writes: ["src/main/java/**", "pom.xml"],
};

const sandbox: GhAwEnvironment = { name: "sandbox", engine: "claude", ghAw: "v1.2.2", claudeCodeCli: "2.1.337", threatDetection: true };
const corporate: GhAwEnvironment = { name: "corporate", engine: "copilot", ghAw: "v1.2.2", claudeCodeCli: null, threatDetection: false };

function source(definition: FullAgentDefinition, environment = sandbox): GhAwSource {
  return {
    definition,
    body: "Propose the Plan.\n",
    environment,
    instructions: "---\nname: product\n---\n# Product instructions\n\nNever write a comment of the form `<!-- aidlc:... -->`.\n",
    skills: [{ name: "plan", text: "---\nname: plan\n---\n# Plan\n\n1. Read.\n", files: [{ path: "templates/plan.md", text: "# <title>\n\n```yaml\nid: x\n```\n" }] }],
  };
}

test("effort is CLAUDE_CODE_EFFORT_LEVEL on engine claude and an ?effort= suffix on copilot", () => {
  assert.deepEqual(ghAwModel(planning, "claude"), { model: "opus", env: { CLAUDE_CODE_EFFORT_LEVEL: "high" } });
  assert.deepEqual(ghAwModel({ model: "sonnet" }, "copilot"), { model: "sonnet?effort=medium", env: {} });
});

test("commands become bash prefixes, and need execute", () => {
  assert.deepEqual(ghAwBash(service), ["./mvnw:*", "node:*"]);
  assert.throws(() => ghAwBash({ ...planning, tools: ["read", "search"] }), /without `execute`/);
});

test("gh-aw's allow-list widens the placeholders; Code also writes its Contract copies", () => {
  assert.deepEqual(ghAwAllowedFiles(planning, false), ["docs/plan.md", "docs/epics/*-E*.md"]);
  assert.deepEqual(ghAwAllowedFiles(service, true), ["src/main/java/**", "pom.xml", "src/main/contracts/**", "contracts/**"]);
  assert.deepEqual(ghAwProtectedExclusions(service), ["pom.xml"]);
});

test("the front matter maps engine, limits, drafts, checkout, branches and the App's credentials", () => {
  const document = ghAwFrontMatter(source(service)) as Record<string, any>;
  assert.deepEqual(document["engine"], { id: "claude", version: "2.1.337", model: "opus", bare: true, env: { CLAUDE_CODE_EFFORT_LEVEL: "high" } });
  assert.equal(document["max-turns"], 100);
  assert.equal(document["timeout-minutes"], 60);
  assert.equal(document["jobs"].agent["timeout-minutes"], 75);
  assert.equal(document["checkout"]["pull-request"], false);
  assert.equal(document["tools"].github, false);
  const outputs = document["safe-outputs"];
  assert.equal(outputs["create-pull-request"].draft, true);
  assert.equal(outputs["create-pull-request"]["preserve-branch-name"], true);
  assert.deepEqual(outputs["create-pull-request"]["allowed-branches"], ["aidlc/**"]);
  assert.equal(outputs["threat-detection"], undefined, "threat detection stays at gh-aw's default");
  for (const handler of ["create-pull-request", "push-to-pull-request-branch", "update-pull-request", "add-comment"]) {
    assert.deepEqual(outputs[handler]["github-app"], { "client-id": "${{ secrets.AGENT_CLIENT_ID }}", "private-key": "${{ secrets.AGENT_PRIVATE_KEY }}" }, handler);
  }
  assert.ok((document["network"].allowed as string[]).includes("java"));
});

test("document Stages open ready pull requests; copilot has no CLI version; detection can be off", () => {
  const document = ghAwFrontMatter(source(planning, corporate)) as Record<string, any>;
  assert.equal(document["safe-outputs"]["create-pull-request"].draft, false);
  assert.deepEqual(document["engine"], { id: "copilot", model: "opus?effort=high", bare: true });
  assert.equal(document["safe-outputs"]["threat-detection"], false);
  assert.throws(() => ghAwFrontMatter(source(planning, { ...sandbox, claudeCodeCli: null })), /pins no Claude Code CLI/);
  assert.throws(() => ghAwFrontMatter(source({ ...planning, tools: ["read", "edit"] })), /always gives `search`/);
});

test("the prompt inlines the Product instructions, the job and each Skill with its files", () => {
  const prompt = ghAwPrompt(source(planning));
  assert.match(prompt, /^# The `planning` Agent/);
  assert.match(prompt, /\/tmp\/aidlc\/view\/input\/work\.json/);
  assert.match(prompt, /\/tmp\/aidlc\/view\/input\/execution\.md/);
  assert.doesNotMatch(prompt, /name: product/, "no front matter");
  assert.match(prompt, /# Your job\n\nPropose the Plan\./);
  assert.match(prompt, /## `templates\/plan\.md` of the Skill `plan`\n\n````markdown\n# <title>\n\n```yaml/);
  assert.match(prompt, /`&lt;!-- aidlc:\.\.\. --&gt;`/, "a comment outside a fence survives gh-aw");
  assert.throws(() => ghAwPrompt({ ...source(planning), body: "Use ${{ secrets.X }}" }), /gh-aw would interpret/);
});

test("comments are kept inside fences and escaped outside them", () => {
  assert.equal(withCommentsKept("a <!-- x -->\n```html\n<!-- y -->\n```\nb"), "a &lt;!-- x --&gt;\n```html\n<!-- y -->\n```\nb");
});

test("the workflow is front matter, then the prompt, and the front matter parses", () => {
  const text = ghAwWorkflow(source(planning));
  const [, frontMatter, ...rest] = text.split(/^---$/m);
  assert.match(frontMatter!, /^# Generated from product\/agents\/planning\.md for the sandbox environment/m);
  assert.equal((parse(frontMatter!) as { environment: string }).environment, "agent");
  assert.match(rest.join("---"), /# The `planning` Agent/);
});

test("chunks are cut as gh-aw cuts them, and none starts indented", () => {
  const line = "x".repeat(89); // 100 characters a line, as gh-aw counts
  assert.deepEqual(ghAwChunkStarts(Array(420).fill(line)), [0, 209, 418]);
  const lines = ["# Title", "", ...Array(205).fill(line), "", "- item", ...Array(10).fill(`  ${line.slice(2)}`), "", "after"];
  const before = ghAwChunkStarts(lines);
  assert.match(lines[before[1]!]!, /^\s/, "the plain cut starts indented");
  const moved = withChunkStartsUnindented(lines.join("\n")).split("\n");
  const starts = ghAwChunkStarts(moved);
  assert.ok(starts.slice(1).every((start) => /^\S/.test(moved.slice(start).find((l) => l.trim() !== "")!)));
  assert.equal(moved.filter((l) => l.trim() !== "").join("\n"), lines.filter((l) => l.trim() !== "").join("\n"), "only blank lines were added");
});

test("a bundle's prerequisites are the lines after 'requires'", () => {
  const verified = [
    "b.bundle is okay",
    "The bundle contains this ref:",
    `${"a".repeat(40)} refs/heads/aidlc/x`,
    "The bundle requires this ref:",
    `${"b".repeat(40)} `,
    "The bundle uses this hash algorithm: sha1",
  ].join("\n");
  assert.deepEqual(bundlePrerequisites(verified), ["b".repeat(40)]);
  assert.deepEqual(bundlePrerequisites("b.bundle is okay\nThe bundle records a complete history."), []);
});
