import { test } from "node:test";
import assert from "node:assert/strict";
import { parse } from "yaml";
import type { FullAgentDefinition } from "./agent-work.ts";
import {
  bundleChange,
  bundlePrerequisites,
  ghAwAllowedFiles,
  ghAwBash,
  ghAwChunkStarts,
  ghAwFrontMatter,
  ghAwModel,
  ghAwPrompt,
  ghAwProtectedExclusions,
  ghAwRequestsProblem,
  ghAwTransport,
  ghAwWorkflow,
  withChunkStartsUnindented,
  withCommentsKept,
  type GhAwEnvironment,
  type GhAwSource,
} from "./gh-aw-workflow.ts";

const planning: FullAgentDefinition = {
  name: "planning",
  description: "Plans",
  model: "opus",
  effort: "high",
  tools: ["read", "search", "edit", "execute"],
  commands: ["node"],
  timeout: 30,
  max_turns: 100,
  skills: ["plan"],
  reads: [],
  writes: ["docs/plan.md", "docs/epics/<code>-E*.md"],
};

const service: FullAgentDefinition = {
  ...planning,
  name: "code-service",
  commands: ["./mvnw", "node"],
  timeout: 60,
  writes: ["src/main/java/**", "pom.xml"],
};

const sandbox: GhAwEnvironment = { name: "sandbox", engine: "claude", ghAw: "v1.2.2", claudeCodeCli: "2.1.337", threatDetection: true };
const corporate: GhAwEnvironment = { name: "corporate", engine: "copilot", ghAw: "v1.2.2", claudeCodeCli: null, threatDetection: false };

function source(definition: FullAgentDefinition, environment = sandbox): GhAwSource {
  return {
    definition,
    body: "Propose the Plan.\n",
    environment,
    instructions: "---\nname: product\n---\n# Product instructions\n\nNever write a comment of the form `<!-- aidlc:... -->`.\n",
    skills: [{ name: "plan", text: "---\nname: plan\n---\n# Plan\n\n1. Read.\n", files: [{ path: "templates/plan.md", text: "# <title>\n\n```yaml\nid: x\n```\n" }] }],
  };
}

test("effort is CLAUDE_CODE_EFFORT_LEVEL on engine claude and an ?effort= suffix on copilot", () => {
  assert.deepEqual(ghAwModel(planning, "claude"), { model: "opus", env: { CLAUDE_CODE_EFFORT_LEVEL: "high" } });
  assert.deepEqual(ghAwModel({ model: "sonnet" }, "copilot"), { model: "sonnet?effort=medium", env: {} });
});

test("commands become bash prefixes, and need execute", () => {
  assert.deepEqual(ghAwBash(service), ["./mvnw:*", "node:*"]);
  assert.throws(() => ghAwBash({ ...planning, tools: ["read", "search"] }), /without `execute`/);
});

test("gh-aw's allow-list widens the placeholders; Code also writes its Contract copies", () => {
  assert.deepEqual(ghAwAllowedFiles(planning), ["docs/plan.md", "docs/epics/*-E*.md"]);
  assert.deepEqual(ghAwAllowedFiles({ name: "retrospective", writes: ["docs/retrospective.md"] }), ["docs/retrospective.md", "docs/retrospective/evidence.json"]);
  assert.deepEqual(ghAwAllowedFiles(service), ["src/main/java/**", "pom.xml", "src/main/contracts/**", "contracts/**"]);
  assert.deepEqual(ghAwProtectedExclusions(service), ["pom.xml"]);
});

test("the front matter maps engine, limits, drafts, checkout, branches and the App's credentials", () => {
  const document = ghAwFrontMatter(source(service)) as Record<string, any>;
  assert.deepEqual(document["engine"], { id: "claude", version: "2.1.337", model: "opus", bare: true, env: { CLAUDE_CODE_EFFORT_LEVEL: "high" } });
  assert.equal(document["max-turns"], 100);
  assert.equal(document["timeout-minutes"], 60);
  assert.equal(document["jobs"].agent["timeout-minutes"], 75);
  assert.equal(document["checkout"]["pull-request"], false);
  assert.equal(document["tools"].github, false);
  const outputs = document["safe-outputs"];
  assert.equal(outputs["create-pull-request"].draft, true);
  assert.equal(outputs["create-pull-request"]["preserve-branch-name"], true);
  assert.equal(outputs["create-pull-request"]["allowed-branches"], "${{ inputs.branch }}", "the Work item's own branch only");
  assert.equal(outputs["create-pull-request"]["allow-empty"], undefined, "gh-aw builds no patch at all once allow-empty is set");
  assert.deepEqual(outputs["threat-detection"], { "report-as-issue": false }, "threat detection stays at gh-aw's default, without its tracking issue");
  for (const handler of ["create-pull-request", "push-to-pull-request-branch", "update-pull-request", "add-comment"]) {
    assert.deepEqual(outputs[handler]["github-app"], { "client-id": "${{ secrets.AGENT_CLIENT_ID }}", "private-key": "${{ secrets.AGENT_PRIVATE_KEY }}", repositories: ["${{ inputs.repository_name }}"] }, handler);
    assert.equal(outputs[handler]["target-repo"], "${{ inputs.repository }}", handler);
  }
  assert.ok((document["network"].allowed as string[]).includes("java"));
});

test("a service's Java build works inside awf: ~/.m2 mounted, no settings.xml before awf's, Java's cacerts a file; none of it for an app", () => {
  const app: FullAgentDefinition = { ...planning, name: "code-app", commands: ["npm", "node"], writes: ["src/app/**"] };
  const serviceDocument = ghAwFrontMatter(source(service)) as Record<string, any>;
  const appDocument = ghAwFrontMatter(source(app)) as Record<string, any>;

  assert.deepEqual(serviceDocument["sandbox"], { agent: { id: "awf", mounts: ["/home/runner/.m2:/home/runner/.m2:rw"] } }, "awf mounts an empty home without .m2");
  assert.equal(appDocument["sandbox"], undefined);

  const serviceSteps = serviceDocument["steps"] as Array<Record<string, any>>;
  const appSteps = appDocument["steps"] as Array<Record<string, any>>;
  const setupJava = serviceSteps.filter((step) => String(step.uses).startsWith("actions/setup-java@"));
  assert.equal(setupJava.length, 1);
  assert.equal(setupJava[0]!.with["settings-path"], "${{ runner.temp }}/setup-java", "a settings.xml in ~/.m2 keeps awf's own, with its proxy, from being written; overwrite-settings: false still writes one where there is none");
  assert.equal(appSteps.some((step) => String(step.uses).startsWith("actions/setup-java@")), false);

  const cacerts = serviceSteps.findIndex((step) => /cacerts/.test(String(step.run)));
  assert.ok(cacerts > serviceSteps.indexOf(setupJava[0]!), "after setup-java has set JAVA_HOME");
  assert.match(serviceSteps[cacerts]!.run, /\$JAVA_HOME\/lib\/security\/cacerts/);
  assert.match(serviceSteps[cacerts]!.run, /readlink -f/, "the link's target, which awf's CA overlay hides");
  assert.equal(appSteps.some((step) => /cacerts/.test(String(step.run))), false);
  assert.equal(appSteps.some((step) => /devkit\.ts|kustomize/.test(String(step.run))), false, "an app builds no Devkit library and deploys with no kustomize");
  assert.equal(serviceSteps.some((step) => /npm ci --no-audit --no-fund$/.test(String(step.run))), false, "a service installs no application dependencies");
});

test("the record job runs after gh-aw's safe outputs with the agent App's token alone, and runs no code of the Run", () => {
  const document = ghAwFrontMatter(source(planning)) as Record<string, any>;
  const job = document["jobs"].record;
  assert.deepEqual(job.needs, ["activation", "safe_outputs"], "gh-aw's conclusion waits for every job, so the record cannot wait for it");
  assert.match(job.if, /always\(\)/);
  assert.match(job.if, /needs\.safe_outputs\.result == 'success'/);
  assert.match(job.if, /needs\.safe_outputs\.outputs\.created_pr_number != '' \|\| \(inputs\.pull_request != 0 && needs\.safe_outputs\.outputs\.comment_id != ''\)/, "a pull request was opened, or a Revision replied");
  assert.equal(job["continue-on-error"], true, "a record left as written before the run never stops the Work item");
  assert.deepEqual(job.permissions, { contents: "read" }, "the run's token only reads the product");
  const steps = job.steps as Array<Record<string, any>>;
  const checkouts = steps.filter((step) => String(step.uses).startsWith("actions/checkout@"));
  assert.deepEqual(
    checkouts.map((step) => step.with),
    [{ repository: "${{ job.workflow_repository }}", ref: "${{ job.workflow_sha }}", "sparse-checkout": "product", path: ".aidlc-record/home", "persist-credentials": false }],
    "the product only, never the working repository",
  );
  const download = steps.find((step) => String(step.uses).startsWith("actions/download-artifact@"))!;
  assert.equal(download.with.pattern, "${{ needs.activation.outputs.artifact_prefix }}{record-context,agent,detection}");
  const tokens = steps.filter((step) => String(step.uses).startsWith("actions/create-github-app-token@"));
  assert.equal(tokens.length, 1);
  assert.deepEqual(tokens[0]!.with, {
    "client-id": "${{ secrets.AGENT_CLIENT_ID }}",
    "private-key": "${{ secrets.AGENT_PRIVATE_KEY }}",
    owner: "${{ github.repository_owner }}",
    repositories: "${{ inputs.repository_name }}",
    "permission-pull-requests": "write",
  });
  const run = steps.at(-1)!;
  assert.equal(run.run, 'node .aidlc-record/home/product/scripts/gh-aw-record.ts "$RUNNER_TEMP/gh-aw-artifacts"', "nothing is installed: the script imports no package");
  assert.equal(run.env.GH_TOKEN, "${{ steps.app-token.outputs.token }}");
  assert.equal(run.env.PULL_REQUEST, "${{ needs.safe_outputs.outputs.created_pr_number || inputs.pull_request }}");
  assert.equal(run.env.COMMENT_ID, "${{ needs.safe_outputs.outputs.comment_id }}");
  assert.equal(run.env.RETENTION_DAYS, "${{ vars.GH_AW_DEFAULT_ARTIFACT_RETENTION_DAYS || github.retention_days }}");

  // The context is uploaded once the view is built, before the Agent starts.
  const agentSteps = document["steps"] as Array<Record<string, any>>;
  const upload = agentSteps.findIndex((step) => String(step.uses).startsWith("actions/upload-artifact@"));
  assert.ok(upload > agentSteps.findIndex((step) => /agent-job\.ts" prepare /.test(String(step.run))));
  assert.deepEqual(agentSteps[upload]!.with, { name: "${{ needs.activation.outputs.artifact_prefix }}record-context", path: "/tmp/aidlc/run/record-context.json", "if-no-files-found": "error", "retention-days": 1 });
});

test("document Stages open ready pull requests; copilot has no CLI version; detection can be off", () => {
  const document = ghAwFrontMatter(source(planning, corporate)) as Record<string, any>;
  assert.equal(document["safe-outputs"]["create-pull-request"].draft, false);
  assert.deepEqual(document["engine"], { id: "copilot", model: "opus?effort=high", bare: true });
  assert.equal(document["safe-outputs"]["threat-detection"], false);
  assert.throws(() => ghAwFrontMatter(source(planning, { ...sandbox, claudeCodeCli: null })), /pins no Claude Code CLI/);
  assert.throws(() => ghAwFrontMatter(source({ ...planning, tools: ["read", "edit"] })), /always gives `search`/);
});

test("the prompt inlines the Product instructions, the job and each Skill, and names the Skill's other files in the view", () => {
  const prompt = ghAwPrompt(source(planning));
  assert.match(prompt, /^# The `planning` Agent/);
  assert.match(prompt, /\/tmp\/aidlc\/view\/input\/work\.json/);
  assert.match(prompt, /\/tmp\/aidlc\/view\/input\/execution\.md/);
  assert.doesNotMatch(prompt, /name: product/, "no front matter");
  assert.match(prompt, /# Your job\n\nPropose the Plan\./);
  assert.match(prompt, /# Plan\n\n1\. Read\./);
  assert.match(prompt, /The Skill `plan` links these files, which you read in your view before you use them: `\/tmp\/aidlc\/view\/skills\/plan\/templates\/plan\.md`\./);
  assert.doesNotMatch(prompt, /# <title>/, "a template is read from the view, not inlined");
  assert.match(prompt, /`&lt;!-- aidlc:\.\.\. --&gt;`/, "a comment outside a fence survives gh-aw");
  assert.match(prompt, /`node \/tmp\/aidlc\/view\/product\/scripts\/gh-aw-publish\.ts commit` commits your change/, "gh-aw publishes commits, and the Agent never runs git");
  assert.match(prompt, /A proposal[^]*?1\. Run `node \S+ commit`[^]*?2\. Call `create_pull_request`/);
  assert.match(prompt, /A Revision[^]*?1\. Run `node \S+ commit`[^]*?2\. Call `push_to_pull_request_branch`[^]*?unless step 1 said nothing changed/);
  assert.throws(() => ghAwPrompt({ ...source(planning), body: "Use ${{ secrets.X }}" }), /gh-aw would interpret/);
});

test("comments are kept inside fences and escaped outside them", () => {
  assert.equal(withCommentsKept("a <!-- x -->\n```html\n<!-- y -->\n```\nb"), "a &lt;!-- x --&gt;\n```html\n<!-- y -->\n```\nb");
});

test("the workflow is front matter, then the prompt, and the front matter parses", () => {
  const text = ghAwWorkflow(source(planning));
  const [, frontMatter, ...rest] = text.split(/^---$/m);
  assert.match(frontMatter!, /^# Generated from product\/agents\/planning\.md for the sandbox environment/m);
  assert.equal((parse(frontMatter!) as { environment: string }).environment, "agent");
  assert.match(rest.join("---"), /# The `planning` Agent/);
});

test("chunks are cut as gh-aw cuts them, and none starts indented", () => {
  const line = "x".repeat(89); // 100 bytes a line, as gh-aw counts
  assert.deepEqual(ghAwChunkStarts(Array(420).fill(line)), [0, 209, 418]);
  const lines = ["# Title", "", ...Array(205).fill(line), "", "- item", ...Array(10).fill(`  ${line.slice(2)}`), "", "after"];
  const before = ghAwChunkStarts(lines);
  assert.match(lines[before[1]!]!, /^\s/, "the plain cut starts indented");
  const moved = withChunkStartsUnindented(lines.join("\n")).split("\n");
  const starts = ghAwChunkStarts(moved);
  assert.ok(starts.slice(1).every((start) => /^\S/.test(moved.slice(start).find((l) => l.trim() !== "")!)));
  assert.equal(moved.filter((l) => l.trim() !== "").join("\n"), lines.filter((l) => l.trim() !== "").join("\n"), "only blank lines were added");
});

test("no chunk of the workflow's prompt starts indented, cut from its first line as gh-aw cuts it", () => {
  // Steps whose every other line is an indented continuation, so that a cut one line off lands on one.
  const step = (n: number) => `${n}. **Step ${n}.** ${"x".repeat(80)}\n   ${"y".repeat(90)}\n   ${"z".repeat(70)}`;
  const body = Array.from({ length: 300 }, (_, i) => step(i + 1)).join("\n");
  for (let pad = 0; pad < 12; pad++) {
    const text = ghAwWorkflow({ ...source(planning), body: `${"w".repeat(pad)}\n\n${body}` });
    // gh-aw reads the prompt from the line after the closing `---`, without the blank lines it starts with.
    const prompt = text.slice(text.indexOf("\n---\n", 4) + "\n---\n".length).replace(/^\n+/, "").split("\n");
    for (const start of ghAwChunkStarts(prompt).slice(1)) {
      assert.match(prompt.slice(start).find((l) => l.trim() !== "")!, /^\S/, `a chunk starts indented with ${pad} more characters`);
    }
  }
});

test("gh-aw counts a line's bytes, not its characters", () => {
  // 87 characters and one arrow of 3 bytes: 100 bytes a line as gh-aw counts, 98 characters.
  const line = `${"x".repeat(86)}→`;
  assert.deepEqual(ghAwChunkStarts(Array(420).fill(line)), [0, 209, 418]);
});

test("a bundle's prerequisites are the lines after 'requires'", () => {
  const verified = [
    "b.bundle is okay",
    "The bundle contains this ref:",
    `${"a".repeat(40)} refs/heads/aidlc/x`,
    "The bundle requires this ref:",
    `${"b".repeat(40)} `,
    "The bundle uses this hash algorithm: sha1",
  ].join("\n");
  assert.deepEqual(bundlePrerequisites(verified), ["b".repeat(40)]);
  assert.deepEqual(bundlePrerequisites("b.bundle is okay\nThe bundle records a complete history."), []);
});

test("the path check takes one bundle, and refuses a patch alone and a proposal that changes nothing", () => {
  const bundle = { path: "/tmp/gh-aw/aw-aidlc-planning-dep.bundle", size: 900 };
  const patch = { path: "/tmp/gh-aw/aw-aidlc-planning-dep.patch", size: 400 };
  assert.deepEqual(ghAwTransport([bundle, patch, { path: "/tmp/gh-aw/agent_output.json", size: 10 }], false), { kind: "bundle", path: bundle.path });
  assert.match((ghAwTransport([patch], true) as { reason: string }).reason, /as a patch with no bundle/);
  assert.match((ghAwTransport([bundle, { ...bundle, path: "/tmp/gh-aw/other.bundle" }], false) as { reason: string }).reason, /2 bundles/);
  assert.match((ghAwTransport([], false) as { reason: string }).reason, /changed nothing/);
  assert.deepEqual(ghAwTransport([{ ...patch, size: 0 }], true), { kind: "nothing" }, "a Revision or an Amendment may change nothing");
});

test("a bundle is one change: one commit it starts from, one head", () => {
  const verified = `The bundle contains this ref:\n${"a".repeat(40)} refs/heads/aidlc/x\nThe bundle requires this ref:\n${"b".repeat(40)} \n`;
  assert.deepEqual(bundleChange(verified, `${"a".repeat(40)} refs/heads/aidlc/x\n`), { base: "b".repeat(40), tip: "a".repeat(40), ref: "refs/heads/aidlc/x" });
  assert.ok("problem" in bundleChange("The bundle records a complete history.", `${"a".repeat(40)} refs/heads/aidlc/x\n`));
  assert.ok("problem" in bundleChange(verified, `${"a".repeat(40)} refs/heads/x\n${"c".repeat(40)} refs/heads/y\n`));
});

test("the Agent's requests are this Work item's: its own branch, and no new pull request on a Revision", () => {
  const branch = "aidlc/planning/DEP";
  const open = (named: unknown) => ({ items: [{ type: "noop" }, { type: "create_pull_request", branch: named }] });
  assert.equal(ghAwRequestsProblem(open(branch), branch, false), null);
  assert.equal(ghAwRequestsProblem({ items: [{ type: "push_to_pull_request_branch" }, { type: "add_comment" }] }, branch, true), null);
  assert.equal(ghAwRequestsProblem({}, branch, false), null, "no request publishes nothing");
  assert.match(ghAwRequestsProblem(open("aidlc/stories/DEP-1"), branch, false)!, /from aidlc\/stories\/DEP-1, and this Work item publishes on aidlc\/planning\/DEP only/);
  assert.match(ghAwRequestsProblem(open(undefined), branch, false)!, /a branch gh-aw names/);
  assert.match(ghAwRequestsProblem({ items: [{ type: "create-pull-request", branch }] }, branch, true)!, /a Revision only pushes/);
});

test("every checkout of another repository reads with the agent App's token, read-only and narrowed, minted before gh-aw's checkout", () => {
  const document = ghAwFrontMatter(source(service)) as Record<string, any>;
  assert.equal(document["checkout"]["github-token"], "${{ steps.read-token.outputs.token }}", "the working tree");
  const jobs: Array<[Array<Record<string, any>>, Array<Record<string, any>>]> = [
    [document["pre-steps"], document["steps"]],
    [document["jobs"].safe_outputs["pre-steps"], document["safe-outputs"].steps],
  ];
  for (const [preSteps, steps] of jobs) {
    const mint = preSteps.find((step) => step.id === "read-token")!;
    assert.match(mint.with.repositories, /^\$\{\{ inputs\.repository \}\},.*inputs\.delivery/);
    assert.deepEqual(Object.keys(mint.with).filter((key) => key.startsWith("permission-")), ["permission-contents"]);
    assert.equal(mint.with["permission-contents"], "read");
    const others = steps.filter((step) => String(step.uses).startsWith("actions/checkout@") && step.with.repository !== "${{ job.workflow_repository }}");
    assert.ok(others.length >= 2);
    for (const checkout of others) assert.equal(checkout.with.token, "${{ steps.read-token.outputs.token }}", checkout.name);
  }
  assert.match(document["pre-steps"][0].with.repositories, /inputs\.reference_repository/, "the agent job reads the Reference repository too");
});
