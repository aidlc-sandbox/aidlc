import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readTree } from "./files.ts";
import type { FileEntry } from "./snapshot.ts";
import { checkSkillStructure } from "./skill-structure.ts";

const complete = readTree(fileURLToPath(new URL("fixtures/skills/complete/", import.meta.url)));
const SKILL = "product/skills/story-with-tasks/SKILL.md";

function withSkillText(edit: (text: string) => string): FileEntry[] {
  return complete.map((f) => (f.path === SKILL ? { ...f, text: edit(f.text) } : f));
}

test("a Skill with steps, a template and a self-check passes", () => {
  assert.deepEqual(checkSkillStructure(complete), []);
});

test("a Skill without numbered steps is refused", () => {
  const findings = checkSkillStructure(withSkillText((t) => t.replace(/## Steps[\s\S]*?(?=## Template)/, "")));
  assert.deepEqual(findings.map((f) => f.rule), ["skill-steps"]);
});

test("a Skill without a self-check is refused", () => {
  const findings = checkSkillStructure(withSkillText((t) => t.replace(/## Self-check[\s\S]*$/, "")));
  assert.deepEqual(findings.map((f) => f.rule), ["skill-self-check"]);
});

test("a Skill without a template file, or one it does not link, is refused", () => {
  const noFile = complete.filter((f) => !f.path.endsWith("/template.md"));
  assert.deepEqual(checkSkillStructure(noFile).map((f) => f.rule), ["skill-template"]);
  const unlinked = withSkillText((t) => t.replace("[template.md](template.md)", "the template"));
  assert.deepEqual(checkSkillStructure(unlinked).map((f) => f.rule), ["skill-template"]);
});

test("templates under templates/ count", () => {
  const files = withSkillText((t) => t.replace("[template.md](template.md)", "[the mock](templates/mock.html)")).map(
    (f) => (f.path.endsWith("/template.md") ? { ...f, path: "product/skills/story-with-tasks/templates/mock.html" } : f),
  );
  assert.deepEqual(checkSkillStructure(files), []);
});

test("a Skill folder without SKILL.md, or whose name does not match, is refused", () => {
  const noSkillFile = complete.filter((f) => f.path !== SKILL);
  assert.deepEqual(checkSkillStructure(noSkillFile).map((f) => f.rule), ["skill-file"]);
  const renamed = withSkillText((t) => t.replace("name: story-with-tasks", "name: stories"));
  assert.deepEqual(checkSkillStructure(renamed).map((f) => f.rule), ["skill-front-matter"]);
});

test("no Skill at all is vacuously fine", () => {
  assert.deepEqual(checkSkillStructure([{ path: "product/skills/PROVENANCE.md", text: "" }]), []);
});

test("naming the template in prose is not linking it", () => {
  const prose = withSkillText((t) => t.replace("[template.md](template.md)", "a file; no template.md is used"));
  assert.deepEqual(checkSkillStructure(prose).map((f) => f.rule), ["skill-template"]);
});

test("numbered lines inside a code block are not steps", () => {
  const fenced = withSkillText((t) =>
    t.replace(/(## Steps\n\n)[\s\S]*?(?=## Template)/, "$1```\n1. not a step\n```\n\n"),
  );
  assert.deepEqual(checkSkillStructure(fenced).map((f) => f.rule), ["skill-steps"]);
});
