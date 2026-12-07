import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDocumentsForPeople } from "./documents-for-people.ts";

test("a product file that links the Product documentation is refused", () => {
  const findings = checkDocumentsForPeople([
    { path: "product/skills/plan-and-epics/SKILL.md", text: "See [the gate](../../../docs/how-it-works/gate.md)." },
  ]);
  assert.deepEqual(findings.map((f) => f.path), ["product/skills/plan-and-epics/SKILL.md"]);
});

test("naming the Adoption guide or the Roadmap is refused too", () => {
  const findings = checkDocumentsForPeople([
    { path: "product/AGENTS.md", text: "Installers read docs/adoption/github.md first." },
    { path: "product/agents/planning.md", text: "https://github.com/x/y/blob/main/docs/roadmap.md" },
  ]);
  assert.deepEqual(findings.map((f) => f.path), ["product/AGENTS.md", "product/agents/planning.md"]);
});

test("files outside product/ and unrelated paths under docs/ are allowed", () => {
  const findings = checkDocumentsForPeople([
    { path: "README.md", text: "[Product documentation](docs/how-it-works/README.md)" },
    { path: "product/skills/contract/SKILL.md", text: "Write docs/adr/DEP-AD-001-x.md and docs/contracts/a/openapi.yaml." },
  ]);
  assert.deepEqual(findings, []);
});
