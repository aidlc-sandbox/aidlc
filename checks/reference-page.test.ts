import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readTree } from "./files.ts";
import type { FileEntry } from "./snapshot.ts";
import { checkReferencePage, REFERENCE_PAGE, renderReferencePage } from "./reference-page.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const product = readTree(root, "product");
const committed: FileEntry = { path: REFERENCE_PAGE, text: readFileSync(new URL(`../${REFERENCE_PAGE}`, import.meta.url), "utf8") };
const agent: FileEntry = {
  path: "product/agents/stories.md",
  text: readFileSync(new URL("fixtures/configuration/stories.md", import.meta.url), "utf8"),
};

test("the committed page is what the real product/ renders (golden file)", () => {
  assert.deepEqual(checkReferencePage([...product, committed]), []);
});

test("a change to product.yaml without regenerating the page is refused", () => {
  const changed = product.map((f) =>
    f.path === "product/config/product.yaml" ? { ...f, text: f.text.replace("revision_limit: 5", "revision_limit: 6") } : f,
  );
  assert.deepEqual(checkReferencePage([...changed, committed]).map((f) => f.message), [
    "differs from what product/ renders: run `npm run generate`",
  ]);
});

test("a missing page is refused", () => {
  assert.deepEqual(checkReferencePage(product).map((f) => f.message), ["is missing: run `npm run generate`"]);
});

test("a configuration that cannot be read is reported, not thrown", () => {
  const broken = product.filter((f) => f.path !== "product/config/product.yaml");
  assert.match(checkReferencePage([...broken, committed])[0]!.message, /cannot render it: product\/config\/product.yaml is missing/);
});

test("the Approval matrix shows Roles, paths and the required_reviewers rules per kind", () => {
  const page = renderReferencePage(product);
  assert.match(page, /\| Epics \| `docs\/epics\/\*\*` \| `product-manager`, `functional-expert` \| yes \|/);
  assert.match(page, /\| Plan \| `docs\/plan\.md` \| `product-manager` \| no \|/);
  assert.match(page, /### Target repository of kind `service`\n\n.*\n.*\n\| Everything else \| `\*\*` \| `tech-lead` \| no \|/);
});

test("every Agent definition field is listed, and each definition gets a row", () => {
  const without = renderReferencePage(product.filter((f) => !f.path.startsWith("product/agents/")));
  for (const field of ["name", "description", "model", "effort", "skills", "tools", "commands", "reads", "writes", "timeout", "max_turns"]) {
    assert.match(without, new RegExp(`\\| \`${field}\` \\| (yes|no) \\|`), field);
  }
  assert.match(without, /No Agent definition exists yet\./);
  const page = renderReferencePage([...product, agent]);
  assert.match(page, /\| \[`planning`\]\(\.\.\/\.\.\/product\/agents\/planning\.md\) \| Proposes .* \| `opus` \| `high` \| `plan-and-epics` \|/);
  assert.match(page, /\| \[`stories`\]\(\.\.\/\.\.\/product\/agents\/stories\.md\) \| Proposes .* \| `sonnet` \| `medium` \(default\) \| `story-with-tasks` \|/);
  assert.doesNotMatch(page, /No Agent definition exists yet\./);
});

test("the Role mappings of both environments are shown, unknown values marked", () => {
  const page = renderReferencePage(product);
  assert.match(page, /#### `sandbox`[\s\S]*\| `functional-expert` \| `functional-expert` \| `712020:[^`]+` \| `aidlc-proxy-reviewer` \|/);
  assert.match(page, /#### `corporate`[\s\S]*\| `architect` \| _unknown_ \| _unknown_ \| _unknown_ \|/);
  // Whichever Runtime the sandbox runs today: switching it is a change of the environment file alone.
  assert.match(page, /\| `runtime` \| `gh-aw` \| `(?:claude-code|gh-aw)` \|/);
});

test("the page ends with a Portability section", () => {
  assert.match(renderReferencePage(product), /\n## Portability\n\n[^#]+$/);
});
