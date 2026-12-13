// The Claude Code adapter's translation of an Agent definition into the arguments, environment
// and job timeout of `claude -p` (ADR-0007, ADR-0012). The definition keeps the Agent on its
// task; it is not the sandbox. What no definition can lift is fixed here: the denial of MCP,
// subagents, web fetch and web search, the empty MCP configuration, no Skill or slash command
// and `dontAsk` mode. The executor passes the prompt itself, before these arguments.
//
// Skills reach the Agent as files of its read-only view, named in its prompt, not as Claude Code
// Skills: `--disable-slash-commands` empties the CLI's Skill list, so a Skill the CLI found
// anywhere else (a working tree, a user folder, a built-in plugin) is neither listed nor
// callable, and the `init` event's empty `skills` proves it (seen on Claude Code 2.1.337).
//
// `dontAsk` denies every call that no allow rule names, Edit and Write included, so each tool
// of the definition is also an allow rule, except Bash: it is allowed only per command prefix.
// Under CLAUDE_CODE_SUBPROCESS_ENV_SCRUB the CLI turns `dontAsk` into `default`; in `-p` that
// still denies, and records, every call no rule allows (seen on Claude Code 2.1.337).
//
// The scrub also runs the Agent's shell in a sandbox of the CLI's own, which hides the runner's
// container sockets and mounts some files of the working tree's `.git` read-only, planting the
// ones that are missing. Two things a build needs are therefore the adapter's to give: the
// container engine of a service's tests, which the workflow starts, and GIT_COMMON_DIR.
//
// The CLI plants `.git/commondir` holding `.`. git reads that as the git directory itself, but
// Spotless takes a path of one character for an empty file and fails before it formats
// anything. A `commondir` the adapter writes first is no way out: the CLI moves it aside as
// planted and covers the path, and git then fails in the Agent's shell. GIT_COMMON_DIR names
// the git directory to git and to Spotless alike, before either reads the file (seen on Claude
// Code 2.1.337 with Spotless 3.12.0).
//
// The sandbox also plants, at the working tree's root, files the Agent's user cannot read
// (`.bashrc`, `.mcp.json`, `.vscode`, ...). A tool that reads every file of the tree stops on
// them: an app's `prettier --check .` fails with EACCES. They are the Devkit's to ignore, in the
// app template's `.prettierignore`. The adapter has no way: Prettier reads no environment
// variable for its ignore files, the command line is the template's own `npm run lint`, and the
// adapter may not write a tracked file of the tree. The sandbox plants an unreadable `.github`
// too, but only where the tree has none, and every Target has one.

export const ABSTRACT_TOOLS = ["read", "search", "edit", "execute"] as const;
export type AbstractTool = (typeof ABSTRACT_TOOLS)[number];

/** The front matter fields of an Agent definition that the translation reads. */
export type AgentDefinition = {
  name: string;
  model: "opus" | "sonnet";
  effort?: "low" | "medium" | "high";
  tools: readonly AbstractTool[];
  commands?: readonly string[];
  timeout: number;
  max_turns: number;
};

/** Where the executor placed the working tree and, outside it, the Agent's view. */
export type ProductPaths = {
  /** The Product instruction file. */
  instructionFile: string;
  /** The Agent's working tree, as an absolute path. */
  workingTree: string;
  /** The folder the Agent may read besides its working tree: the product's sparse view, the Skills the definition names, the Reference material and the Work item's inputs. */
  productView: string;
};

export type ClaudeCodeInvocation = {
  args: string[];
  env: Record<string, string>;
  /** The agent job's `timeout-minutes`. */
  timeoutMinutes: number;
};

/** product/runtime-mapping.md, in the order Claude Code lists them. */
const CLAUDE_CODE_TOOLS: Readonly<Record<AbstractTool, readonly string[]>> = {
  read: ["Read"],
  search: ["Glob", "Grep"],
  edit: ["Edit", "Write"],
  execute: ["Bash"],
};

/** Denied to every Agent, whatever its definition says: MCP, web fetch, web search, subagents. */
export const FIXED_DENIALS = ["mcp__*", "WebFetch", "WebSearch", "Task"] as const;

const ENVIRONMENT = {
  CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1",
  CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1",
  CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
};

// A prefix becomes `Bash(<prefix> *)`: a wildcard, a parenthesis or a line break in it would
// change the rule, and a leading or trailing space would make it match something else.
const COMMAND_PREFIX = /^[^\s()*\\][^()*\\\n\r]*(?<!\s)$/;

/** True when a `commands` entry can become a `Bash(<prefix> *)` rule; for the static check too. */
export function isCommandPrefix(prefix: string): boolean {
  return COMMAND_PREFIX.test(prefix);
}

export function claudeCodeInvocation(definition: AgentDefinition, paths: ProductPaths): ClaudeCodeInvocation {
  for (const tool of definition.tools) {
    if (!(ABSTRACT_TOOLS as readonly string[]).includes(tool)) throw new Error(`${definition.name}: the tool "${tool}" has no Claude Code form`);
  }
  if (!paths.workingTree.startsWith("/")) throw new Error(`${definition.name}: the working tree ${JSON.stringify(paths.workingTree)} is not an absolute path`);
  const commands = definition.commands ?? [];
  if (commands.length > 0 && !definition.tools.includes("execute")) {
    throw new Error(`${definition.name}: \`commands\` without \`execute\``);
  }
  for (const prefix of commands) {
    if (!isCommandPrefix(prefix)) throw new Error(`${definition.name}: the command prefix ${JSON.stringify(prefix)} cannot be an allow rule`);
  }

  const tools = ABSTRACT_TOOLS.filter((tool) => definition.tools.includes(tool)).flatMap((tool) => CLAUDE_CODE_TOOLS[tool]);
  const allowed = [...tools.filter((tool) => tool !== "Bash"), ...commands.map((prefix) => `Bash(${prefix} *)`)];
  const args = [
    "--permission-mode", "dontAsk",
    "--model", definition.model,
    "--effort", definition.effort ?? "medium",
    "--max-turns", String(definition.max_turns),
    "--tools", ...tools,
    ...(allowed.length > 0 ? ["--allowedTools", ...allowed] : []),
    "--disallowedTools", ...FIXED_DENIALS,
    "--strict-mcp-config",
    "--disable-slash-commands",
    "--append-system-prompt-file", paths.instructionFile,
    "--add-dir", paths.productView,
    "--output-format", "stream-json",
    "--verbose",
    "--no-session-persistence",
  ];
  return { args, env: { ...ENVIRONMENT, GIT_COMMON_DIR: `${paths.workingTree.replace(/\/+$/, "")}/.git` }, timeoutMinutes: definition.timeout };
}
