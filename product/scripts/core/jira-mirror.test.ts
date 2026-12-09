import { createHash } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  approvalOf,
  codePullRequestOf,
  describeAction,
  descriptionSignature,
  doneTransition,
  globalIdOf,
  mirrorActors,
  mirrorDescription,
  mirrorPlan,
  runOfMain,
  runQuery,
  wakeOfMirror,
  type MirrorAction,
  type MirroredRun,
  type MirrorIssue,
  type MirrorJira,
  type MirrorPlan,
  type MirrorSettings,
  type PullRequestRef,
} from "./jira-mirror.ts";
import type { MainFiles } from "./run-snapshot.ts";

const DELIVERY = "northwind/depreciation";
const SERVICE = "northwind/depreciation-service";
const APP = "northwind/depreciation-app";
const SETTINGS: MirrorSettings = { label_prefix: "aidlc-", global_id: "aidlc:<repo>:<id>:<kind>[:<target>]", mirrored_kinds: ["epic", "story", "task"] };
const JIRA: MirrorJira = {
  projectKey: "AIDLC",
  issueTypes: { epic: "10000", story: "10002", task: "10001", review: "10005" },
  requiredFieldDefaults: { customfield_10042: { id: "10020" } },
};

const TEXTS: Record<string, string> = {
  "docs/specification.index.md": "---\ncode: DEP\n---\n# Index\n",
  "docs/plan.md": "---\nid: DEP-PLAN\nepics: [DEP-E01, DEP-E02]\n---\n# Plan\n",
  "docs/repositories.yaml": [
    "targets:",
    "  - id: depreciation-service",
    "    kind: service",
    "    repository: depreciation-service",
    "  - id: depreciation-app",
    "    kind: app",
    "    repository: depreciation-app",
    "    consumes: [depreciation-service]",
    "",
  ].join("\n"),
  "docs/epics/DEP-E01-periods.md": "---\nid: DEP-E01\ntitle: Fiscal periods and parameters\ncovers: []\nneeds: []\n---\n# DEP-E01\n",
  "docs/epics/DEP-E02-profiles.md": "---\nid: DEP-E02\ntitle: Profiles and schedules\ncovers: []\nneeds: [DEP-E01]\n---\n# DEP-E02\n",
  "docs/adr/DEP-AD-004-fiscal-calendar.md": "---\nid: DEP-AD-004\nstatus: accepted\n---\n# Decision\n",
  "docs/stories/DEP-E01-S01-fiscal-periods.md": [
    "---",
    "id: DEP-E01-S01",
    "title: Fiscal periods and their status",
    "epic: DEP-E01",
    "covers: []",
    "decisions: [DEP-AD-004]",
    "tasks:",
    "  - id: DEP-E01-S01-T1",
    "    target: depreciation-service",
    "    operations: []",
    "---",
    "",
    "# DEP-E01-S01 Fiscal periods and their status",
    "",
    "## Tasks",
    "",
    "### DEP-E01-S01-T1 List the periods and their status",
    "",
    "**Target:** depreciation-service",
    "",
  ].join("\n"),
  "docs/stories/DEP-E01-S02-propose.md": [
    "---",
    "id: DEP-E01-S02",
    "title: Propose category parameters",
    "epic: DEP-E01",
    "covers: []",
    "decisions: []",
    "tasks:",
    "  - id: DEP-E01-S02-T1",
    "    target: depreciation-service",
    "    operations: []",
    "  - id: DEP-E01-S02-T2",
    "    target: depreciation-app",
    "    operations: []",
    "---",
    "",
    "## Tasks",
    "",
    "### DEP-E01-S02-T1 Keep the versions",
    "",
    "### DEP-E01-S02-T2 The Category parameters screen",
    "",
  ].join("\n"),
};

function files(texts: Record<string, string> = TEXTS, extra: string[] = ["docs/designs/DEP-E01/design.md", "docs/designs/DEP-E01/screens/list.png"]): MainFiles {
  const paths = [...Object.keys(texts), ...extra];
  return { tree: paths.map((path) => ({ path, sha: createHash("sha1").update(path).digest("hex") })), texts };
}

function pull(repository: string, number: number, merged: boolean, title = `pull request ${number}`): PullRequestRef {
  return { repository, number, url: `https://github.com/${repository}/pull/${number}`, title, merged };
}

const APPROVALS: MirroredRun["approvals"] = {
  "docs/epics/DEP-E01-periods.md": pull(DELIVERY, 1, true, "DEP Plan: Depreciation in 2 epics"),
  "docs/epics/DEP-E02-profiles.md": pull(DELIVERY, 1, true, "DEP Plan: Depreciation in 2 epics"),
  "docs/stories/DEP-E01-S01-fiscal-periods.md": pull(DELIVERY, 4, true, "DEP-E01 Stories"),
  "docs/stories/DEP-E01-S02-propose.md": pull(DELIVERY, 4, true, "DEP-E01 Stories"),
};

function run(change: Partial<MirroredRun> = {}, texts?: Record<string, string>): MirroredRun {
  return { ...runOfMain(DELIVERY, "https://github.com/", files(texts)), approvals: APPROVALS, codePullRequests: {}, ...change };
}

/** Jira as the plan leaves it: applies each write to a copy of the issues. */
function applied(issues: readonly MirrorIssue[], plan: MirrorPlan): MirrorIssue[] {
  const result = issues.map((i) => structuredClone(i));
  const keys = { ...plan.keys };
  let next = 100;
  const byId = (id: string) => result.find((i) => i.key === keys[id])!;
  let linkId = 1000;
  for (const action of plan.actions) {
    switch (action.kind) {
      case "create": {
        const key = `AIDLC-${next++}`;
        keys[action.id] = key;
        result.push({
          key,
          issueTypeId: (action.fields["issuetype"] as { id: string }).id,
          created: `2026-12-09T12:00:${String(next).padStart(2, "0")}.000+0000`,
          summary: String(action.fields["summary"]),
          description: action.fields["description"] as MirrorIssue["description"],
          labels: [...(action.fields["labels"] as string[])],
          parentKey: action.parent ? keys[action.parent]! : null,
          statusCategory: "new",
          property: action.property,
          remoteLinks: [],
        });
        break;
      }
      case "edit": {
        const issue = action.key ? result.find((i) => i.key === action.key)! : byId(action.id);
        if (action.fields["summary"] !== undefined) issue.summary = String(action.fields["summary"]);
        if (action.fields["description"] !== undefined) issue.description = action.fields["description"] as MirrorIssue["description"];
        if (action.parent) issue.parentKey = keys[action.parent]!;
        issue.labels = [...issue.labels.filter((l) => !action.removeLabels.includes(l)), ...action.addLabels];
        break;
      }
      case "property":
        byId(action.id).property = action.value;
        break;
      case "link": {
        const issue = byId(action.id);
        issue.remoteLinks = [...issue.remoteLinks.filter((l) => l.globalId !== action.link.globalId), { id: linkId++, ...action.link }];
        break;
      }
      case "unlink": {
        const issue = byId(action.id);
        issue.remoteLinks = issue.remoteLinks.filter((l) => l.id !== action.linkId);
        break;
      }
      case "done":
        byId(action.id).statusCategory = "done";
        break;
    }
  }
  return result;
}

/** The Run mirrored once, as Jira then holds it. */
function mirrored(source: MirroredRun = run()): MirrorIssue[] {
  return applied([], mirrorPlan(source, [], JIRA, SETTINGS));
}

function issueOf(issues: readonly MirrorIssue[], id: string): MirrorIssue {
  return issues.find((i) => i.labels.includes(`aidlc-${id}`))!;
}

function kinds(actions: readonly MirrorAction[]): string[] {
  return actions.map((a) => `${a.kind} ${a.id}`);
}

const MERGED = {
  "DEP-E01-S01": { "depreciation-service": pull(SERVICE, 2, true) },
  "DEP-E01-S02": { "depreciation-service": pull(SERVICE, 3, true), "depreciation-app": pull(APP, 2, true) },
};

// ---------------------------------------------------------------------------------------------
// What `main` says.

test("main gives the epics, the stories with their Tasks titled by their headings, the designs, the decisions and the Targets", () => {
  const r = runOfMain(DELIVERY, "https://github.com/", files());
  assert.equal(r.code, "DEP");
  assert.equal(r.serverUrl, "https://github.com");
  assert.deepEqual(r.epics.map((e) => [e.id, e.title]), [
    ["DEP-E01", "Fiscal periods and parameters"],
    ["DEP-E02", "Profiles and schedules"],
  ]);
  assert.deepEqual(r.stories.map((s) => [s.id, s.epic, s.decisions, s.tasks.map((t) => `${t.id} ${t.target}: ${t.title}`)]), [
    ["DEP-E01-S01", "DEP-E01", ["DEP-AD-004"], ["DEP-E01-S01-T1 depreciation-service: List the periods and their status"]],
    ["DEP-E01-S02", "DEP-E01", [], ["DEP-E01-S02-T1 depreciation-service: Keep the versions", "DEP-E01-S02-T2 depreciation-app: The Category parameters screen"]],
  ]);
  assert.deepEqual(r.designs, { "DEP-E01": "docs/designs/DEP-E01/design.md" });
  assert.deepEqual(r.decisions, { "DEP-AD-004": "docs/adr/DEP-AD-004-fiscal-calendar.md" });
  assert.deepEqual(r.targets, { "depreciation-service": SERVICE, "depreciation-app": APP });
});

test("the approving pull request is the one merged into main; a commit pushed without one approved nothing", () => {
  const facts = (number: number, mergedAt: string | null, baseRef = "main") => ({ number, state: "closed" as const, mergedAt, baseRef, headRef: "aidlc/planning/DEP", headRepository: DELIVERY, url: `u${number}`, title: `t${number}` });
  assert.deepEqual(approvalOf(DELIVERY, [facts(3, null), facts(1, "2026-12-01T10:00:00Z"), facts(5, "2026-12-02T10:00:00Z", "aidlc/stories/DEP-E01")]), {
    repository: DELIVERY,
    number: 1,
    url: "u1",
    title: "t1",
    merged: true,
  });
  assert.equal(approvalOf(DELIVERY, []), null);
});

test("a story's code pull request is the merged one into main, else the latest open one; a closed one, a fork's and one into another branch are not", () => {
  const facts = (number: number, state: "open" | "closed", mergedAt: string | null, headRef = "aidlc/code/DEP-E01-S01", headRepository: string | null = SERVICE) => ({
    number,
    state,
    mergedAt,
    baseRef: "main",
    headRef,
    headRepository,
    url: `u${number}`,
    title: `t${number}`,
  });
  assert.equal(codePullRequestOf(SERVICE, "DEP-E01-S01", [facts(2, "open", null), facts(4, "open", null)])?.number, 4);
  assert.deepEqual(codePullRequestOf(SERVICE, "DEP-E01-S01", [facts(2, "closed", "2026-12-03T00:00:00Z"), facts(4, "open", null)]), { repository: SERVICE, number: 2, url: "u2", title: "t2", merged: true });
  assert.equal(codePullRequestOf(SERVICE, "DEP-E01-S01", [facts(2, "closed", null), facts(3, "open", null, "aidlc/code/DEP-E01-S01", "someone/fork"), facts(5, "open", null, "aidlc/code/DEP-E01-S02")]), null);
  // Merged into another branch, it passed no Gate.
  assert.equal(codePullRequestOf(SERVICE, "DEP-E01-S01", [{ ...facts(6, "closed", "2026-12-04T00:00:00Z"), baseRef: "unprotected" }]), null);
});

// ---------------------------------------------------------------------------------------------
// Issue mapping and labels.

test("an epic becomes an Epic, a story a Story under it, a Task a Sub-task under its story, with only the mirror's fields", () => {
  const plan = mirrorPlan(run(), [], JIRA, SETTINGS);
  const creates = plan.actions.filter((a): a is Extract<MirrorAction, { kind: "create" }> => a.kind === "create");
  assert.deepEqual(
    creates.map((c) => [c.id, c.type, c.parent, (c.fields["issuetype"] as { id: string }).id, c.fields["summary"]]),
    [
      ["DEP-E01", "epic", null, "10000", "DEP-E01 Fiscal periods and parameters"],
      ["DEP-E02", "epic", null, "10000", "DEP-E02 Profiles and schedules"],
      ["DEP-E01-S01", "story", "DEP-E01", "10002", "DEP-E01-S01 Fiscal periods and their status"],
      ["DEP-E01-S02", "story", "DEP-E01", "10002", "DEP-E01-S02 Propose category parameters"],
      ["DEP-E01-S01-T1", "task", "DEP-E01-S01", "10001", "DEP-E01-S01-T1 List the periods and their status"],
      ["DEP-E01-S02-T1", "task", "DEP-E01-S02", "10001", "DEP-E01-S02-T1 Keep the versions"],
      ["DEP-E01-S02-T2", "task", "DEP-E01-S02", "10001", "DEP-E01-S02-T2 The Category parameters screen"],
    ],
  );
  const story = creates[2]!;
  // Sprints, assignees, story points and every other field are never written.
  assert.deepEqual(Object.keys(story.fields).sort(), ["customfield_10042", "description", "issuetype", "labels", "project", "summary"]);
  assert.deepEqual(story.fields["labels"], ["aidlc-DEP-E01-S01", "aidlc-run-DEP"]);
  assert.deepEqual(story.fields["customfield_10042"], { id: "10020" });
  assert.equal(descriptionSignature(story.fields["description"] as never), "Mirrored from https://github.com/northwind/depreciation/blob/main/docs/stories/DEP-E01-S01-fiscal-periods.md<https://github.com/northwind/depreciation/blob/main/docs/stories/DEP-E01-S01-fiscal-periods.md>. Change it by pull request.");
  assert.deepEqual(story.property, { identifier: "DEP-E01-S01", repository: DELIVERY, source: createHash("sha1").update("docs/stories/DEP-E01-S01-fiscal-periods.md").digest("hex") });
  // A Task's Artifact is its story.
  assert.match(JSON.stringify(creates[4]!.fields["description"]), /docs\/stories\/DEP-E01-S01-fiscal-periods\.md/);
});

test("a second run over what the first wrote writes nothing", () => {
  const source = run({ codePullRequests: { "DEP-E01-S01": MERGED["DEP-E01-S01"] } });
  const plan = mirrorPlan(source, mirrored(source), JIRA, SETTINGS);
  assert.deepEqual(plan.actions, []);
  assert.deepEqual(plan.notes, []);
});

test("the labels come from product.yaml; a missing own label is added, and nobody else's label is removed", () => {
  const settings: MirrorSettings = { ...SETTINGS, label_prefix: "nw-" };
  const plan = mirrorPlan(run(), [], JIRA, settings);
  const first = plan.actions[0] as Extract<MirrorAction, { kind: "create" }>;
  assert.deepEqual(first.fields["labels"], ["nw-DEP-E01", "nw-run-DEP"]);
  assert.match(runQuery(JIRA, settings, "DEP"), /labels = "nw-run-DEP"/);

  const issues = mirrored();
  const epic = issueOf(issues, "DEP-E01");
  epic.labels = ["aidlc-DEP-E01", "team-blue"];
  const again = mirrorPlan(run(), issues, JIRA, SETTINGS);
  // Found by the run label of the query; here it lost it, so the next query would not find it.
  assert.deepEqual(again.actions, [{ kind: "edit", id: "DEP-E01", fields: {}, addLabels: ["aidlc-run-DEP"], removeLabels: [] }]);
});

test("a summary or description changed in Jira is written back; Jira's own reshaping of the description is not a change", () => {
  const issues = mirrored();
  const story = issueOf(issues, "DEP-E01-S01");
  story.summary = "Periods (renamed in Jira)";
  const epic = issueOf(issues, "DEP-E01");
  epic.description = JSON.parse(JSON.stringify(epic.description).replace('"type":"paragraph"', '"type":"paragraph","attrs":{"localId":"x1"}'));
  const plan = mirrorPlan(run(), issues, JIRA, SETTINGS);
  assert.deepEqual(plan.actions, [{ kind: "edit", id: "DEP-E01-S01", fields: { summary: "DEP-E01-S01 Fiscal periods and their status" }, addLabels: [], removeLabels: [] }]);

  epic.description = mirrorDescription("https://example.com/elsewhere");
  assert.deepEqual(kinds(mirrorPlan(run(), issues, JIRA, SETTINGS).actions), ["edit DEP-E01", "edit DEP-E01-S01"]);
});

test("a changed Artifact updates the property's source SHA", () => {
  const issues = mirrored();
  const source = run();
  source.stories[0]!.sha = "a".repeat(40);
  const plan = mirrorPlan(source, issues, JIRA, SETTINGS);
  assert.deepEqual(plan.actions, [
    { kind: "property", id: "DEP-E01-S01", value: { identifier: "DEP-E01-S01", repository: DELIVERY, source: "a".repeat(40) } },
    { kind: "property", id: "DEP-E01-S01-T1", value: { identifier: "DEP-E01-S01-T1", repository: DELIVERY, source: "a".repeat(40) } },
  ]);
});

test("a Story moved under another issue in Jira is put back under its epic; a Sub-task is left where it is, with a note", () => {
  const issues = mirrored();
  issueOf(issues, "DEP-E01-S02").parentKey = issueOf(issues, "DEP-E02").key;
  issueOf(issues, "DEP-E01-S02-T1").parentKey = issueOf(issues, "DEP-E01-S01").key;
  const plan = mirrorPlan(run(), issues, JIRA, SETTINGS);
  assert.deepEqual(plan.actions, [{ kind: "edit", id: "DEP-E01-S02", fields: {}, parent: "DEP-E01", addLabels: [], removeLabels: [] }]);
  assert.equal(plan.notes.length, 1);
  assert.match(plan.notes[0]!, /DEP-E01-S02-T1\) is under .*, not under the issue of DEP-E01-S02: left there/);
});

// ---------------------------------------------------------------------------------------------
// Remote links.

test("every issue links its Artifact on main and its approving pull request; a Story its code and decisions, an Epic its design", () => {
  const source = run({ codePullRequests: { "DEP-E01-S02": { "depreciation-service": pull(SERVICE, 3, true), "depreciation-app": pull(APP, 2, false) } } });
  const links = (id: string) =>
    mirrorPlan(source, [], JIRA, SETTINGS)
      .actions.filter((a): a is Extract<MirrorAction, { kind: "link" }> => a.kind === "link" && a.id === id)
      .map((a) => [a.link.globalId, a.link.url, a.link.resolved]);
  assert.deepEqual(links("DEP-E01"), [
    ["aidlc:northwind/depreciation:DEP-E01:artifact", "https://github.com/northwind/depreciation/blob/main/docs/epics/DEP-E01-periods.md", false],
    ["aidlc:northwind/depreciation:DEP-E01:approval", "https://github.com/northwind/depreciation/pull/1", false],
    ["aidlc:northwind/depreciation:DEP-E01:design", "https://github.com/northwind/depreciation/blob/main/docs/designs/DEP-E01/design.md", false],
  ]);
  assert.deepEqual(links("DEP-E02").map((l) => l[0]), ["aidlc:northwind/depreciation:DEP-E02:artifact", "aidlc:northwind/depreciation:DEP-E02:approval"]);
  assert.deepEqual(links("DEP-E01-S01"), [
    ["aidlc:northwind/depreciation:DEP-E01-S01:artifact", "https://github.com/northwind/depreciation/blob/main/docs/stories/DEP-E01-S01-fiscal-periods.md", false],
    ["aidlc:northwind/depreciation:DEP-E01-S01:approval", "https://github.com/northwind/depreciation/pull/4", false],
    ["aidlc:northwind/depreciation:DEP-E01-S01:decision:DEP-AD-004", "https://github.com/northwind/depreciation/blob/main/docs/adr/DEP-AD-004-fiscal-calendar.md", false],
  ]);
  // A merged code pull request is a resolved link, an open one is not.
  assert.deepEqual(links("DEP-E01-S02").slice(2), [
    ["aidlc:northwind/depreciation:DEP-E01-S02:code:depreciation-service", "https://github.com/northwind/depreciation-service/pull/3", true],
    ["aidlc:northwind/depreciation:DEP-E01-S02:code:depreciation-app", "https://github.com/northwind/depreciation-app/pull/2", false],
  ]);
  assert.deepEqual(links("DEP-E01-S02-T2").map((l) => l[0]), ["aidlc:northwind/depreciation:DEP-E01-S02-T2:artifact", "aidlc:northwind/depreciation:DEP-E01-S02-T2:approval"]);
});

test("the globalId follows the template of product.yaml", () => {
  assert.equal(globalIdOf("aidlc:<repo>:<id>:<kind>[:<target>]", { repo: "o/r", id: "DEP-E01-S01", kind: "code", target: "svc" }), "aidlc:o/r:DEP-E01-S01:code:svc");
  assert.equal(globalIdOf("aidlc:<repo>:<id>:<kind>[:<target>]", { repo: "o/r", id: "DEP-E01", kind: "artifact" }), "aidlc:o/r:DEP-E01:artifact");
});

test("a link that changed is written again, a link the mirror no longer makes is removed, and other links are left alone", () => {
  const issues = mirrored(run({ codePullRequests: { "DEP-E01-S02": { "depreciation-app": pull(APP, 2, false) } } }));
  const story = issueOf(issues, "DEP-E01-S02");
  story.remoteLinks.push({ id: 7, globalId: "confluence:page-42", url: "https://wiki/42", title: "Notes", resolved: false });
  story.remoteLinks.push({ id: 8, globalId: null, url: "https://elsewhere", title: "A link added by hand", resolved: false });
  const epic = issueOf(issues, "DEP-E01");
  epic.remoteLinks.push({ id: 9, globalId: "aidlc:northwind/depreciation:DEP-E01:decision:DEP-AD-009", url: "https://old", title: "old", resolved: false });

  // The app's pull request was merged.
  const plan = mirrorPlan(run({ codePullRequests: { "DEP-E01-S02": { "depreciation-app": pull(APP, 2, true) } } }), issues, JIRA, SETTINGS);
  assert.deepEqual(
    plan.actions.map((a) => (a.kind === "link" ? `link ${a.link.globalId} ${a.link.resolved}` : a.kind === "unlink" ? `unlink ${a.globalId}` : `${a.kind} ${a.id}`)),
    ["unlink aidlc:northwind/depreciation:DEP-E01:decision:DEP-AD-009", "link aidlc:northwind/depreciation:DEP-E01-S02:code:depreciation-app true", "done DEP-E01-S02-T2"],
  );
});

// ---------------------------------------------------------------------------------------------
// Done.

test("a Sub-task moves to Done when its story's code pull request is merged on its Target", () => {
  const issues = mirrored();
  const plan = mirrorPlan(run({ codePullRequests: { "DEP-E01-S02": { "depreciation-service": pull(SERVICE, 3, true), "depreciation-app": pull(APP, 2, false) } } }), issues, JIRA, SETTINGS);
  assert.deepEqual(plan.actions.filter((a) => a.kind === "done"), [{ kind: "done", id: "DEP-E01-S02-T1" }]);
});

test("a Story moves when all its Sub-tasks are Done, an Epic when all its stories are, Sub-tasks first", () => {
  const issues = mirrored();
  const one = mirrorPlan(run({ codePullRequests: { "DEP-E01-S01": MERGED["DEP-E01-S01"] } }), issues, JIRA, SETTINGS);
  assert.deepEqual(kinds(one.actions.filter((a) => a.kind === "done")), ["done DEP-E01-S01-T1", "done DEP-E01-S01"]);

  const all = mirrorPlan(run({ codePullRequests: MERGED }), issues, JIRA, SETTINGS);
  assert.deepEqual(kinds(all.actions.filter((a) => a.kind === "done")), [
    "done DEP-E01-S01-T1",
    "done DEP-E01-S02-T1",
    "done DEP-E01-S02-T2",
    "done DEP-E01-S01",
    "done DEP-E01-S02",
    "done DEP-E01",
  ]);
  // An epic with no story yet is not done.
  assert.ok(!all.actions.some((a) => a.kind === "done" && a.id === "DEP-E02"));
});

test("an issue never moves back, and one moved to Done by hand is left there", () => {
  const issues = mirrored();
  for (const id of ["DEP-E02", "DEP-E01-S01", "DEP-E01-S01-T1"]) issueOf(issues, id).statusCategory = "done";
  // No code is merged: nothing moves, neither forward nor back.
  assert.deepEqual(mirrorPlan(run(), issues, JIRA, SETTINGS).actions, []);
  // Once everything is Done, nothing is moved again.
  const done = mirrored(run({ codePullRequests: MERGED }));
  assert.deepEqual(mirrorPlan(run({ codePullRequests: MERGED }), done, JIRA, SETTINGS).actions, []);
});

test("the transition to Done is chosen by its status category", () => {
  const transitions = [
    { id: "11", to: { statusCategory: { key: "new" } } },
    { id: "21", to: { statusCategory: { key: "indeterminate" } } },
    { id: "41", isAvailable: false, to: { statusCategory: { key: "done" } } },
    { id: "31", to: { statusCategory: { key: "done" } } },
  ];
  assert.equal(doneTransition(transitions), "31");
  assert.equal(doneTransition(transitions.slice(0, 2)), null);
});

// ---------------------------------------------------------------------------------------------
// Robustness.

test("an identifier that left main gets aidlc-removed, is never deleted or moved, and loses the label when it comes back", () => {
  const issues = mirrored();
  const without = { ...TEXTS };
  delete without["docs/epics/DEP-E02-profiles.md"];
  const plan = mirrorPlan(run({}, without), issues, JIRA, SETTINGS);
  assert.deepEqual(plan.actions, [{ kind: "edit", id: "DEP-E02", fields: {}, addLabels: ["aidlc-removed"], removeLabels: [] }]);
  const after = applied(issues, plan);
  assert.deepEqual(mirrorPlan(run({}, without), after, JIRA, SETTINGS).actions, []);
  assert.deepEqual(mirrorPlan(run(), after, JIRA, SETTINGS).actions, [{ kind: "edit", id: "DEP-E02", fields: {}, addLabels: [], removeLabels: ["aidlc-removed"] }]);
});

test("Review issues are left out of the run's query and of what is read", () => {
  const jql = runQuery(JIRA, SETTINGS, "DEP");
  assert.equal(jql, 'project = "AIDLC" AND labels = "aidlc-run-DEP" AND issuetype in (10000, 10002, 10001) ORDER BY created ASC');
  assert.ok(!jql.includes("10005"));

  const review: MirrorIssue = {
    key: "AIDLC-14",
    issueTypeId: "10005",
    created: "2026-12-01T00:00:00.000+0000",
    summary: "Review: DEP Stories",
    description: null,
    labels: ["aidlc-pr-depreciation-12", "aidlc-run-DEP", "aidlc-DEP-E01"],
    parentKey: null,
    statusCategory: "done",
    property: { identifier: "DEP-E01", repository: DELIVERY, source: "x" },
    remoteLinks: [],
  };
  const plan = mirrorPlan(run(), [review], JIRA, SETTINGS);
  assert.equal(plan.keys["DEP-E01"], undefined);
  assert.ok(!plan.actions.some((a) => a.kind !== "create" && a.kind !== "link"));
  assert.deepEqual(plan.notes, []);
});

test("the property is a guard: a label copied by hand, or a Run of the same code in another repository, is left alone", () => {
  const issues = mirrored();
  const epic = issueOf(issues, "DEP-E01");
  const copied: MirrorIssue = { ...structuredClone(epic), key: "AIDLC-7", created: "2026-01-01T00:00:00.000+0000", property: null };
  const other: MirrorIssue = { ...structuredClone(epic), key: "AIDLC-8", created: "2026-01-02T00:00:00.000+0000", property: { identifier: "DEP-E01", repository: "northwind/other", source: "x" } };
  const plan = mirrorPlan(run(), [copied, other, ...issues], JIRA, SETTINGS);
  assert.equal(plan.keys["DEP-E01"], epic.key);
  assert.deepEqual(plan.actions, []);
  assert.equal(plan.notes.length, 2);
  assert.match(plan.notes[0]!, /^AIDLC-7 carries aidlc-DEP-E01, but its property aidlc does not name DEP-E01 of northwind\/depreciation: left alone\.$/);
});

test("of two issues for one identifier the older is kept in line and the other labelled aidlc-removed", () => {
  const issues = mirrored();
  const epic = issueOf(issues, "DEP-E01");
  const second: MirrorIssue = { ...structuredClone(epic), key: "AIDLC-500", created: "2026-12-31T00:00:00.000+0000", summary: "stale" };
  const plan = mirrorPlan(run(), [second, ...issues], JIRA, SETTINGS);
  assert.equal(plan.keys["DEP-E01"], epic.key);
  assert.deepEqual(plan.actions, [{ kind: "edit", id: "DEP-E01", key: "AIDLC-500", fields: {}, addLabels: ["aidlc-removed"], removeLabels: [] }]);
  assert.equal(describeAction(plan.actions[0]!, plan.keys), "AIDLC-500 (a second issue for DEP-E01): add the label aidlc-removed");
  assert.match(plan.notes[0]!, /^AIDLC-500 is a second issue for DEP-E01; AIDLC-\d+ is the one kept in line, and AIDLC-500 is labelled aidlc-removed\.$/);
  const after = applied([second, ...issues], plan);
  assert.equal(after.find((i) => i.key === epic.key)!.labels.includes("aidlc-removed"), false);
  assert.deepEqual(mirrorPlan(run(), after, JIRA, SETTINGS).actions, []);
});

test("which issue is older is read from the time, whatever the offset Jira writes it in", () => {
  const issues = mirrored();
  const epic = { ...structuredClone(issueOf(issues, "DEP-E01")), key: "AIDLC-900", created: "2026-12-09T10:00:00.000+0100" };
  // Later as a string, earlier in time.
  const later = { ...structuredClone(epic), key: "AIDLC-901", created: "2026-12-09T09:30:00.000+0000" };
  const others = issues.filter((i) => i.key !== issueOf(issues, "DEP-E01").key);
  assert.equal(mirrorPlan(run(), [later, epic, ...others], JIRA, SETTINGS).keys["DEP-E01"], "AIDLC-900");
});

test("only the kinds of product.yaml are mirrored, and Tasks only with their stories", () => {
  const epicsOnly = mirrorPlan(run(), [], JIRA, { ...SETTINGS, mirrored_kinds: ["epic"] });
  assert.deepEqual(kinds(epicsOnly.actions.filter((a) => a.kind === "create")), ["create DEP-E01", "create DEP-E02"]);
  const noStories = mirrorPlan(run(), [], JIRA, { ...SETTINGS, mirrored_kinds: ["epic", "task"] });
  assert.ok(!noStories.actions.some((a) => a.kind === "create" && a.type === "task"));
  const noEpics = mirrorPlan(run(), [], JIRA, { ...SETTINGS, mirrored_kinds: ["story", "task"] });
  assert.ok(noEpics.actions.filter((a): a is Extract<MirrorAction, { kind: "create" }> => a.kind === "create" && a.type === "story").every((a) => a.parent === null));
});

test("the dry run's lines name each write and its issue", () => {
  const issues = mirrored();
  const plan = mirrorPlan(run({ codePullRequests: { "DEP-E01-S01": MERGED["DEP-E01-S01"] } }), issues, JIRA, SETTINGS);
  const lines = plan.actions.map((a) => describeAction(a, plan.keys));
  const story = issueOf(issues, "DEP-E01-S01").key;
  assert.ok(lines.includes(`${story} (DEP-E01-S01): move to Done`));
  assert.ok(lines.some((l) => l.startsWith(`${story} (DEP-E01-S01): link aidlc:northwind/depreciation:DEP-E01-S01:code:depreciation-service to https://github.com/northwind/depreciation-service/pull/2 (resolved)`)));
  const create = describeAction(mirrorPlan(run(), [], JIRA, SETTINGS).actions[2]!, {});
  assert.equal(create, 'create the Story DEP-E01-S01 under DEP-E01: "DEP-E01-S01 Fiscal periods and their status"');
});

// ---------------------------------------------------------------------------------------------
// The wake.

test("the wake names a Delivery repository: owner/name from a stub, the name alone by hand, with a dry run", () => {
  assert.deepEqual(wakeOfMirror({ name: "repository_dispatch", payload: { repository: DELIVERY }, inputs: {} }, "northwind"), { delivery: DELIVERY, dryRun: false });
  assert.deepEqual(wakeOfMirror({ name: "workflow_dispatch", payload: {}, inputs: { repository: "depreciation", dry_run: "true" } }, "northwind"), { delivery: DELIVERY, dryRun: true });
  assert.deepEqual(wakeOfMirror({ name: "workflow_dispatch", payload: {}, inputs: { repository: "depreciation", dry_run: false } }, "northwind"), { delivery: DELIVERY, dryRun: false });
  // The queue is keyed on the name as typed: a name with spaces would run beside another run.
  assert.ok("problem" in wakeOfMirror({ name: "workflow_dispatch", payload: {}, inputs: { repository: " depreciation " } }, "northwind"));
  for (const repository of ["other/depreciation", "depreciation", "", "northwind/a/b", 7]) {
    assert.ok("problem" in wakeOfMirror({ name: "repository_dispatch", payload: { repository }, inputs: {} }, "northwind"), String(repository));
  }
  assert.ok("problem" in wakeOfMirror({ name: "workflow_dispatch", payload: {}, inputs: { repository: "northwind/depreciation" } }, "northwind"));
  assert.ok("problem" in wakeOfMirror({ name: "push", payload: {}, inputs: {} }, "northwind"));
});

test("the mirror admits the agent App for a dispatch and the operator by hand", () => {
  const env = { operator: "the-operator", agentApp: "northwind-agent" };
  assert.deepEqual(mirrorActors("repository_dispatch", env), ["northwind-agent[bot]"]);
  assert.deepEqual(mirrorActors("workflow_dispatch", env), ["the-operator"]);
  assert.deepEqual(mirrorActors("push", env), []);
});
