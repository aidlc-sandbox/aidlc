import { test } from "node:test";
import assert from "node:assert/strict";
import { citingArtifacts, citingPullRequests, type CitableArtifact, type OpenPullRequest } from "./citing.ts";

// Front matter as the depreciation Run has it on main.
const ARTIFACTS: CitableArtifact[] = [
  { path: "docs/plan.md", frontMatter: { id: "DEP-PLAN", epics: ["DEP-E01", "DEP-E02"] } },
  { path: "docs/epics/DEP-E01-periods.md", frontMatter: { id: "DEP-E01", covers: ["DEP-BR-001"], needs: [] } },
  { path: "docs/epics/DEP-E02-profiles.md", frontMatter: { id: "DEP-E02", covers: ["DEP-BR-005"], needs: ["DEP-E01"] } },
  { path: "docs/adr/DEP-AD-001-one-service-and-one-app.md", frontMatter: { id: "DEP-AD-001", status: "accepted", targets: ["depreciation-service", "depreciation-app"], reuses: [] } },
  { path: "docs/adr/DEP-AD-011-depreciation-app-screens.md", frontMatter: { id: "DEP-AD-011", status: "accepted", targets: ["depreciation-app"], standards: ["FCO-011"] } },
  {
    path: "docs/stories/DEP-E01-S01-fiscal-periods.md",
    frontMatter: { id: "DEP-E01-S01", epic: "DEP-E01", decisions: ["DEP-AD-001"], tasks: [{ id: "DEP-E01-S01-T1", target: "depreciation-service", operations: ["depreciation-service#listFiscalPeriods"] }] },
  },
  {
    path: "docs/stories/DEP-E01-S02-propose.md",
    frontMatter: {
      id: "DEP-E01-S02",
      epic: "DEP-E01",
      decisions: ["DEP-AD-011"],
      tasks: [{ id: "DEP-E01-S02-T2", target: "depreciation-app", operations: ["depreciation-service#proposeCategoryParameters"] }],
    },
  },
  { path: "docs/designs/DEP-E01/design.md", frontMatter: { id: "DEP-E01", epic: "DEP-E01", stories: ["DEP-E01-S02"], targets: ["depreciation-app"] } },
  {
    path: "docs/repositories.yaml",
    frontMatter: {
      targets: [
        { id: "depreciation-service", kind: "service", consumes: [], decision: "DEP-AD-001" },
        { id: "depreciation-app", kind: "app", consumes: ["depreciation-service"], decision: "DEP-AD-001" },
      ],
    },
  },
];

const paths = (artifacts: CitableArtifact[]) => artifacts.map((a) => a.path);

test("a Contract is cited by the decisions on its Target, the stories that call it and the manifest", () => {
  assert.deepEqual(paths(citingArtifacts({ stage: "architecture", artifact: "depreciation-service" }, ARTIFACTS, "DEP")), [
    "docs/adr/DEP-AD-001-one-service-and-one-app.md",
    "docs/stories/DEP-E01-S01-fiscal-periods.md",
    "docs/stories/DEP-E01-S02-propose.md",
    "docs/repositories.yaml",
  ]);
});

test("a decision is cited by the stories and the manifest that name it, never by itself", () => {
  assert.deepEqual(paths(citingArtifacts({ stage: "architecture", artifact: "DEP-AD-001" }, ARTIFACTS, "DEP")), ["docs/stories/DEP-E01-S01-fiscal-periods.md", "docs/repositories.yaml"]);
  assert.deepEqual(paths(citingArtifacts({ stage: "architecture", artifact: "DEP-AD-011" }, ARTIFACTS, "DEP")), ["docs/stories/DEP-E01-S02-propose.md"]);
});

test("an epic is cited by the Plan, the epics that need it, its stories and its design proposal; a story by the design proposal", () => {
  assert.deepEqual(paths(citingArtifacts({ stage: "planning", artifact: "DEP-E01" }, ARTIFACTS, "DEP")), [
    "docs/plan.md",
    "docs/epics/DEP-E02-profiles.md",
    "docs/stories/DEP-E01-S01-fiscal-periods.md",
    "docs/stories/DEP-E01-S02-propose.md",
    "docs/designs/DEP-E01/design.md",
  ]);
  assert.deepEqual(paths(citingArtifacts({ stage: "stories", artifact: "DEP-E01-S02" }, ARTIFACTS, "DEP")), ["docs/designs/DEP-E01/design.md"]);
  assert.deepEqual(paths(citingArtifacts({ stage: "planning", artifact: "DEP-PLAN" }, ARTIFACTS, "DEP")), []);
});

test("nothing approved cites a design proposal: its epic's identifier is the epic's", () => {
  assert.deepEqual(citingArtifacts({ stage: "design", artifact: "DEP-E01" }, ARTIFACTS, "DEP"), []);
});

const PULLS: OpenPullRequest[] = [
  { repository: "o/depreciation-service", number: 2, headRef: "aidlc/code/DEP-E01-S01", title: "DEP-E01-S01 Fiscal periods", body: "`depreciation-service#listFiscalPeriods`", url: "u2" },
  { repository: "o/depreciation-app", number: 2, headRef: "aidlc/code/DEP-E01-S02", title: "DEP-E01-S02 Propose", body: "Gap on DEP-AD-011", url: "u3" },
  { repository: "o/depreciation", number: 6, headRef: "aidlc/stories/DEP-E02", title: "DEP-E02 Stories", body: "Builds on DEP-E01-S01 and DEP-AD-0012", url: "u4" },
];

test("an open pull request cites the Artifact by naming it, or as the Code of a story that cites it", () => {
  const refs = (pulls: OpenPullRequest[]) => pulls.map((p) => `${p.repository}#${p.number}`);
  const none = { stories: [], apps: [], exclude: [] };
  assert.deepEqual(refs(citingPullRequests({ stage: "architecture", artifact: "depreciation-service" }, PULLS, none)), ["o/depreciation-service#2"]);
  assert.deepEqual(refs(citingPullRequests({ stage: "architecture", artifact: "DEP-AD-001" }, PULLS, { ...none, stories: ["DEP-E01-S01"] })), ["o/depreciation-service#2"], "DEP-AD-0012 is not DEP-AD-001");
  assert.deepEqual(refs(citingPullRequests({ stage: "stories", artifact: "DEP-E01-S01" }, PULLS, none)), ["o/depreciation-service#2", "o/depreciation#6"]);
  assert.deepEqual(refs(citingPullRequests({ stage: "architecture", artifact: "DEP-AD-011" }, PULLS, { ...none, exclude: [{ repository: "o/depreciation-app", number: 2 }] })), [], "the pull requests it answers are listed apart");
});

test("the open pull requests that cite a design proposal are the Code of its epic's stories on an app", () => {
  const cited = citingPullRequests({ stage: "design", artifact: "DEP-E01" }, PULLS, { stories: [], apps: ["o/depreciation-app"], exclude: [] });
  assert.deepEqual(cited.map((p) => p.url), ["u3"]);
});
