import { test } from "node:test";
import assert from "node:assert/strict";
import { agentPrompt, artifactNames, executionNote, branchOf, canaryProblems, codeInputsProblem, failureCause, identityOf, recordInputs, stageInputOf, stageOf, subjectNameOf, subjectOf, viewPaths, workItemOf, workOf, type ContractCodeItem, type FullAgentDefinition } from "./agent-work.ts";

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
  assert.deepEqual(artifactNames(item, 2), { transcript: "transcript-planning-DEP-2", changes: "changes-planning-DEP-2", revisionInput: "revision-planning-DEP-2" });
  assert.deepEqual(workOf(input).writes, ["docs/plan.md", "docs/epics/DEP-E*.md"]);
});

test("the Architecture Work item is the Run too, on aidlc/architecture/<code>, run by the architecture Agent with the Reference material it reads", () => {
  const item = workItemOf("architecture", "DEP");
  assert.equal(branchOf(item), "aidlc/architecture/DEP");
  assert.equal(subjectOf(item), "Run `DEP`");
  const architecture: FullAgentDefinition = {
    ...planning,
    name: "architecture",
    skills: ["architecture-decision", "contract"],
    reads: ["standards", "catalog.capabilities", "devkit.index"],
    writes: ["docs/adr/<code>-AD-*.md", "docs/contracts/**", "docs/repositories.yaml"],
  };
  const work = workOf({ ...input, item, definition: architecture });
  assert.equal(work.stage, "architecture");
  assert.equal(work.work_item, "aidlc/architecture/DEP");
  assert.deepEqual(work.writes, ["docs/adr/DEP-AD-*.md", "docs/contracts/**", "docs/repositories.yaml"]);
  assert.equal(work.folders.reference, "/home/runner/work/_temp/aidlc/reference");
  const inputs = recordInputs({ work, referencePaths: ["catalog/index.yaml"], reference: { repository: "aidlc-sandbox/reference", tag: "v0.1.0" }, trigger: { event: "push to `main`", actor: "fabio-vitali" } });
  assert.deepEqual(
    inputs.filter((i) => i.origin.startsWith("this repository")).map((i) => i.input),
    ["`docs/specification.md`", "`docs/specification.index.md`", "`docs/plan.md`", "`docs/epics/`"],
  );
  assert.ok(inputs.some((i) => i.input === "`catalog/index.yaml`" && i.origin === "`aidlc-sandbox/reference` at `v0.1.0`"));
  assert.throws(() => workOf({ ...input, item, definition: planning }), /Architecture Work item runs the `architecture` Agent, not `planning`/);
});

test("the Stories Work item is an epic, on aidlc/stories/<epic>, and fills <code> and <epic> in writes", () => {
  const item = workItemOf("stories", "DEP-E01");
  assert.equal(branchOf(item), "aidlc/stories/DEP-E01");
  assert.deepEqual(identityOf(item), { code: "DEP", epic: "DEP-E01" });
  assert.equal(subjectOf(item), "epic `DEP-E01`");
  assert.equal(subjectNameOf(item), "DEP-E01");
  assert.equal(artifactNames(item, 1).transcript, "transcript-stories-DEP-E01-1");
  const stories: FullAgentDefinition = { ...planning, name: "stories", model: "sonnet", effort: "medium", skills: ["story-with-tasks"], writes: ["docs/stories/<epic>-S*.md"] };
  const work = workOf({ ...input, item, definition: stories });
  assert.equal(work.subject, "DEP-E01");
  assert.equal(work.code, "DEP");
  assert.equal(work.work_item, "aidlc/stories/DEP-E01");
  assert.deepEqual(work.writes, ["docs/stories/DEP-E01-S*.md"]);
  assert.equal(work.folders.reference, null);
  const inputs = recordInputs({ work, referencePaths: [], reference: null, trigger: { event: "push to `main`", actor: "fabio-vitali" } });
  assert.ok(inputs.some((i) => i.input === "`docs/repositories.yaml`"));
  assert.ok(inputs.some((i) => i.input === "`docs/contracts/`"));
  for (const subject of ["DEP", "DEP-E1", "DEP-E01-S01", "dep-e01", "D-E01"]) assert.throws(() => workItemOf("stories", subject), /not an epic identifier/, subject);
});

test("the Design Work item is an epic, on aidlc/design/<epic>, and fills <epic> in its folder of docs/designs/", () => {
  const item = workItemOf("design", "DEP-E01");
  assert.equal(branchOf(item), "aidlc/design/DEP-E01");
  assert.deepEqual(identityOf(item), { code: "DEP", epic: "DEP-E01" });
  assert.equal(subjectOf(item), "epic `DEP-E01`");
  assert.equal(artifactNames(item, 2).changes, "changes-design-DEP-E01-2");
  const design: FullAgentDefinition = { ...planning, name: "design", model: "sonnet", effort: "medium", skills: ["design-proposal"], writes: ["docs/designs/<epic>/design.md", "docs/designs/<epic>/mocks/*.html"] };
  const work = workOf({ ...input, item, definition: design });
  assert.equal(work.stage, "design");
  assert.equal(work.code, "DEP");
  assert.deepEqual(work.writes, ["docs/designs/DEP-E01/design.md", "docs/designs/DEP-E01/mocks/*.html"]);
  const inputs = recordInputs({ work, referencePaths: [], reference: null, trigger: { event: "push to `main`", actor: "fabio-vitali" } });
  assert.ok(inputs.some((i) => i.input === "`docs/stories/`"));
  assert.throws(() => workItemOf("design", "DEP"), /not an epic identifier/);
});

test("a Stage without a Work item in the adapter, or a subject that is not a code, is refused", () => {
  assert.throws(() => workItemOf("review", "DEP"), /"review" has no Work item/);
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
    tasks: [],
    work_item: "aidlc/planning/DEP",
    repository: "aidlc-sandbox/depreciation",
    base: "abc1234def5678",
    base_ref: "main",
    product: { repository: "aidlc-sandbox/aidlc", sha: "0123456789abcdef" },
    delivery: null,
    writes: ["docs/plan.md", "docs/epics/DEP-E*.md"],
    folders: {
      working_tree: "/home/runner/work/aidlc/aidlc/work",
      view: "/home/runner/work/_temp/aidlc",
      product_scripts: "/home/runner/work/_temp/aidlc/product/scripts",
      skills: ["/home/runner/work/_temp/aidlc/skills/plan-and-epics/SKILL.md"],
      reference: null,
    },
    pull_request_body: "/home/runner/work/_temp/aidlc/output/pull-request.md",
    revision: null,
    amendment: null,
    contract: null,
    retrospective: null,
  });
  assert.equal(workOf({ ...input, definition: { ...planning, reads: ["standards.backend"] } }).folders.reference, "/home/runner/work/_temp/aidlc/reference");
});

test("an Amendment is on aidlc/amend/<owning-stage>/<id>-<n>, run by the Agent of the Stage that owns the Artifact, with its writes", () => {
  const item = workItemOf("amend", "stories/DEP-E01-S02-1");
  assert.deepEqual(item, { kind: "amendment", stage: "stories", artifact: "DEP-E01-S02", n: 1, code: "DEP" });
  assert.equal(branchOf(item), "aidlc/amend/stories/DEP-E01-S02-1");
  assert.equal(subjectNameOf(item), "stories/DEP-E01-S02-1");
  assert.equal(subjectOf(item), "Story `DEP-E01-S02`");
  assert.deepEqual(identityOf(item), { code: "DEP", epic: "DEP-E01", story: "DEP-E01-S02" });
  assert.equal(stageOf(item, null).agent, "stories");
  assert.equal(stageOf(item, null).name, "Amendment");
  assert.equal(artifactNames(item, 1).transcript, "transcript-amendment-stories-DEP-E01-S02-1-1", "an artifact's name holds no slash");
  const stories: FullAgentDefinition = { ...planning, name: "stories", model: "sonnet", effort: "medium", skills: ["story-with-tasks"], writes: ["docs/stories/<epic>-S*.md"] };
  const work = workOf({ ...input, item, definition: stories, answers: ["aidlc-sandbox/depreciation-app#2"] });
  assert.equal(work.stage, "stories");
  assert.equal(work.work_item, "aidlc/amend/stories/DEP-E01-S02-1");
  assert.deepEqual(work.writes, ["docs/stories/DEP-E01-S*.md"]);
  assert.deepEqual(work.amendment, {
    artifact: "DEP-E01-S02",
    kind: "Story",
    files: ["docs/stories/DEP-E01-S02-*.md"],
    gaps: "/home/runner/work/_temp/aidlc/input/gaps.md",
    answers: ["aidlc-sandbox/depreciation-app#2"],
  });
  const prompt = agentPrompt(work, "Propose the stories of one epic.");
  assert.match(prompt, /# This execution is an Amendment of the Story `DEP-E01-S02`/);
  assert.match(prompt, /`aidlc-sandbox\/depreciation-app#2`; `\/home\/runner\/work\/_temp\/aidlc\/input\/gaps.md` quotes each Gap/);
  assert.match(prompt, /# Your Stage's job, as first given\n\nIt made the Artifact you now correct/);
  const inputs = recordInputs({ work, referencePaths: [], reference: null, trigger: { event: "push to `main`", actor: "fabio-vitali" } });
  assert.ok(inputs.some((i) => i.input === "`docs/stories/DEP-E01-S02-*.md`"));
  assert.ok(inputs.some((i) => i.input === "the Gaps on the Story `DEP-E01-S02`" && i.origin === "the bodies of `aidlc-sandbox/depreciation-app#2`"));
});

test("each owning Stage amends only its own kinds of Artifact; a Contract's Amendment waits for the Run's code", () => {
  assert.deepEqual(workItemOf("amend", "planning/DEP-PLAN-2"), { kind: "amendment", stage: "planning", artifact: "DEP-PLAN", n: 2, code: "DEP" });
  assert.equal(subjectOf(workItemOf("amend", "planning/DEP-E03-1")), "Epic `DEP-E03`");
  assert.equal(subjectOf(workItemOf("amend", "architecture/DEP-AD-011-1")), "Decision `DEP-AD-011`");
  assert.equal(subjectOf(workItemOf("amend", "design/DEP-E01-1")), "Design of `DEP-E01`");
  assert.deepEqual(identityOf(workItemOf("amend", "design/DEP-E01-1")), { code: "DEP", epic: "DEP-E01" });
  const contract = workItemOf("amend", "architecture/depreciation-service-1") as Extract<ReturnType<typeof workItemOf>, { kind: "amendment" }>;
  assert.deepEqual(contract, { kind: "amendment", stage: "architecture", artifact: "depreciation-service", n: 1, code: null });
  assert.equal(subjectOf(contract), "Contract `depreciation-service`");
  assert.throws(() => identityOf(contract), /needs the Bounded context code of its Run/);
  assert.deepEqual(identityOf({ ...contract, code: "DEP" }), { code: "DEP" });
  assert.deepEqual(stageOf({ ...contract, code: "DEP" }, null).inputs.at(-1), "docs/contracts/depreciation-service/");
  for (const subject of ["code/DEP-E01-S01-1", "planning/DEP-AD-001-1", "stories/DEP-E01-1", "design/DEP-E01-S01-1", "architecture/DEP-E01-1", "planning/DEP-PLAN", "planning/DEP-PLAN-0", "architecture/Depreciation-1"]) {
    assert.throws(() => workItemOf("amend", subject), /not an Amendment's subject|not an Artifact the/, subject);
  }
});

test("the Work item runs its Stage's Agent only", () => {
  assert.throws(() => workOf({ ...input, definition: { ...planning, name: "stories" } }), /runs the `planning` Agent, not `stories`/);
});

test("the view is one absolute folder with the instruction file, the inputs and one writable output folder", () => {
  const paths = viewPaths("/t/aidlc");
  assert.equal(paths.instructionFile, "/t/aidlc/product/AGENTS.md");
  assert.equal(paths.workFile, "/t/aidlc/input/work.json");
  assert.equal(paths.pullRequestBody, "/t/aidlc/output/pull-request.md");
  assert.equal(paths.kustomize, "/t/aidlc/tools/kustomize");
  assert.throws(() => viewPaths("relative/aidlc"), /absolute folder/);
});

test("the prompt points at work.json and every Skill, then carries the definition's body", () => {
  const prompt = agentPrompt(workOf(input), "\nPropose the Plan.\n");
  assert.match(prompt, /^You are the `planning` Agent of Northwind AI-SDLC\./);
  assert.match(prompt, /`\/home\/runner\/work\/_temp\/aidlc\/input\/work.json`/);
  assert.match(prompt, /- `\/home\/runner\/work\/_temp\/aidlc\/skills\/plan-and-epics\/SKILL.md`/);
  assert.ok(prompt.endsWith("# Your job\n\nPropose the Plan.\n"));
});

const revision = { ...input, revision: { number: 2, limit: 5, pullRequest: 1 } };

test("a Revision works on the Work item's branch, and work.json names its reviews and its reply file", () => {
  const work = workOf(revision);
  assert.equal(work.base_ref, "aidlc/planning/DEP");
  assert.deepEqual(work.revision, {
    number: 2,
    limit: 5,
    pull_request: 1,
    review: "/home/runner/work/_temp/aidlc/input/review.md",
    checks: null,
    reply: "/home/runner/work/_temp/aidlc/output/revision-reply.md",
  });
});

test("a Revision's prompt says which Revision it is and where the reviews are, before the definition's body", () => {
  const prompt = agentPrompt(workOf(revision), "Propose the Plan.");
  assert.match(prompt, /# This execution is Revision 2 of 5\n\nYour pull request #1 is open/);
  assert.match(prompt, /Read `\/home\/runner\/work\/_temp\/aidlc\/input\/review.md`/);
  assert.match(prompt, /write the reply file `\/home\/runner\/work\/_temp\/aidlc\/output\/revision-reply.md`/);
  assert.ok(prompt.endsWith("Your job, as first given:\n\nPropose the Plan.\n"));
});

test("on gh-aw, execution.md says what this execution is, as the Claude Code prompt does", () => {
  assert.match(executionNote(workOf(input)), /^# This execution is a proposal\n\nNothing of yours is open for `aidlc\/planning\/DEP` yet/);
  const note = executionNote(workOf(revision));
  assert.match(note, /^# This execution is Revision 2 of 5\n\nYour pull request #1 is open/);
  assert.ok(agentPrompt(workOf(revision), "x").includes(note));
});

test("a Revision's record names each review with its author, and the branch it read", () => {
  const inputs = recordInputs({
    work: workOf(revision),
    referencePaths: [],
    reference: null,
    trigger: { event: "\"Request changes\" review", actor: "aidlc-proxy-reviewer" },
    reviews: [{ input: "review R1 and its 2 line comments", login: "fabio-vitali" }],
  });
  assert.deepEqual(inputs.slice(0, 3), [
    { input: "\"Request changes\" review", origin: "GitHub `aidlc-proxy-reviewer`" },
    { input: "review R1 and its 2 line comments", origin: "GitHub `fabio-vitali`" },
    { input: "`docs/specification.md`", origin: "this repository, `aidlc/planning/DEP` at `abc1234`" },
  ]);
  assert.ok(inputs.some((i) => i.input === "the Artifacts and the body of the pull request"));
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
  const ended = (outcome: string | null, extra: Partial<Parameters<typeof failureCause>[0]> = {}) => ({ outcome, isError: false, errorText: null, usageLimit: null, ...extra });
  const limits = { maxTurns: 100, timeoutMinutes: 30, step: "success" };
  assert.equal(failureCause(ended("success"), limits), null);
  assert.equal(failureCause(ended("error_max_turns"), limits), "the Agent reached its max_turns of 100. Nothing is published.");
  assert.equal(failureCause(ended(null), { ...limits, step: "failure" }), "the Agent did not end within its timeout of 30 minutes. Nothing is published.");
  assert.match(failureCause(ended(null), limits)!, /ended without a result: the CLI crashed/);
  assert.match(failureCause(ended(null), { ...limits, step: "cancelled" })!, /stopped before it ended: its job reached its time limit, or someone cancelled the run/);
  assert.match(failureCause(ended("error_during_execution"), limits)!, /ended with `error_during_execution`/);
  // A result of subtype success that is an error is no success.
  assert.equal(failureCause(ended("success", { isError: true, errorText: "API Error: 500" }), limits), 'the Agent\'s session ended with an error: "API Error: 500". Nothing is published.');
});

test("an Agent stopped by the usage limit says to re-run after the reset", () => {
  const record = { outcome: "success", isError: true, errorText: "You've hit your session limit · resets 6pm", usageLimit: { limit: "five_hour", resetsAt: "2026-12-08T18:00:00.000Z" } };
  const limits = { maxTurns: 100, timeoutMinutes: 30, step: "success" };
  assert.equal(
    failureCause(record, limits),
    "the Agent stopped at the subscription's usage limit (`five_hour`), which resets at 2026-12-08 18:00 UTC: re-run after the reset. Nothing is published.",
  );
  assert.equal(failureCause({ ...record, usageLimit: { limit: null, resetsAt: null } }, limits), "the Agent stopped at the subscription's usage limit: re-run after the reset. Nothing is published.");
});

const codeService: FullAgentDefinition = {
  ...planning,
  name: "code-service",
  model: "sonnet",
  effort: "medium",
  skills: ["code-service", "test-first"],
  commands: ["./mvnw", "node"],
  reads: ["standards.backend", "catalog.integration.approved"],
  writes: ["src/main/java/**", "src/test/java/**"],
  timeout: 60,
  max_turns: 200,
};
const code = {
  target: { id: "depreciation-service", kind: "service" as const, consumes: [] },
  tasks: ["DEP-E01-S01-T1"],
  delivery: { repository: "aidlc-sandbox/depreciation", sha: "87135e6aabbccdd" },
};
const codeInput = { ...input, item: workItemOf("code", "DEP-E01-S01"), definition: codeService, repository: "aidlc-sandbox/depreciation-service", code };

test("the Code Work item is a story on aidlc/code/<story>, run by the Agent of its Target's kind", () => {
  const item = workItemOf("code", "DEP-E01-S01");
  assert.deepEqual(item, { kind: "code", story: "DEP-E01-S01" });
  assert.equal(branchOf(item), "aidlc/code/DEP-E01-S01");
  assert.deepEqual(identityOf(item), { code: "DEP", epic: "DEP-E01", story: "DEP-E01-S01" });
  assert.equal(subjectOf(item), "story `DEP-E01-S01`");
  assert.equal(subjectNameOf(item), "DEP-E01-S01");
  assert.equal(artifactNames(item, 1).changes, "changes-code-DEP-E01-S01-1");
  assert.equal(stageOf(item, code.target).agent, "code-service");
  assert.equal(stageOf(item, code.target).repository, "service");
  assert.equal(stageOf(item, { ...code.target, kind: "app" }).agent, "code-app");
  assert.throws(() => stageOf(item, null), /needs its Target/);
  for (const subject of ["DEP-E01", "DEP", "DEP-E01-S01-T1", "dep-e01-s01"]) assert.throws(() => workItemOf("code", subject), /neither a story identifier nor Code for a changed Contract/, subject);
});

test("Code's work.json names its Target, the story's Tasks there and the Delivery repository's folder in the view", () => {
  const work = workOf(codeInput);
  assert.equal(work.stage, "code");
  assert.equal(work.target, "depreciation-service");
  assert.deepEqual(work.tasks, ["DEP-E01-S01-T1"]);
  assert.equal(work.repository, "aidlc-sandbox/depreciation-service");
  assert.deepEqual(work.delivery, {
    repository: "aidlc-sandbox/depreciation",
    sha: "87135e6aabbccdd",
    folder: "/home/runner/work/_temp/aidlc/delivery",
    inputs: ["docs/specification.index.md", "docs/specification.md", "docs/stories/", "docs/adr/", "docs/contracts/", "docs/repositories.yaml"],
  });
  assert.deepEqual(work.writes, ["src/main/java/**", "src/test/java/**"]);
  assert.throws(() => workOf({ ...codeInput, code: { ...code, target: { ...code.target, kind: "app" } } }), /runs the `code-app` Agent, not `code-service`/);
  assert.throws(() => workOf({ ...input, code }), /only Code has a Target, not Planning/);
});

test("Code's record names the Target's code from its branch, and the Delivery repository's files at the commit read", () => {
  const work = workOf(codeInput);
  const inputs = recordInputs({ work, referencePaths: ["catalog/fiscal-calendar/integration.md"], reference: { repository: "aidlc-sandbox/reference", tag: "v0.6.0" }, trigger: { event: "push to `main`", actor: "fabio-vitali" } });
  assert.ok(inputs.some((i) => i.input === "the Target's code and its Contract copies" && i.origin === "this repository, `main` at `abc1234`"));
  assert.ok(inputs.some((i) => i.input === "`docs/stories/`" && i.origin === "`aidlc-sandbox/depreciation`, `main` at `87135e6`"));
  assert.ok(inputs.some((i) => i.input === "`catalog/fiscal-calendar/integration.md`"));
  assert.ok(inputs.some((i) => i.input === "Skill `test-first`"));
});

const codeApp: FullAgentDefinition = { ...codeService, name: "code-app", skills: ["code-app", "test-first"], commands: ["npm", "node"], writes: ["src/app/features/**"] };
const appInput = { ...codeInput, definition: codeApp, repository: "aidlc-sandbox/depreciation-app", code: { ...code, target: { id: "depreciation-app", kind: "app" as const, consumes: ["depreciation-service"] }, tasks: ["DEP-E01-S02-T2"] }, item: workItemOf("code", "DEP-E01-S02") };

test("Code on an app also reads its epic's design proposal, its Markdown and its mocks, never the rendered images", () => {
  const work = workOf(appInput);
  assert.equal(work.agent, "code-app");
  assert.deepEqual(work.delivery?.inputs.slice(-2), ["docs/designs/DEP-E01/design.md", "docs/designs/DEP-E01/mocks/"]);
  assert.ok(!work.delivery?.inputs.some((path) => path.includes("screens")));
  const inputs = recordInputs({ work, referencePaths: [], reference: null, trigger: { event: "push to `main`", actor: "fabio-vitali" } });
  assert.ok(inputs.some((i) => i.input === "`docs/designs/DEP-E01/mocks/`" && i.origin === "`aidlc-sandbox/depreciation`, `main` at `87135e6`"));
});

test("Code on an app refuses to start while its epic's design proposal is not on main; a service never waits for it", () => {
  assert.equal(codeInputsProblem("app", "DEP-E01-S02", () => true), null);
  assert.equal(
    codeInputsProblem("app", "DEP-E01-S02", (path) => !path.endsWith("mocks/")),
    "the design proposal of DEP-E01 is not on main (docs/designs/DEP-E01/mocks/): the code of an app waits for its approved Design",
  );
  assert.equal(codeInputsProblem("service", "DEP-E01-S01", () => false), null);
});

test("a Revision of a red draft receives the failed checks, and its prompt says so", () => {
  const work = workOf({ ...codeInput, revision: { number: 1, limit: 5, pullRequest: 2 }, checks: true });
  assert.equal(work.revision?.checks, "/home/runner/work/_temp/aidlc/input/checks.md");
  assert.equal(work.base_ref, "aidlc/code/DEP-E01-S01");
  assert.match(agentPrompt(work, "Write the code."), /a red draft: `\/home\/runner\/work\/_temp\/aidlc\/input\/checks\.md` names each required check that failed/);
  const inputs = recordInputs({ work, referencePaths: [], reference: null, trigger: { event: '"Request changes" review', actor: "fabio-vitali" } });
  assert.ok(inputs.some((i) => i.input === "the failed checks of the red draft"));
  assert.doesNotMatch(agentPrompt(workOf({ ...codeInput, revision: { number: 1, limit: 5, pullRequest: 2 } }), "x"), /red draft/);
});

const contractItem = workItemOf("code", "depreciation-app/depreciation-service-1") as ContractCodeItem;
const contractInput = { ...appInput, item: contractItem, code: { ...appInput.code, tasks: [] } };

test("Code for a changed Contract is a code subject <target>/<contract>-<n> on aidlc/code/<target>/<contract>-<n>, run by the Agent of its Target's kind", () => {
  assert.deepEqual(contractItem, { kind: "contract-code", target: "depreciation-app", contract: "depreciation-service", n: 1, code: null });
  assert.equal(branchOf(contractItem), "aidlc/code/depreciation-app/depreciation-service-1");
  assert.equal(subjectNameOf(contractItem), "depreciation-app/depreciation-service-1");
  assert.equal(subjectOf(contractItem), "the changed Contract `depreciation-service` on `depreciation-app`");
  assert.equal(artifactNames(contractItem, 1).changes, "changes-contract-code-depreciation-app-depreciation-service-1-1");
  assert.equal(stageOf(contractItem, appInput.code.target).agent, "code-app");
  assert.equal(stageInputOf(contractItem), "code", "a review on its pull request revises it as Code");
  assert.throws(() => identityOf(contractItem), /needs the Bounded context code of its Run/);
  assert.deepEqual(identityOf({ ...contractItem, code: "DEP" }), { code: "DEP" });
  assert.deepEqual(workItemOf("code", "svc-2/svc-2-12"), { kind: "contract-code", target: "svc-2", contract: "svc-2", n: 12, code: null });
  for (const subject of ["depreciation-app/depreciation-service", "depreciation-app/depreciation-service-0", "App/x-1", "a/b/c-1", "depreciation-app/-1"]) {
    assert.throws(() => workItemOf("code", subject), /neither a story identifier nor Code for a changed Contract/, subject);
  }
});

test("Code for a changed Contract has no Tasks and no design proposal; work.json names the Contract, the copies and the diff the adapter writes", () => {
  const work = workOf({ ...contractInput, item: { ...contractItem, code: "DEP" } });
  assert.equal(work.stage, "code");
  assert.equal(work.subject, "depreciation-app/depreciation-service-1");
  assert.equal(work.work_item, "aidlc/code/depreciation-app/depreciation-service-1");
  assert.equal(work.code, "DEP");
  assert.deepEqual(work.tasks, []);
  assert.deepEqual(work.contract, { provider: "depreciation-service", role: "consumes", copies: "contracts/depreciation-service/", diff: "/home/runner/work/_temp/aidlc/input/contract.diff" });
  assert.ok(!work.delivery?.inputs.some((path) => path.startsWith("docs/designs/")), "a changed Contract changes no screen");
  const prompt = agentPrompt(work, "Write the screens.");
  assert.match(prompt, /# This execution brings the code in line with the changed Contract `depreciation-service`/);
  assert.match(prompt, /`\/home\/runner\/work\/_temp\/aidlc\/input\/contract\.diff` shows that change/);
  const inputs = recordInputs({ work, referencePaths: [], reference: null, trigger: { event: "push to `main`", actor: "fabio-vitali" } });
  assert.ok(inputs.some((i) => i.input === "the change of the Contract `depreciation-service` brought in line" && i.origin === "`aidlc-sandbox/depreciation`, `main` at `87135e6`"));

  const own = workOf({ ...codeInput, item: { kind: "contract-code", target: "depreciation-service", contract: "depreciation-service", n: 2, code: "DEP" }, code: { ...code, tasks: [] } });
  assert.deepEqual(own.contract, { provider: "depreciation-service", role: "provides", copies: "src/main/contracts/", diff: "/home/runner/work/_temp/aidlc/input/contract.diff" });
  assert.throws(() => workOf({ ...contractInput, item: { ...contractItem, code: "DEP", contract: "ledger-service" } }), /neither provides nor consumes the Contract ledger-service/);
  assert.throws(() => workOf({ ...contractInput, item: { ...contractItem, code: "DEP", target: "other-app" } }), /names the Target other-app, and the repository is the Target depreciation-app/);
  assert.equal(workOf({ ...codeInput }).contract, null, "the code of a story has no changed Contract");
});
