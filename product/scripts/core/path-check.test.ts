import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { agentConfigurationInCheckout, changedFilesOfRawDiff, checkChangedPaths, matchesGlob, notRegularFiles, resolveWrites, writesProblems, type WorkItemIdentity } from "./path-check.ts";

// The real protected paths, so that a change to product.yaml that opens one shows here.
const product = parse(readFileSync(new URL("../../config/product.yaml", import.meta.url), "utf8")) as { protected_paths: string[] };
const protectedPaths = product.protected_paths;

const storiesOfAnEpic = {
  writes: ["docs/stories/<epic>-S*.md", "docs/epics/<epic>-*.md"],
  identity: { code: "DEP", epic: "DEP-E01" } satisfies WorkItemIdentity,
};

function check(changed: string[], writes = storiesOfAnEpic.writes, identity: WorkItemIdentity = storiesOfAnEpic.identity) {
  return checkChangedPaths({ changed, writes, identity, protectedPaths });
}

test("a path inside the resolved writes passes", () => {
  assert.deepEqual(check(["docs/stories/DEP-E01-S01-register-an-asset.md", "docs/epics/DEP-E01-asset-register.md"]), []);
  assert.deepEqual(check([]), []);
});

test("a path outside writes is listed", () => {
  assert.deepEqual(check(["docs/stories/DEP-E01-S01-a.md", "docs/plan.md", "README.md"]), [
    { path: "README.md", reason: "outside-writes" },
    { path: "docs/plan.md", reason: "outside-writes" },
  ]);
});

test("placeholders resolve from the Work item's identity, so another epic's files are outside writes", () => {
  assert.deepEqual(resolveWrites(storiesOfAnEpic.writes, storiesOfAnEpic.identity), ["docs/stories/DEP-E01-S*.md", "docs/epics/DEP-E01-*.md"]);
  assert.deepEqual(check(["docs/stories/DEP-E02-S01-a.md"]), [{ path: "docs/stories/DEP-E02-S01-a.md", reason: "outside-writes" }]);
  assert.deepEqual(resolveWrites(["docs/designs/<epic>/**", "src/<target>/<story>.md", "docs/<code>.md"], { code: "DEP", epic: "DEP-E01", story: "DEP-E01-S03", target: "asset-register" }), [
    "docs/designs/DEP-E01/**",
    "src/asset-register/DEP-E01-S03.md",
    "docs/DEP.md",
  ]);
});

test("a placeholder the Work item does not have, an unknown one or a value that widens the glob is refused", () => {
  assert.throws(() => resolveWrites(["docs/stories/<story>.md"], { code: "DEP", epic: "DEP-E01" }), /no <story>/);
  assert.throws(() => resolveWrites(["docs/<stage>/x.md"], { code: "DEP" }), /unknown placeholder <stage>/);
  for (const epic of ["*", "DEP-E01/..", "../x", "a b", ""]) {
    assert.throws(() => resolveWrites(["docs/epics/<epic>.md"], { code: "DEP", epic }), /cannot fill/, epic);
  }
});

test("a path inside each protected path is listed even when writes allows it", () => {
  const everything = ["**"];
  const insideEach = [
    ".github/workflows/aidlc.yml",
    "src/main/contracts/asyncapi.yaml",
    "contracts/ledger-postings/openapi.yaml",
    "docs/specification.md",
    "docs/specification.index.md",
    "docs/run.yaml",
    ".claude/settings.json",
    "web/.claude/skills/canary/SKILL.md",
    ".agents/x.md",
    "web/.mcp.json",
    "CLAUDE.md",
    "src/CLAUDE.local.md",
    "web/AGENTS.md",
    ".github/copilot-instructions.md",
  ];
  assert.equal(insideEach.length >= protectedPaths.length, true);
  for (const glob of protectedPaths) assert.ok(insideEach.some((path) => matchesGlob(path, glob)), `no case for ${glob}`);
  assert.deepEqual(
    check(insideEach, everything),
    [...insideEach].sort().map((path) => ({ path, reason: "protected" })),
  );
});

test("a path git would not report as is, such as `./` or `..`, is listed rather than guessed", () => {
  const odd = ["./.github/workflows/x.yml", "docs/../.github/x.yml", "/etc/hosts", "docs//x.md", '".github/x.yml"', "docs/a\\b.md", ""];
  assert.deepEqual(check(odd, ["**"]), [...odd].sort().map((path) => ({ path, reason: "not-canonical" })));
});

test("agent configuration at any depth is listed even where no protected path names it", () => {
  assert.deepEqual(check(["web/.github/copilot-instructions.md", "web/.github/agents/x.md", "docs/stories/DEP-E01-S01-a.md"], ["**"]), [
    { path: "web/.github/agents/x.md", reason: "agent-configuration" },
    { path: "web/.github/copilot-instructions.md", reason: "agent-configuration" },
  ]);
});

test("a checkout holding agent configuration at any depth is refused, with the files listed", () => {
  const checkout = [
    "README.md",
    ".github/workflows/aidlc.yml",
    "docs/plan.md",
    "CLAUDE.md",
    "service/AGENTS.md",
    ".claude/skills/canary/SKILL.md",
    "web/.mcp.json",
    ".github/copilot-instructions.md",
  ];
  assert.deepEqual(agentConfigurationInCheckout(checkout), [
    ".claude/skills/canary/SKILL.md",
    ".github/copilot-instructions.md",
    "CLAUDE.md",
    "service/AGENTS.md",
    "web/.mcp.json",
  ]);
  assert.deepEqual(agentConfigurationInCheckout(["README.md", "docs/plan.md", ".github/workflows/aidlc.yml"]), []);
});

test("globs: `*` and `?` stay in one segment, `**` spans any depth", () => {
  const cases: Array<[string, string, boolean]> = [
    ["docs/plan.md", "docs/plan.md", true],
    ["docs/plan.md", "docs/*.md", true],
    ["docs/epics/x.md", "docs/*.md", false],
    ["docs/epics/x.md", "docs/**", true],
    ["docs", "docs/**", false],
    ["CLAUDE.md", "**/CLAUDE.md", true],
    ["a/b/CLAUDE.md", "**/CLAUDE.md", true],
    ["a/b/NOTCLAUDE.md", "**/CLAUDE.md", false],
    ["docs/a/b/c.md", "docs/**/c.md", true],
    ["docs/c.md", "docs/**/c.md", true],
    ["docs/e1.md", "docs/e?.md", true],
    ["docs/e10.md", "docs/e?.md", false],
    ["docsXplan.md", "docs.plan.md", false],
  ];
  for (const [path, glob, expected] of cases) assert.equal(matchesGlob(path, glob), expected, `${path} ~ ${glob}`);
});

const UNREADABLE = "uses glob syntax the path check does not read: only `*`, `?` and `**` as a whole segment";

test("writes globs the path check can read pass", () => {
  for (const glob of ["docs/designs/<epic>/**", "docs/stories/<epic>-S*-*.md", "docs/plan.md", "src/**", "**/*.java"]) {
    assert.deepEqual(writesProblems(glob, protectedPaths), [], glob);
  }
});

test("a writes glob with an unknown placeholder is reported", () => {
  assert.deepEqual(writesProblems("docs/<stage>/x.md", protectedPaths), ["names the unknown placeholder <stage>"]);
});

test("a writes glob with syntax the path check does not read is reported", () => {
  assert.deepEqual(writesProblems("docs/{a,b}.md", protectedPaths), [UNREADABLE]);
  assert.deepEqual(writesProblems("docs/a**.md", protectedPaths), [UNREADABLE]);
});

test("a writes glob that lies inside a protected path is reported, since it never takes effect", () => {
  assert.deepEqual(writesProblems(".github/workflows/*.yml", protectedPaths), ['lies inside the protected path ".github/**", so it never takes effect']);
  assert.deepEqual(writesProblems("docs/run.yaml", protectedPaths), ['lies inside the protected path "docs/run.yaml", so it never takes effect']);
  assert.deepEqual(writesProblems("contracts/<target>/**", protectedPaths), ['lies inside the protected path "contracts/**", so it never takes effect']);
});

test("the staged diff of the publishing checkout gives every path, both of a rename, with the mode it ends with", () => {
  const raw = [
    ":000000 100644 0000000 1111111 A", "docs/plan.md",
    ":100644 100644 2222222 3333333 M", "docs/epics/DEP-E01-a.md",
    ":100644 000000 4444444 0000000 D", "README.md",
    ":100644 100644 5555555 6666666 R087", "docs/epics/DEP-E02-old.md", "docs/epics/DEP-E02-new.md",
    ":000000 120000 0000000 7777777 A", "docs/epics/DEP-E03-link.md",
    ":000000 160000 0000000 8888888 A", "vendor/x",
    "",
  ].join("\0");
  assert.deepEqual(changedFilesOfRawDiff(raw), [
    { path: "docs/plan.md", mode: "100644" },
    { path: "docs/epics/DEP-E01-a.md", mode: "100644" },
    { path: "README.md", mode: "000000" },
    { path: "docs/epics/DEP-E02-old.md", mode: "000000" },
    { path: "docs/epics/DEP-E02-new.md", mode: "100644" },
    { path: "docs/epics/DEP-E03-link.md", mode: "120000" },
    { path: "vendor/x", mode: "160000" },
  ]);
  assert.deepEqual(changedFilesOfRawDiff(""), []);
});

test("a symbolic link or a submodule is a violation wherever it is", () => {
  assert.deepEqual(
    notRegularFiles([
      { path: "docs/plan.md", mode: "100644" },
      { path: "tools/run.sh", mode: "100755" },
      { path: "README.md", mode: "000000" },
      { path: "vendor/x", mode: "160000" },
      { path: "docs/epics/DEP-E03-link.md", mode: "120000" },
    ]),
    [
      { path: "docs/epics/DEP-E03-link.md", reason: "not-a-regular-file" },
      { path: "vendor/x", reason: "not-a-regular-file" },
    ],
  );
});

test("output that is not git diff --raw -z is refused rather than read", () => {
  assert.throws(() => changedFilesOfRawDiff("M\tdocs/plan.md\n"), /not a line of git diff --raw -z/);
  assert.throws(() => changedFilesOfRawDiff(":100644 100644 1 2 R100\0only-one"), /ends inside the entry/);
});

test("the Retrospective Agent may write its Retrospective and never the evidence pack the adapter committed next to it", () => {
  // The real definition's writes, so that a change that opens the pack shows here.
  const definition = readFileSync(new URL("../../agents/retrospective.md", import.meta.url), "utf8");
  const writes = (parse(definition.split("---")[1]!) as { writes: string[] }).writes;
  const identity = { code: "DEP" } satisfies WorkItemIdentity;
  assert.deepEqual(check(["docs/retrospective.md"], writes, identity), []);
  assert.deepEqual(check(["docs/retrospective.md", "docs/retrospective/evidence.json"], writes, identity), [{ path: "docs/retrospective/evidence.json", reason: "outside-writes" }]);
  assert.deepEqual(check(["docs/retrospective/notes.md", "docs/plan.md"], writes, identity), [
    { path: "docs/plan.md", reason: "outside-writes" },
    { path: "docs/retrospective/notes.md", reason: "outside-writes" },
  ]);
});
