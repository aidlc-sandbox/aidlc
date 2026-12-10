import { test } from "node:test";
import assert from "node:assert/strict";
import { claudeCodeInvocation, type AgentDefinition } from "./claude-code-flags.ts";

const PATHS = { instructionFile: "/runner/product/AGENTS.md", productView: "/runner/product", workingTree: "/runner/work/target/target/work" };

const planning: AgentDefinition = {
  name: "planning",
  model: "opus",
  effort: "high",
  tools: ["read", "search", "edit"],
  timeout: 30,
  max_turns: 100,
};

const codeService: AgentDefinition = {
  name: "code-service",
  model: "sonnet",
  tools: ["read", "search", "edit", "execute"],
  commands: ["mvn", "npm run", "git diff"],
  timeout: 60,
  max_turns: 200,
};

/** The values of a flag that takes several, up to the next flag. */
function values(args: readonly string[], flag: string): string[] {
  const start = args.indexOf(flag);
  if (start === -1) return [];
  const end = args.findIndex((arg, i) => i > start && arg.startsWith("--"));
  return args.slice(start + 1, end === -1 ? undefined : end);
}

function value(args: readonly string[], flag: string): string | undefined {
  const at = args.indexOf(flag);
  return at === -1 ? undefined : args[at + 1];
}

test("each abstract tool becomes its Claude Code tools", () => {
  const cases: Array<[AgentDefinition["tools"], string[]]> = [
    [["read"], ["Read"]],
    [["search"], ["Glob", "Grep"]],
    [["edit"], ["Edit", "Write"]],
    [["execute"], ["Bash"]],
    [["execute", "edit", "search", "read"], ["Read", "Glob", "Grep", "Edit", "Write", "Bash"]],
  ];
  for (const [tools, expected] of cases) {
    const { args } = claudeCodeInvocation({ ...planning, tools }, PATHS);
    assert.deepEqual(values(args, "--tools"), expected, tools.join(","));
  }
});

test("each tool but Bash is an allow rule, and each command prefix one Bash allow rule", () => {
  assert.deepEqual(values(claudeCodeInvocation(codeService, PATHS).args, "--allowedTools"), [
    "Read", "Glob", "Grep", "Edit", "Write", "Bash(mvn *)", "Bash(npm run *)", "Bash(git diff *)",
  ]);
  assert.deepEqual(values(claudeCodeInvocation(planning, PATHS).args, "--allowedTools"), ["Read", "Glob", "Grep", "Edit", "Write"]);
});

test("Bash is never allowed whole: without commands it has no allow rule", () => {
  assert.deepEqual(values(claudeCodeInvocation({ ...codeService, commands: [] }, PATHS).args, "--allowedTools"), ["Read", "Glob", "Grep", "Edit", "Write"]);
  assert.equal(claudeCodeInvocation({ ...codeService, tools: ["execute"], commands: [] }, PATHS).args.includes("--allowedTools"), false);
});

test("the fixed denials, the empty MCP configuration and no Skill or slash command survive any definition", () => {
  for (const definition of [planning, codeService, { ...codeService, commands: ["mcp__github", "WebFetch"] }]) {
    const { args } = claudeCodeInvocation(definition, PATHS);
    assert.deepEqual(values(args, "--disallowedTools"), ["mcp__*", "WebFetch", "WebSearch", "Task"]);
    assert.ok(args.includes("--strict-mcp-config"));
    assert.ok(!args.includes("--mcp-config"));
    assert.ok(args.includes("--disable-slash-commands"));
    for (const tool of values(args, "--tools")) assert.ok(["Read", "Glob", "Grep", "Edit", "Write", "Bash"].includes(tool), tool);
    for (const rule of values(args, "--allowedTools")) assert.match(rule, /^(Read|Glob|Grep|Edit|Write|Bash\([^()]+ \*\))$/);
  }
});

test("a tool or command that could widen what the Agent may call is refused", () => {
  assert.throws(() => claudeCodeInvocation({ ...planning, tools: ["read", "web" as "read"] }, PATHS), /tool "web"/);
  assert.throws(() => claudeCodeInvocation({ ...planning, commands: ["mvn"] }, PATHS), /without `execute`/);
  for (const prefix of ["", " mvn", "mvn ", "npm *", "a) Bash(rm", "a\nb"]) {
    assert.throws(() => claudeCodeInvocation({ ...codeService, commands: [prefix] }, PATHS), /command prefix/, JSON.stringify(prefix));
  }
});

test("model, effort and max_turns become their flags, effort medium when absent", () => {
  const opus = claudeCodeInvocation(planning, PATHS).args;
  assert.equal(value(opus, "--model"), "opus");
  assert.equal(value(opus, "--effort"), "high");
  assert.equal(value(opus, "--max-turns"), "100");
  const sonnet = claudeCodeInvocation(codeService, PATHS).args;
  assert.equal(value(sonnet, "--model"), "sonnet");
  assert.equal(value(sonnet, "--effort"), "medium");
  assert.equal(value(sonnet, "--max-turns"), "200");
});

test("every Agent runs in dontAsk mode, with the instruction file, the product view and the stream-json output", () => {
  const { args } = claudeCodeInvocation(planning, PATHS);
  assert.equal(value(args, "--permission-mode"), "dontAsk");
  assert.equal(value(args, "--append-system-prompt-file"), PATHS.instructionFile);
  assert.deepEqual(values(args, "--add-dir"), [PATHS.productView]);
  assert.equal(value(args, "--output-format"), "stream-json");
  assert.ok(args.includes("--verbose"));
  assert.ok(args.includes("--no-session-persistence"));
});

test("timeout becomes the job's timeout-minutes", () => {
  assert.equal(claudeCodeInvocation(planning, PATHS).timeoutMinutes, 30);
  assert.equal(claudeCodeInvocation(codeService, PATHS).timeoutMinutes, 60);
});

test("the environment hides project instructions, bundled Skills and the subscription token, and names the git directory", () => {
  assert.deepEqual(claudeCodeInvocation(planning, PATHS).env, {
    CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1",
    CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1",
    CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
    GIT_COMMON_DIR: "/runner/work/target/target/work/.git",
  });
});

test("the environment names the working tree's git directory, for the readers that take the CLI's commondir for empty", () => {
  assert.equal(claudeCodeInvocation(codeService, PATHS).env["GIT_COMMON_DIR"], "/runner/work/target/target/work/.git");
  assert.equal(claudeCodeInvocation(planning, { ...PATHS, workingTree: "/runner/work/" }).env["GIT_COMMON_DIR"], "/runner/work/.git");
});

test("a working tree that is not an absolute path is refused", () => {
  assert.throws(() => claudeCodeInvocation(planning, { ...PATHS, workingTree: "work" }), /planning: the working tree "work" is not an absolute path/);
});
