import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import {
  alignmentCommitMessage,
  checkNeeds,
  CHECKS_MARKER,
  codeCommitMessage,
  codeTargetOf,
  contractAlignment,
  contractChangeOfFiles,
  designSystemProblems,
  failedChecks,
  identifiersInOutput,
  latestChecksComment,
  redDraftComment,
  storyAndCodeOf,
  storyFile,
  tasksOnTarget,
} from "./code-work.ts";

const manifest = {
  targets: [
    { id: "depreciation-service", kind: "service", repository: "depreciation-service", consumes: [] },
    { id: "depreciation-app", kind: "app", repository: "depreciation-app", consumes: ["depreciation-service"] },
    { id: "batch", kind: "job", repository: "batch", consumes: [] },
  ],
};

const story = {
  path: "docs/stories/DEP-E01-S02-category-parameters.md",
  frontMatter: {
    id: "DEP-E01-S02",
    title: "Category parameters",
    tasks: [
      { id: "DEP-E01-S02-T1", target: "depreciation-service", operations: [] },
      { id: "DEP-E01-S02-T2", target: "depreciation-app", operations: [] },
      { id: "DEP-E01-S02-T3", target: "depreciation-service", operations: [] },
    ],
  },
};

test("the Target of a Code Work item is the manifest's row for the repository, a service or an app", () => {
  assert.deepEqual(codeTargetOf(manifest, "depreciation-service"), { target: { id: "depreciation-service", kind: "service", consumes: [] } });
  assert.deepEqual(codeTargetOf(manifest, "depreciation-app"), { target: { id: "depreciation-app", kind: "app", consumes: ["depreciation-service"] } });
  assert.deepEqual(codeTargetOf(manifest, "elsewhere"), { problem: "the repository manifest names no Target in elsewhere" });
  assert.deepEqual(codeTargetOf(manifest, "batch"), { problem: 'the Target batch has the kind "job": Code runs on a service or an app' });
});

test("the story's Tasks on the Target, in order; a story with none there is refused", () => {
  assert.deepEqual(tasksOnTarget(story, "depreciation-service"), ["DEP-E01-S02-T1", "DEP-E01-S02-T3"]);
  assert.deepEqual(tasksOnTarget(story, "depreciation-app"), ["DEP-E01-S02-T2"]);
  assert.throws(() => tasksOnTarget(story, "batch"), /DEP-E01-S02 has no Task on batch/);
});

test("the story is found once by its id among the Delivery repository's stories", () => {
  assert.equal(storyFile([story], "DEP-E01-S02"), story);
  assert.throws(() => storyFile([story], "DEP-E01-S01"), /DEP-E01-S01 is no story on main/);
  assert.throws(() => storyFile([story, { ...story, path: "x.md" }], "DEP-E01-S02"), /is the id of 2 story files/);
});

const approved = [
  { path: "depreciation-service/openapi.yaml", text: "openapi: 3.1.0 # v2\n" },
  { path: "depreciation-service/asyncapi.yaml", text: "asyncapi: 3.0.0\n" },
  { path: "other-service/openapi.yaml", text: "openapi: 3.1.0\n" },
];

test("Contract copies in line: a changed copy is written, an equal one is left, one no Contract has is removed", () => {
  const service = { id: "depreciation-service", kind: "service" as const, consumes: [] };
  const copies = [
    { path: "src/main/contracts/openapi.yaml", text: "openapi: 3.1.0 # v1\n" },
    { path: "src/main/contracts/asyncapi.yaml", text: "asyncapi: 3.0.0\n" },
    { path: "src/main/contracts/old.yaml", text: "x\n" },
  ];
  assert.deepEqual(contractAlignment(service, approved, copies), {
    write: [{ path: "src/main/contracts/openapi.yaml", text: "openapi: 3.1.0 # v2\n" }],
    remove: ["src/main/contracts/old.yaml"],
  });
  assert.deepEqual(contractAlignment(service, approved, [copies[1]!, { path: "src/main/contracts/openapi.yaml", text: "openapi: 3.1.0 # v2\n" }]), { write: [], remove: [] });
});

test("Contract copies in line: an app has no Contract of its own, and gets each one it consumes", () => {
  const app = { id: "depreciation-app", kind: "app" as const, consumes: ["depreciation-service"] };
  assert.deepEqual(contractAlignment(app, approved, [{ path: "contracts/other-service/openapi.yaml", text: "x\n" }]), {
    write: [
      { path: "contracts/depreciation-service/openapi.yaml", text: "openapi: 3.1.0 # v2\n" },
      { path: "contracts/depreciation-service/asyncapi.yaml", text: "asyncapi: 3.0.0\n" },
    ],
    remove: ["contracts/other-service/openapi.yaml"],
  });
});

const product = { repository: "aidlc-sandbox/aidlc", sha: "0123456789abcdef" };

test("the Agent's commit is a Conventional Commit scoped by the story, ending with Refs, Implements and Product", () => {
  const message = codeCommitMessage({ subject: { story: "DEP-E01-S02", storyTitle: "Category parameters", tasks: ["DEP-E01-S02-T1", "DEP-E01-S02-T3"] }, agent: "code-service", branch: "aidlc/code/DEP-E01-S02", product });
  assert.equal(
    message,
    "feat(DEP-E01-S02): Category parameters\n\nProposed by the code-service Agent for the Work item aidlc/code/DEP-E01-S02.\n\nRefs: DEP-E01-S02\nImplements: DEP-E01-S02-T1, DEP-E01-S02-T3\nProduct: aidlc-sandbox/aidlc@0123456789abcdef\n",
  );
  const revision = codeCommitMessage({ subject: { story: "DEP-E01-S02", storyTitle: "Category\nparameters", tasks: ["DEP-E01-S02-T1"] }, agent: "code-service", branch: "aidlc/code/DEP-E01-S02", product, revision: { number: 2, pullRequest: 7, reviews: ["R1", "R2"] } });
  assert.match(revision, /^fix\(DEP-E01-S02\): revision 2 of Category parameters\n\nRevision 2 by the code-service Agent of the Work item aidlc\/code\/DEP-E01-S02, answering R1, R2 of pull request #7\.\n\nRefs: DEP-E01-S02\nImplements: DEP-E01-S02-T1\n/);
});

test("the adapter's own commit of the Contract copies carries Refs too, and lists what it changed", () => {
  const message = alignmentCommitMessage({
    subject: { story: "DEP-E01-S02", storyTitle: "Category parameters", tasks: ["DEP-E01-S02-T1"] },
    delivery: "aidlc-sandbox/depreciation",
    deliverySha: "87135e6aabbcc",
    alignment: { write: [{ path: "src/main/contracts/openapi.yaml", text: "" }], remove: ["src/main/contracts/old.yaml"] },
    product,
  });
  assert.match(message, /^chore\(DEP-E01-S02\): bring the Contract copies in line\n/);
  assert.match(message, /of aidlc-sandbox\/depreciation at 87135e6/);
  assert.match(message, /- src\/main\/contracts\/openapi.yaml\n- src\/main\/contracts\/old.yaml \(removed\)\n/);
  assert.match(message, /\n\nRefs: DEP-E01-S02\nProduct: aidlc-sandbox\/aidlc@0123456789abcdef\n$/);
});

test("Code for a changed Contract has no story: its commits name the Contract as scope and in a Contract trailer, with no Refs or Implements", () => {
  const subject = { contract: "depreciation-service" };
  const message = codeCommitMessage({ subject, agent: "code-app", branch: "aidlc/code/depreciation-app/depreciation-service-1", product });
  assert.equal(
    message,
    "feat(depreciation-service): bring the code in line with the changed Contract\n\nProposed by the code-app Agent for the Work item aidlc/code/depreciation-app/depreciation-service-1.\n\nContract: depreciation-service\nProduct: aidlc-sandbox/aidlc@0123456789abcdef\n",
  );
  const revision = codeCommitMessage({ subject, agent: "code-app", branch: "aidlc/code/depreciation-app/depreciation-service-1", product, revision: { number: 1, pullRequest: 4, reviews: ["R1"] } });
  assert.match(revision, /^fix\(depreciation-service\): revision 1 of the code for the changed Contract depreciation-service\n/);
  const alignment = alignmentCommitMessage({ subject, delivery: "aidlc-sandbox/depreciation", deliverySha: "87135e6aabbcc", alignment: { write: [{ path: "contracts/depreciation-service/openapi.yaml", text: "" }], remove: [] }, product });
  assert.match(alignment, /^chore\(depreciation-service\): bring the Contract copies in line\n/);
  assert.match(alignment, /\n\nContract: depreciation-service\nProduct: aidlc-sandbox\/aidlc@0123456789abcdef\n$/);
  assert.doesNotMatch(`${message}${alignment}`, /Refs:|Implements:/, "the CI overlay reads no story from them");
});

test("a Revision of Code for a changed Contract reads the change of the copies from the pull request's files", () => {
  const diff = contractChangeOfFiles([
    { filename: "src/app/core/api.ts", status: "modified", patch: "@@ -1 +1 @@\n-a\n+b" },
    { filename: "contracts/depreciation-service/openapi.yaml", status: "modified", patch: "@@ -10,1 +10,2 @@\n   get:\n+    description: x" },
    { filename: "contracts/depreciation-service/asyncapi.yaml", status: "added" },
  ]);
  assert.equal(
    diff,
    [
      "diff --git a/contracts/depreciation-service/openapi.yaml b/contracts/depreciation-service/openapi.yaml",
      "--- a/contracts/depreciation-service/openapi.yaml",
      "+++ b/contracts/depreciation-service/openapi.yaml",
      "@@ -10,1 +10,2 @@",
      "   get:",
      "+    description: x",
      "diff --git a/contracts/depreciation-service/asyncapi.yaml b/contracts/depreciation-service/asyncapi.yaml",
      "new file",
      "--- /dev/null",
      "+++ b/contracts/depreciation-service/asyncapi.yaml",
      "(GitHub shows no patch of this file: read it in the working tree)",
      "",
    ].join("\n"),
  );
  assert.equal(contractChangeOfFiles([{ filename: "src/main/java/A.java", patch: "" }]), "This pull request changes no Contract copy.\n");
});

test("a check needs the checks its job needs in the CI overlay, the context job aside", () => {
  const workflow = parse(readFileSync(new URL("../../../.github/workflows/target-checks.yml", import.meta.url), "utf8")) as unknown;
  assert.deepEqual(checkNeeds(workflow), { devkit: [], contracts: [], "rule-tests": [], operations: ["devkit"], "catalog-reuse": [], deployment: [] });
  assert.throws(() => checkNeeds({ jobs: { devkit: {} } }), /no job contracts/);
});

const NEEDS = { devkit: [], contracts: [], "rule-tests": [], operations: ["devkit"], "catalog-reuse": [], deployment: [] };
const passed = Object.fromEntries(["context", "devkit", "contracts", "rule-tests", "operations", "catalog-reuse", "deployment"].map((job) => [job, { result: "success" }]));

test("a check that did not succeed did not pass, a skipped, cancelled or missing one included; the context job is no check", () => {
  assert.deepEqual(failedChecks(passed, NEEDS), []);
  assert.deepEqual(failedChecks({ ...passed, "rule-tests": { result: "failure" }, deployment: { result: "cancelled" } }, NEEDS), [
    { check: "rule-tests", skipped: false, failedNeeds: [] },
    { check: "deployment", skipped: false, failedNeeds: [] },
  ]);
  assert.deepEqual(failedChecks({}, NEEDS).map((f) => f.check), ["devkit", "contracts", "rule-tests", "operations", "catalog-reuse", "deployment"]);
});

test("a check skipped because a check it needs failed names that check; the draft is red in every case", () => {
  assert.deepEqual(failedChecks({ ...passed, devkit: { result: "failure" } }, NEEDS), [{ check: "devkit", skipped: false, failedNeeds: [] }]);
  assert.deepEqual(failedChecks({ ...passed, devkit: { result: "failure" }, operations: { result: "skipped" } }, NEEDS), [
    { check: "devkit", skipped: false, failedNeeds: [] },
    { check: "operations", skipped: true, failedNeeds: ["devkit"] },
  ]);
  assert.deepEqual(failedChecks({ ...passed, operations: { result: "skipped" } }, NEEDS), [{ check: "operations", skipped: true, failedNeeds: [] }]);
});

test("a check's output names the specification's identifiers of the Run's code and Standards rules", () => {
  const output = "::error file=.::DEP-BR-036 has no test that names it\n::error file=x::DEP-EX-07 and DEP-8.3, see COD-015 and DEP-BR-036\nOTH-BR-001 is another Run's\n";
  assert.deepEqual(identifiersInOutput(output, "DEP"), ["COD-015", "DEP-8.3", "DEP-BR-036", "DEP-EX-07"]);
});

test("the red-draft comment names each failed check, the rules it touches and its errors, under the marker", () => {
  const comment = redDraftComment({
    story: "DEP-E01-S01",
    code: "DEP",
    failed: [
      { check: "rule-tests", skipped: false, failedNeeds: [], output: "::error file=.::DEP-BR-036, a rule of DEP-E01-S01, has no test that names it\n" },
      { check: "deployment", skipped: false, failedNeeds: [], output: null },
    ],
    runUrl: "https://github.com/o/r/actions/runs/1",
    commit: "abcdef1234567",
  });
  assert.ok(comment.startsWith(`${CHECKS_MARKER}\n> [!CAUTION]\n> **This draft is red.** 2 required checks failed on \`abcdef1\`: \`checks / rule-tests\`, \`checks / deployment\`.`));
  assert.match(comment, /### `checks \/ rule-tests`\n\nTouches DEP-BR-036\.\n\n```text\nDEP-BR-036, a rule of DEP-E01-S01, has no test that names it\n```/);
  assert.match(comment, /### `checks \/ deployment`\n\nNames no rule or Standard\.\n\nNo output was kept: read the job in \[the run\]\(https:\/\/github.com\/o\/r\/actions\/runs\/1\)/);
});

test("the red-draft comment says a check was skipped, and why, apart from the failed ones", () => {
  const comment = (failed: Parameters<typeof redDraftComment>[0]["failed"]): string =>
    redDraftComment({ story: "DEP-E01-S01", code: "DEP", failed, runUrl: "https://github.com/o/r/actions/runs/1", commit: "abcdef1234567" });
  const devkit = { check: "devkit", skipped: false, failedNeeds: [], output: "::error::DEP-BR-036 fails\n" };

  const failedOnly = comment([devkit]);
  assert.match(failedOnly, /> \*\*This draft is red\.\*\* One required check failed on `abcdef1`: `checks \/ devkit`\. It stays a draft/);
  assert.match(failedOnly, /### `checks \/ devkit`\n\nTouches DEP-BR-036\.\n\n```text\nDEP-BR-036 fails\n```/);

  const operations = { check: "operations", skipped: true, failedNeeds: ["devkit"], output: null };
  const withSkipped = comment([operations, devkit]);
  assert.match(withSkipped, /One required check failed on `abcdef1`: `checks \/ devkit`\. Skipped: `checks \/ operations`\. It stays a draft/);
  assert.match(withSkipped, /### `checks \/ devkit`[^]*### `checks \/ operations`\n\nSkipped because `devkit` failed: it runs once `devkit` passes\.\n\n\[The run/);
  assert.doesNotMatch(withSkipped, /No output was kept|Names no rule/);

  const skippedAlone = comment([{ check: "operations", skipped: true, failedNeeds: [], output: null }]);
  assert.match(skippedAlone, /> \*\*This draft is red\.\*\* One required check was skipped on `abcdef1`: `checks \/ operations`\. It stays a draft/);
  assert.match(skippedAlone, /### `checks \/ operations`\n\nSkipped, though no check it needs failed: read the job in \[the run\]\(https:\/\/github.com\/o\/r\/actions\/runs\/1\)\.\n\n\[The run/);
  assert.doesNotMatch(skippedAlone, /failed on/);
});

test("a long output keeps its last lines, and a fence in it cannot close the block", () => {
  const output = Array.from({ length: 100 }, (_, i) => `line ${i}`).join("\n") + "\n```\n";
  const comment = redDraftComment({ story: null, code: null, failed: [{ check: "devkit", skipped: false, failedNeeds: [], output }], runUrl: "u", commit: "abc" });
  assert.doesNotMatch(comment, /line 39\n/);
  assert.match(comment, /line 99\n'''\n```/);
});

test("a Revision receives the App's latest red-draft comment made after the last commit, and nothing older", () => {
  const app = "aidlc-sandbox-agent[bot]";
  const comments = [
    { login: app, body: `${CHECKS_MARKER}\nold`, createdAt: "2026-12-08T10:00:00Z" },
    { login: app, body: `${CHECKS_MARKER}\nnew`, createdAt: "2026-12-08T12:00:00Z" },
    { login: "someone", body: `${CHECKS_MARKER}\nforged`, createdAt: "2026-12-08T13:00:00Z" },
    { login: app, body: "Revision 1 of 5", createdAt: "2026-12-08T14:00:00Z" },
  ];
  assert.equal(latestChecksComment(comments, app, "2026-12-08T11:00:00Z"), `${CHECKS_MARKER}\nnew`);
  assert.equal(latestChecksComment(comments, app, "2026-12-08T12:30:00Z"), null);
});

test("a code branch names its story and code; another branch names neither", () => {
  assert.deepEqual(storyAndCodeOf("aidlc/code/DEP-E01-S01"), { story: "DEP-E01-S01", code: "DEP" });
  for (const ref of ["aidlc/code/depreciation-app/depreciation-service-1", "aidlc/design/DEP-E01", "main", ""]) assert.deepEqual(storyAndCodeOf(ref), { story: null, code: null }, ref);
});

// The design system's wrappers, as the Devkit's template declares them.
const designSystem = ["button", "form-field", "page-layout", "status-badge", "table", "dialog"].map((name) => ({
  path: `src/app/design-system/${name}/${name}.component.ts`,
  text: `@Component({\n  selector: 'ds-${name}',\n  templateUrl: './${name}.component.html',\n})`,
}));
const page = (html: string) => [
  ...designSystem,
  { path: "src/app/features/parameters/pages/parameters.page.ts", text: "@Component({\n  selector: 'depreciation-parameters-page',\n  templateUrl: './parameters.page.html',\n})" },
  { path: "src/app/features/parameters/pages/parameters.page.html", text: html },
];

test("an app's templates use the design system's ds- components, the app's own components and plain HTML for text", () => {
  const files = [
    ...page(
      '<ds-page-layout pageTitle="Parameters">\n  <!-- <button> in a comment counts for nothing -->\n  <form slot="content">\n    <ng-container><h2>Rates</h2><p>Text</p></ng-container>\n    <ds-form-field label="Rate" />\n    <depreciation-version-summary />\n    <ds-button variant="primary">Save rate</ds-button>\n  </form>\n</ds-page-layout>',
    ),
    { path: "src/app/features/parameters/components/version-summary.component.ts", text: "@Component({ selector: 'depreciation-version-summary', template: `<dl><dt>From</dt><dd>{{ from() }}</dd></dl><ds-status-badge />` })" },
    { path: "src/app/app.component.ts", text: "@Component({ selector: 'depreciation-root', template: '<router-outlet />' })" },
    // The design system's own wrappers are built on Angular Material, and never checked.
    { path: "src/app/design-system/button/button.component.html", text: "<button mat-flat-button><mat-icon /></button>" },
  ];
  assert.deepEqual(designSystemProblems(files), []);
});

test("an element the design system provides, built by hand or taken from Material, breaks FDS-001", () => {
  const problems = designSystemProblems([
    ...page('<ds-page-layout><button type="submit">Save</button><input name="rate" /><mat-select /><ds-card /></ds-page-layout>'),
    { path: "src/app/features/parameters/components/rate.component.ts", text: "@Component({ selector: 'depreciation-rate', template: `<select><option>1</option></select>` })" },
  ]);
  assert.deepEqual(problems, [
    {
      path: "src/app/features/parameters/components/rate.component.ts",
      message: "uses <select>, <option>: build the interface from the design system's ds- components, the application's own components and plain HTML for text (FDS-001); a missing component is a Gap under FDS-006",
    },
    {
      path: "src/app/features/parameters/pages/parameters.page.html",
      message: "uses <button>, <input>, <mat-select>, <ds-card>: build the interface from the design system's ds- components, the application's own components and plain HTML for text (FDS-001); a missing component is a Gap under FDS-006",
    },
  ]);
});
