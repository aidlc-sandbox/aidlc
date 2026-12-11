import { test } from "node:test";
import assert from "node:assert/strict";
import { recordInputs, viewPaths, workItemOf, workOf, branchOf, subjectOf, identityOf, artifactNames, stageOf, type FullAgentDefinition } from "./agent-work.ts";
import type { EvidencePack } from "./evidence-pack.ts";
import {
  EVIDENCE_PACK,
  earliestProductSha,
  evidencePackCommitMessage,
  homeFilesOfView,
  manifestTargets,
  PRODUCT_DIFF_PATHS,
  referenceTagOf,
  retrospectiveBodyProblem,
  retrospectiveCopies,
  targetFilesOfView,
  type RetrospectiveFacts,
} from "./retrospective-work.ts";

const definition: FullAgentDefinition = {
  name: "retrospective",
  description: "Proposes the Retrospective of a finished Run.",
  model: "opus",
  effort: "high",
  skills: ["retrospective"],
  tools: ["read", "search", "edit", "execute"],
  commands: ["node"],
  reads: ["standards", "catalog.capabilities", "catalog.integration", "devkit"],
  writes: ["docs/retrospective.md"],
  timeout: 60,
  max_turns: 200,
};

const facts: RetrospectiveFacts = {
  since: { product: "b071733", reference: "v0.1.0" },
  reference: "v0.6.0",
  targets: [
    { id: "depreciation-service", kind: "service", repository: "aidlc-sandbox/depreciation-service", sha: "1111111aaaaaaa" },
    { id: "depreciation-app", kind: "app", repository: "aidlc-sandbox/depreciation-app", sha: "2222222bbbbbbb" },
  ],
  transcripts: 2,
};

const input = {
  item: workItemOf("retrospective", "DEP"),
  definition,
  repository: "aidlc-sandbox/depreciation",
  base: "abc1234def5678",
  product: { repository: "aidlc-sandbox/aidlc", sha: "0123456789abcdef" },
  workingTree: "/home/runner/work/aidlc/aidlc/work",
  view: "/home/runner/work/_temp/aidlc",
  retrospective: facts,
};

/** A checkout of the Home repository: the Product, its workflows and the tooling that builds the repository. */
const homeCheckout = [
  ".claude/settings.json",
  ".github/dependabot.yml",
  ".github/workflows/agent.yml",
  ".github/workflows/aidlc-agent-retrospective.lock.yml",
  ".github/workflows/test.yml",
  ".scratch/evaluation-stage/spec.md",
  "CLAUDE.md",
  "GLOSSARY.md",
  "checks/run.ts",
  "docs/adr/0018-a-run-is-followed-by-a-retrospective.md",
  "docs/notes.md",
  "node_modules/yaml/package.json",
  "package-lock.json",
  "package.json",
  "product/AGENTS.md",
  "product/agents/retrospective.md",
  "product/config/product.yaml",
  "product/node_modules/x/index.js",
  "product/runtime-mapping.md",
  "product/schemas/product.schema.json",
  "product/scripts/core/next-work.ts",
  "product/skeletons/delivery/.github/workflows/aidlc.yml",
  "product/skills/contract/SKILL.md",
  "product/skills/retrospective/SKILL.md",
];

test("the Retrospective is the Run's Work item on aidlc/retrospective/<code>, in the Delivery repository, run by the retrospective Agent", () => {
  const item = input.item;
  assert.equal(branchOf(item), "aidlc/retrospective/DEP");
  assert.equal(subjectOf(item), "Run `DEP`");
  assert.deepEqual(identityOf(item), { code: "DEP" });
  assert.equal(artifactNames(item, 1).transcript, "transcript-retrospective-DEP-1");
  const stage = stageOf(item, null);
  assert.deepEqual([stage.name, stage.agent, stage.repository], ["Retrospective", "retrospective", "delivery"]);
  for (const subject of ["dep", "DEP-E01", ""]) assert.throws(() => workItemOf("retrospective", subject), /not a Bounded context code/, subject);
});

test("work.json names the evidence pack in the working tree, the Product, every Target's main and the two diffs", () => {
  const work = workOf(input);
  assert.equal(work.stage, "retrospective");
  assert.deepEqual(work.writes, ["docs/retrospective.md"]);
  assert.equal(work.folders.reference, "/home/runner/work/_temp/aidlc/reference");
  assert.deepEqual(work.retrospective, {
    pack: "docs/retrospective/evidence.json",
    home: "/home/runner/work/_temp/aidlc/home",
    targets: [
      { ...facts.targets[0]!, folder: "/home/runner/work/_temp/aidlc/targets/depreciation-service" },
      { ...facts.targets[1]!, folder: "/home/runner/work/_temp/aidlc/targets/depreciation-app" },
    ],
    product_diff: "/home/runner/work/_temp/aidlc/input/product.diff",
    reference_diff: "/home/runner/work/_temp/aidlc/input/reference.diff",
    since: { product: "b071733", reference: "v0.1.0" },
    reference: "v0.6.0",
    transcripts: "/home/runner/work/_temp/aidlc/transcripts",
    transcript_count: 2,
  });
  // Only the Retrospective reads the Run's evidence.
  assert.throws(() => workOf({ ...input, retrospective: undefined }), /only the Retrospective reads the Run's evidence/);
  assert.throws(() => workOf({ ...input, item: workItemOf("planning", "DEP"), definition: { ...definition, name: "planning" } }), /only the Retrospective/);
});

test("the Agent record lists the pack, each Target's main, the Product and the changes since the Run began", () => {
  const work = workOf(input);
  const inputs = recordInputs({ work, referencePaths: ["standards/index.yaml"], reference: { repository: "aidlc-sandbox/reference", tag: "v0.6.0" }, trigger: { event: "push to `main`", actor: "fabio-vitali" } });
  assert.deepEqual(
    inputs.map((i) => `${i.input} | ${i.origin}`),
    [
      "push to `main` | GitHub `fabio-vitali`",
      "the Delivery repository's Artifacts | this repository, `main` at `abc1234`",
      "the evidence pack `docs/retrospective/evidence.json` | this repository, `main` at `abc1234`, committed by the adapter",
      "`main` of the Target `depreciation-service` | `aidlc-sandbox/depreciation-service` at `1111111`",
      "`main` of the Target `depreciation-app` | `aidlc-sandbox/depreciation-app` at `2222222`",
      "the Product and the Home repository's workflows | product at `0123456`",
      "the change of the Product since `b071733` | product at `0123456`",
      "the change of the Reference material since `v0.1.0` | `aidlc-sandbox/reference` at `v0.6.0`",
      "the transcripts of 2 executions behind the pack's events | the Actions artifacts of the Run's repositories",
      "`standards/index.yaml` | `aidlc-sandbox/reference` at `v0.6.0`",
      "the `retrospective` Agent definition and the Product instruction file | product at `0123456`",
      "Skill `retrospective` | product at `0123456`",
    ],
  );
});

test("the view holds the whole Product and the workflows, and nothing of the tooling that builds the repository nor the generated gh-aw workflows", () => {
  assert.deepEqual(homeFilesOfView(homeCheckout), [
    ".github/workflows/agent.yml",
    ".github/workflows/test.yml",
    "product/AGENTS.md",
    "product/agents/retrospective.md",
    "product/config/product.yaml",
    "product/runtime-mapping.md",
    "product/schemas/product.schema.json",
    "product/scripts/core/next-work.ts",
    "product/skeletons/delivery/.github/workflows/aidlc.yml",
    "product/skills/contract/SKILL.md",
    "product/skills/retrospective/SKILL.md",
  ]);
});

test("a Target's main reaches the view without git's files and without agent configuration", () => {
  assert.deepEqual(targetFilesOfView([".git/HEAD", "CLAUDE.md", "AGENTS.md", ".claude/settings.json", "pom.xml", "src/main/java/App.java", "README.md"]), ["README.md", "pom.xml", "src/main/java/App.java"]);
});

test("a proposal's view holds the pack, the two diffs, the whole Product and every Target's main; the pack goes into the working tree", () => {
  const inputFiles = [
    "retrospective.json",
    "evidence.json",
    "product.diff",
    "reference.diff",
    "targets/depreciation-service/pom.xml",
    "targets/depreciation-service/CLAUDE.md",
    "targets/depreciation-app/package.json",
    "targets/elsewhere/x.txt",
  ];
  const copies = retrospectiveCopies({ homeFiles: homeCheckout, inputFiles, targets: facts.targets, proposal: true });
  const into = copies.map((c) => `${c.from}:${c.path} -> ${"view" in c.to ? `view/${c.to.view}` : `tree/${c.to.tree}`}`);
  assert.ok(into.includes("home:product/skills/contract/SKILL.md -> view/home/product/skills/contract/SKILL.md"));
  assert.ok(into.includes("home:.github/workflows/agent.yml -> view/home/.github/workflows/agent.yml"));
  assert.ok(into.includes("inputs:product.diff -> view/input/product.diff"));
  assert.ok(into.includes("inputs:reference.diff -> view/input/reference.diff"));
  assert.ok(into.includes("inputs:targets/depreciation-service/pom.xml -> view/targets/depreciation-service/pom.xml"));
  assert.ok(into.includes("inputs:targets/depreciation-app/package.json -> view/targets/depreciation-app/package.json"));
  assert.ok(into.includes(`inputs:evidence.json -> tree/${EVIDENCE_PACK}`));
  // Nothing of the tooling, no agent configuration of a Target, no repository that is not a Target.
  for (const left of ["CLAUDE.md", "GLOSSARY.md", "checks/", "docs/", "package.json", "package-lock.json", ".claude/", ".scratch/", "node_modules/", ".github/dependabot.yml"]) {
    assert.ok(!copies.some((c) => c.from === "home" && c.path.startsWith(left)), left);
  }
  assert.ok(!copies.some((c) => c.from === "home" && c.path.includes("node_modules")));
  assert.ok(!into.some((c) => c.includes("CLAUDE.md") || c.includes("elsewhere") || c.includes("retrospective.json")));
  // Every copy into the view lands inside it.
  const view = viewPaths(input.view);
  for (const copy of copies) if ("view" in copy.to) assert.ok(`${view.view}/${copy.to.view}`.startsWith(`${view.view}/`));
});

test("the view holds the transcript files read downloaded, and nothing else of their folder", () => {
  const inputFiles = [
    "evidence.json",
    "product.diff",
    "reference.diff",
    "transcripts/48757696748/transcript-planning-DEP-1/transcript.jsonl",
    "transcripts/48757696748/transcript-planning-DEP-1/stderr.txt",
    "transcripts/48757696748/transcript-planning-DEP-1/notes.md",
    "transcripts/48757696748/changes-planning-DEP-1/transcript.jsonl",
    "transcripts/../transcript-x-1/transcript.jsonl",
    "transcripts/run/transcript-x-1/transcript.jsonl",
  ];
  const copies = retrospectiveCopies({ homeFiles: [], inputFiles, targets: [], proposal: true }).filter((c) => c.path.startsWith("transcripts/"));
  assert.deepEqual(
    copies.map((c) => ("view" in c.to ? c.to.view : null)),
    ["transcripts/48757696748/transcript-planning-DEP-1/stderr.txt", "transcripts/48757696748/transcript-planning-DEP-1/transcript.jsonl"],
  );
  assert.equal(workOf(input).retrospective?.transcripts, `${input.view}/transcripts`);
  assert.equal(workOf(input).retrospective?.transcript_count, 2);
});

test("a Revision reuses the pack on its branch; inputs without the diffs, or a proposal without its pack, are refused", () => {
  const revision = retrospectiveCopies({ homeFiles: homeCheckout, inputFiles: ["retrospective.json", "product.diff", "reference.diff"], targets: [], proposal: false });
  assert.ok(!revision.some((c) => "tree" in c.to));
  assert.throws(() => retrospectiveCopies({ homeFiles: homeCheckout, inputFiles: ["product.diff", "reference.diff"], targets: [], proposal: true }), /no evidence.json/);
  assert.throws(() => retrospectiveCopies({ homeFiles: homeCheckout, inputFiles: ["evidence.json", "product.diff"], targets: [], proposal: true }), /no reference.diff/);
});

const record = (productSha: string | null, startedAt: string | null) => ({ agent: "planning", revision: false, model: null, startedAt, durationMs: null, turns: null, outcome: null, tokens: null, fiveHour: null, sevenDay: null, productSha, denials: [], transcript: "t" });

test("the changes since the Run began start at the Product commit of the Agent record that started first", () => {
  const pack = {
    workItems: [
      { records: [record("ccccccc", "2026-12-05T10:00:00Z"), record(null, "2026-12-01T09:00:00Z")] },
      { records: [record("aaaaaaa", "2026-12-02T08:00:00+01:00"), record("bbbbbbb", null)] },
    ],
  } as unknown as Pick<EvidencePack, "workItems">;
  assert.equal(earliestProductSha(pack), "aaaaaaa");
  assert.equal(earliestProductSha({ workItems: [] }), null);
});

test("the Reference pin at that commit is the one its environment file for the organization named", () => {
  const environments = [
    { name: "corporate", value: { github: { organization: "northwind", reference_tag: "v2.0.0" } } },
    { name: "sandbox", value: { github: { organization: "aidlc-sandbox", reference_tag: "v0.1.0" } } },
  ];
  assert.equal(referenceTagOf(environments, "aidlc-sandbox"), "v0.1.0");
  assert.equal(referenceTagOf(environments, "elsewhere"), null);
  assert.equal(referenceTagOf([{ name: "sandbox", value: { github: { organization: "aidlc-sandbox", reference_tag: null } } }], "aidlc-sandbox"), null);
});

test("the Targets come from the manifest, as owner/name; a Target whose id or name could leave its folder is refused", () => {
  assert.deepEqual(manifestTargets({ targets: [{ id: "depreciation-service", kind: "service", repository: "depreciation-service" }] }, "aidlc-sandbox"), [
    { id: "depreciation-service", kind: "service", repository: "aidlc-sandbox/depreciation-service" },
  ]);
  assert.deepEqual(manifestTargets(null, "aidlc-sandbox"), []);
  assert.deepEqual(manifestTargets({ targets: null }, "aidlc-sandbox"), []);
  assert.throws(() => manifestTargets({ targets: [{ id: "../x", kind: "service", repository: "x" }] }, "aidlc-sandbox"), /Target 1 has no `id`/);
  assert.throws(() => manifestTargets({ targets: [{ id: "x", kind: "service", repository: "../other/x" }] }, "aidlc-sandbox"), /`x` has no `repository`/);
  assert.throws(() => manifestTargets({ targets: [{ id: "x", kind: "service", repository: ".." }] }, "aidlc-sandbox"), /`x` has no `repository`/);
  assert.throws(() => manifestTargets({ targets: [{ id: "x", repository: "x" }] }, "aidlc-sandbox"), /`x` has no `kind`/);
  assert.throws(() => manifestTargets({ targets: "x" }, "aidlc-sandbox"), /not a list/);
});

test("the Product's diff leaves out the generated gh-aw workflows, as the view does", () => {
  assert.deepEqual([...PRODUCT_DIFF_PATHS], ["product", ".github/workflows", ":(exclude,glob).github/workflows/aidlc-agent-*"]);
});

test("the adapter's commit of the pack says what it holds and that the Agent may not change it", () => {
  const message = evidencePackCommitMessage({ code: "DEP", pack: { events: [{}, {}] as never, workItems: [{}] as never, readAt: "2026-12-11T10:00:00Z" }, product: { repository: "aidlc-sandbox/aidlc", sha: "0123456789abcdef" } });
  assert.match(message, /^Evidence pack of the Run DEP\n\n/);
  assert.match(message, /2 events over 1 Work item, read at 2026-12-11T10:00:00Z/);
  assert.match(message, /\n\nProduct: aidlc-sandbox\/aidlc@0123456789abcdef\n$/);
});

test("a Retrospective's body holds Open questions, never a Gap", () => {
  assert.equal(retrospectiveBodyProblem("# DEP Retrospective\n\n## Open questions\n\n### Q1 · Which cause?\n", "DEP"), null);
  assert.match(retrospectiveBodyProblem("## Open questions\n\n### Gap upstream · Plan DEP-PLAN: wrong\n", "DEP") ?? "", /reports 1 Gap.*never Gaps/);
  assert.match(retrospectiveBodyProblem("## Open questions\n\n### Gap upstream · Something odd\n", "DEP") ?? "", /reports 1 Gap/);
});
