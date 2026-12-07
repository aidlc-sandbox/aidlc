import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readTree } from "./files.ts";
import { checkDerivedOwnership, GOLDEN_DIRECTORY } from "./derived-ownership.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const product = readTree(root, "product");
const golden = readTree(root, GOLDEN_DIRECTORY);

test("the committed golden files are what the real product/ derives, for every kind", () => {
  assert.deepEqual(
    golden.map((f) => f.path.slice(GOLDEN_DIRECTORY.length)).sort(),
    ["app/CODEOWNERS", "app/ruleset.json", "delivery/CODEOWNERS", "delivery/ruleset.json", "service/CODEOWNERS", "service/ruleset.json"],
  );
  assert.deepEqual(checkDerivedOwnership([...product, ...golden]), []);
});

test("a change to the Approval matrix without regenerating is refused", () => {
  const changed = product.map((f) =>
    f.path === "product/config/product.yaml" ? { ...f, text: f.text.replace("owners: [ui-ux]", "owners: [product-manager]") } : f,
  );
  assert.deepEqual(checkDerivedOwnership([...changed, ...golden]), [
    { path: `${GOLDEN_DIRECTORY}delivery/CODEOWNERS`, rule: "derived-ownership", message: "differs from what product/ derives: run `npm run generate`" },
  ]);
});

test("a change to the Role-to-team mapping without regenerating is refused", () => {
  const changed = product.map((f) =>
    f.path.endsWith("environments/sandbox.yaml") ? { ...f, text: f.text.replace("team: devops", "team: platform") } : f,
  );
  assert.deepEqual(
    checkDerivedOwnership([...changed, ...golden]).map((f) => f.path),
    [`${GOLDEN_DIRECTORY}delivery/CODEOWNERS`, `${GOLDEN_DIRECTORY}delivery/ruleset.json`],
  );
});

test("a missing golden file and a stray one are both refused", () => {
  const findings = checkDerivedOwnership([
    ...product,
    ...golden.filter((f) => !f.path.endsWith("app/ruleset.json")),
    { path: `${GOLDEN_DIRECTORY}library/CODEOWNERS`, text: "* @x\n" },
  ]);
  assert.deepEqual(findings.map((f) => [f.path.slice(GOLDEN_DIRECTORY.length), f.message]), [
    ["app/ruleset.json", "is missing: run `npm run generate`"],
    ["library/CODEOWNERS", "is derived from nothing: delete it"],
  ]);
});

test("a configuration it cannot derive from is reported, not thrown", () => {
  const broken = product.filter((f) => !f.path.endsWith("environments/sandbox.yaml"));
  assert.deepEqual(checkDerivedOwnership([...broken, ...golden]).map((f) => f.message), [
    "cannot derive it: product/config/environments/sandbox.yaml is missing",
  ]);
});
