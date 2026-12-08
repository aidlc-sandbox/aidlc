import { test } from "node:test";
import assert from "node:assert/strict";
import { checkStories, identifiersOfIndex, type StoriesSnapshot, type StoryFile } from "./stories.ts";

const BODY = `
# DEP-E01-S01 Propose category parameters

## Story

As a fixed asset accountant, I want to propose a version of the category parameters, so that a supervisor can approve it.

## Acceptance criteria

- **DEP-BR-031.** Given parameters within the limits, when the accountant proposes them, then a version is pending approval.

## Tasks

### DEP-E01-S01-T1 Accept and validate a proposal

The service accepts a proposal and validates it.

### DEP-E01-S01-T2 The proposal form

The application shows the form.
`;

function story(overrides: Record<string, unknown> = {}, body = BODY, path = "docs/stories/DEP-E01-S01-propose-category-parameters.md"): StoryFile {
  return {
    path,
    frontMatter: {
      id: "DEP-E01-S01",
      epic: "DEP-E01",
      covers: ["DEP-BR-031", "DEP-UF-04"],
      decisions: ["DEP-AD-001"],
      tasks: [
        { id: "DEP-E01-S01-T1", target: "depreciation-service", operations: ["depreciation-service#proposeCategoryParameters"] },
        { id: "DEP-E01-S01-T2", target: "depreciation-app", operations: ["depreciation-service#proposeCategoryParameters", "depreciation-service#listAssetCategories"] },
      ],
      ...overrides,
    },
    body,
  };
}

function snapshot(stories: StoryFile[], epic: string | null = "DEP-E01"): StoriesSnapshot {
  return {
    code: "DEP",
    identifiers: ["DEP-3.2", "DEP-BR-031", "DEP-BR-032", "DEP-UF-04"],
    epics: [
      { path: "docs/epics/DEP-E01-periods.md", frontMatter: { id: "DEP-E01", covers: ["DEP-BR-031", "DEP-UF-04", "DEP-3.2"] } },
      { path: "docs/epics/DEP-E02-profiles.md", frontMatter: { id: "DEP-E02", covers: ["DEP-BR-032"] } },
    ],
    stories,
    decisions: ["DEP-AD-001", "DEP-AD-002"],
    targets: [
      { id: "depreciation-service", consumes: [] },
      { id: "depreciation-app", consumes: ["depreciation-service"] },
    ],
    operations: { "depreciation-service": ["proposeCategoryParameters", "listAssetCategories", "categoryParametersApproved"] },
    epic,
  };
}

const messages = (s: StoriesSnapshot) => checkStories(s).map((p) => p.message);

test("an epic's stories with Tasks on Targets of the manifest and real Contract operations pass", () => {
  assert.deepEqual(checkStories(snapshot([story()])), []);
  assert.deepEqual(checkStories(snapshot([story()], null)), []);
});

test("every rule of the epic's covers must be in one of its stories", () => {
  const s = snapshot([story({ covers: ["DEP-UF-04"] })]);
  assert.deepEqual(messages(s), ["DEP-BR-031 is in DEP-E01's `covers` but in none of its stories'"]);
});

test("an epic named for the check must exist and have stories", () => {
  assert.deepEqual(messages(snapshot([story()], "DEP-E09")), ["holds no epic with id DEP-E09"]);
  assert.deepEqual(messages(snapshot([story()], "DEP-E02")), ["holds no story of DEP-E02", "DEP-BR-032 is in DEP-E02's `covers` but in none of its stories'"]);
});

test("the identifier, the file name and the epic must agree", () => {
  assert.match(messages(snapshot([story({ id: "DEP-E01-S1" })]))[0]!, /must be a story identifier `DEP-Enn-Smm`/);
  assert.deepEqual(messages(snapshot([story({}, BODY, "docs/stories/DEP-E01-S01.md")])), ["the file name must be `DEP-E01-S01-<slug>.md` with a kebab-case slug"]);
  assert.ok(messages(snapshot([story({ epic: "DEP-E02" })], null)).includes("`epic` must be DEP-E01, the epic its id names"));
  const twice = [story(), story({}, BODY, "docs/stories/DEP-E01-S01-again.md")];
  assert.ok(messages(snapshot(twice)).includes("the id DEP-E01-S01 is also the id of docs/stories/DEP-E01-S01-propose-category-parameters.md"));
});

test("covers and decisions cite only what exists", () => {
  assert.deepEqual(messages(snapshot([story({ covers: ["DEP-BR-031", "DEP-BR-999"], decisions: ["DEP-AD-009"] })])), [
    "`covers` cites DEP-BR-999, which is not in the Specification index",
    "`decisions` cites DEP-AD-009, which is not an architecture decision under docs/adr/",
  ]);
});

test("every Task is numbered, names a Target of the manifest and operations its Target owns or consumes", () => {
  const tasks = [
    { id: "DEP-E01-S01-T2", target: "depreciation-service", operations: ["depreciation-service#proposeCategoryParameters"] },
    { id: "DEP-E01-S01-T2", target: "ledger-service", operations: [] },
  ];
  assert.deepEqual(messages(snapshot([story({ tasks })])), [
    "Task 1 must have the id DEP-E01-S01-T1: Tasks are numbered from T1 in order",
    "DEP-E01-S01-T2 names ledger-service, which is not a Target of the manifest",
  ]);
  const operations = [
    { id: "DEP-E01-S01-T1", target: "depreciation-service", operations: ["depreciation-service#inventedOperation", "proposeCategoryParameters", "depreciation-app#showForm"] },
    { id: "DEP-E01-S01-T2", target: "depreciation-app", operations: ["depreciation-service#listAssetCategories"], files: ["src/app/form.ts"] },
  ];
  assert.deepEqual(messages(snapshot([story({ tasks: operations })])), [
    "DEP-E01-S01-T1: depreciation-service#inventedOperation is not an operation of the Contract of depreciation-service under docs/contracts/depreciation-service/",
    "DEP-E01-S01-T1: proposeCategoryParameters is not `<target>#<operationId>`",
    "DEP-E01-S01-T1: depreciation-app#showForm belongs to depreciation-app, which depreciation-service neither is nor consumes",
    "Task 2 has keys a Task does not carry: files",
  ]);
  assert.deepEqual(messages(snapshot([story({ tasks: [] })])), ["`tasks` must list at least one Task, each with `id`, `target` and `operations`"]);
});

test("a story without a manifest is refused: its Tasks name no Target that exists", () => {
  assert.ok(messages({ ...snapshot([story()]), targets: null }).includes("is missing or does not parse: every Task names a Target of the manifest"));
});

test("the body has Story, Given/When/Then acceptance criteria and a heading per Task, and names no file of a Target", () => {
  assert.deepEqual(messages(snapshot([story({}, BODY.replace("## Story", "## Narrative"))])), ['the body lacks the section "## Story"']);
  assert.deepEqual(messages(snapshot([story({}, BODY.replace("Given parameters", "With parameters"))])), ["the acceptance criteria must be written as Given/When/Then"]);
  assert.deepEqual(messages(snapshot([story({}, BODY.replace("### DEP-E01-S01-T2", "### T2"))])), ["the Tasks section has no `### DEP-E01-S01-T2` heading"]);
  const swapped = BODY.replace("## Acceptance criteria", "## Placeholder").replace("## Tasks", "## Acceptance criteria").replace("## Placeholder", "## Tasks");
  assert.ok(messages(snapshot([story({}, swapped)])).includes("the sections must come in the order Story, Acceptance criteria, Tasks"));
  assert.deepEqual(messages(snapshot([story({}, BODY.replace("The service accepts", "Change `src/main/java/Parameters.java` so it accepts"))])), [
    "names the file src/main/java/Parameters.java: a story names Targets and Contract operations, never files",
  ]);
  assert.deepEqual(messages(snapshot([story({}, `${BODY}\nSee [the epic](../epics/DEP-E01-periods.md).\n`)])), []);
});

test("the identifiers of an index are those of its four tables", () => {
  const index = [
    "## Sections",
    "| Section | Title | Lines |",
    "| --- | --- | --- |",
    "|  | Document control | 5-38 |",
    "| DEP-1 | Purpose | 40-90 |",
    "| DEP-18.1.2 | Commands | 900-910 |",
    "## Rules",
    "| Rule | Title | Section | Lines | Cited by |",
    "| DEP-BR-001 | Roles | DEP-3.1 | 129 | DEP-19.4 |",
    "## Examples",
    "| DEP-EX-01 | Straight-line | DEP-5.7 | 297-319 |",
    "## User functions",
    "| DEP-UF-04 | Propose | DEP-3.3 | 168 |",
    "## Other",
    "| DEP-X | not an identifier table | |",
  ].join("\n");
  assert.deepEqual(identifiersOfIndex(index), ["DEP-1", "DEP-18.1.2", "DEP-BR-001", "DEP-EX-01", "DEP-UF-04"]);
});
