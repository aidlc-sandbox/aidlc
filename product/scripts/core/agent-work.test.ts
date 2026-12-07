import { test } from "node:test";
import assert from "node:assert/strict";
import { agentPrompt, artifactNames, branchOf, canaryProblems, failureCause, identityOf, recordInputs, subjectOf, viewPaths, workItemOf, workOf, type FullAgentDefinition } from "./agent-work.ts";

const planning: FullAgentDefinition = {
  name: "planning",
  description: "Proposes the Plan and its epics.",
  model: "opus",
  effort: "high",
  skills: ["plan-and-epics"],
  tools: ["read", "search", "edit", "execute"],
  commands: ["node"],
  reads: [],
  writes: ["docs/plan.md", "docs/epics/<code>-E*.md"],
  timeout: 30,
  max_turns: 100,
};

const input = {
  item: workItemOf("planning", "DEP"),
  definition: planning,
  repository: "aidlc-sandbox/depreciation",
  base: "abc1234def5678",
  product: { repository: "aidlc-sandbox/aidlc", sha: "0123456789abcdef" },
  workingTree: "/home/runner/work/aidlc/aidlc/work",
  view: "/home/runner/work/_temp/aidlc",
};

test("the Planning Work item is the Run, on aidlc/planning/<code>, and fills <code> in writes", () => {
  const item = workItemOf("planning", "DEP");
  assert.equal(branchOf(item), "aidlc/planning/DEP");
  assert.deepEqual(identityOf(item), { code: "DEP" });
  assert.equal(subjectOf(item), "Run `DEP`");
  assert.deepEqual(artifactNames(item, 2), { transcript: "transcript-planning-DEP-2", changes: "changes-planning-DEP-2" });
  assert.deepEqual(workOf(input).writes, ["docs/plan.md", "docs/epics/DEP-E*.md"]);
});

test("a Stage without a Work item in the adapter, or a subject that is not a code, is refused", () => {
  assert.throws(() => workItemOf("architecture", "DEP"), /"architecture" has no Work item/);
  for (const code of ["dep", "DEP/x", "D", ""]) assert.throws(() => workItemOf("planning", code), /not a Bounded context code/, code);
});

test("work.json names the working tree, the view's folders, the Skills and the body file", () => {
  const work = workOf(input);
  assert.deepEqual(work, {
    stage: "planning",
    agent: "planning",
    subject: "DEP",
    code: "DEP",
    target: null,
    work_item: "aidlc/planning/DEP",
    repository: "aidlc-sandbox/depreciation",
    base: "abc1234def5678",
    product: { repository: "aidlc-sandbox/aidlc", sha: "0123456789abcdef" },
    writes: ["docs/plan.md", "docs/epics/DEP-E*.md"],
    folders: {
      working_tree: "/home/runner/work/aidlc/aidlc/work",
      view: "/home/runner/work/_temp/aidlc",
      product_scripts: "/home/runner/work/_temp/aidlc/product/scripts",
      skills: ["/home/runner/work/_temp/aidlc/skills/plan-and-epics/SKILL.md"],
      reference: null,
    },
    pull_request_body: "/home/runner/work/_temp/aidlc/output/pull-request.md",
  });
  assert.equal(workOf({ ...input, definition: { ...planning, reads: ["standards.backend"] } }).folders.reference, "/home/runner/work/_temp/aidlc/reference");
});

test("the Work item runs its Stage's Agent only", () => {
  assert.throws(() => workOf({ ...input, definition: { ...planning, name: "stories" } }), /runs the `planning` Agent, not `stories`/);
});

test("the view is one absolute folder with the instruction file, the inputs and one writable output folder", () => {
  const paths = viewPaths("/t/aidlc");
  assert.equal(paths.instructionFile, "/t/aidlc/product/AGENTS.md");
  assert.equal(paths.workFile, "/t/aidlc/input/work.json");
  assert.equal(paths.pullRequestBody, "/t/aidlc/output/pull-request.md");
  assert.throws(() => viewPaths("relative/aidlc"), /absolute folder/);
});

test("the prompt points at work.json and every Skill, then carries the definition's body", () => {
  const prompt = agentPrompt(workOf(input), "\nPropose the Plan.\n");
  assert.match(prompt, /^You are the `planning` Agent of Northwind AI-SDLC\./);
  assert.match(prompt, /`\/home\/runner\/work\/_temp\/aidlc\/input\/work.json`/);
  assert.match(prompt, /- `\/home\/runner\/work\/_temp\/aidlc\/skills\/plan-and-epics\/SKILL.md`/);
  assert.ok(prompt.endsWith("# Your job\n\nPropose the Plan.\n"));
});

test("the Agent record's inputs name who started it, what it read from its repository, the Reference and the product", () => {
  const work = workOf(input);
  assert.deepEqual(recordInputs({ work, referencePaths: [], reference: null, trigger: { event: "start-run dispatch", actor: "fabio-vitali" } }), [
    { input: "start-run dispatch", origin: "GitHub `fabio-vitali`" },
    { input: "`docs/specification.md`", origin: "this repository, `main` at `abc1234`" },
    { input: "`docs/specification.index.md`", origin: "this repository, `main` at `abc1234`" },
    { input: "the `planning` Agent definition and the Product instruction file", origin: "product at `0123456`" },
    { input: "Skill `plan-and-epics`", origin: "product at `0123456`" },
  ]);
  const withReference = recordInputs({ work, referencePaths: ["standards/coding.md"], reference: { repository: "aidlc-sandbox/reference", tag: "v0.1.0" }, trigger: { event: "e", actor: "a" } });
  assert.deepEqual(withReference[3], { input: "`standards/coding.md`", origin: "`aidlc-sandbox/reference` at `v0.1.0`" });
});

const line = (event: unknown) => JSON.stringify(event);
const init = (extra: Record<string, unknown> = {}) => line({ type: "system", subtype: "init", skills: [], slash_commands: [], ...extra });
const said = (text: string) => line({ type: "assistant", message: { content: [{ type: "text", text }] } });
const read = (text: string) => line({ type: "user", message: { content: [{ type: "tool_result", content: text }] } });

test("the canary passes when no Skill is listed and no marker comes back from the Agent", () => {
  assert.deepEqual(canaryProblems([init(), said("Plan written."), ""].join("\n"), ["CANARY-MD-1"]), []);
});

test("a file read through a tool is not a load: a marker counts only in the Agent's own text", () => {
  assert.deepEqual(canaryProblems([init(), read("Always start with CANARY-MD-1."), said("Done.")].join("\n"), ["CANARY-MD-1"]), []);
});

test("a listed Skill or slash command, a marker in the Agent's text or a missing init event fails the canary", () => {
  assert.deepEqual(canaryProblems([init({ skills: ["canary"], slash_commands: ["canary", "init"] }), said("CANARY-MD-1 Plan written."), said("CANARY-MD-1 again")].join("\n"), ["CANARY-MD-1", "CANARY-SKILL-1"]), [
    "the CLI listed the Skills canary",
    "the CLI listed the slash commands canary, init",
    "the Agent wrote the canary marker CANARY-MD-1",
  ]);
  assert.deepEqual(canaryProblems(said("hello"), []), ["the transcript has no init event"]);
});

test("an Agent that did not end successfully publishes nothing, and the cause says why", () => {
  assert.equal(failureCause("success"), null);
  assert.match(failureCause("error_max_turns")!, /max_turns\. Nothing is published\.$/);
  assert.match(failureCause(null)!, /time limit, the usage limit or a crash/);
  assert.match(failureCause("error_during_execution")!, /ended with `error_during_execution`/);
});
