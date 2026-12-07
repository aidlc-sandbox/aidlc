// Agent configuration: the files that a Runtime loads as instructions, skills or tools when it
// finds them in its working tree. Delivery and Target repositories carry none (ADR-0008): the
// Claude Code CLI reads CLAUDE.md and .claude/, gh-aw and Copilot read AGENTS.md, .agents/ and
// .github/{agents,skills,copilot-instructions.md}, and either may start an MCP server from
// .mcp.json. Start-run refuses a skeleton that holds one; the adapter refuses a checkout that
// holds one, and its path check refuses an Agent's change to one (path-check.ts). Every name is
// matched at any depth, the `.github/` ones in a nested folder too: being stricter than a
// Runtime costs nothing.

const AT_ANY_DEPTH_FILES = new Set(["CLAUDE.md", "CLAUDE.local.md", "AGENTS.md", ".mcp.json"]);
const AT_ANY_DEPTH_FOLDERS = new Set([".claude", ".agents"]);
const UNDER_GITHUB = /(^|\/)\.github\/(copilot-instructions\.md$|agents\/|skills\/|instructions\/)/;

/** True when a repository path (relative, `/`-separated) is agent configuration. */
export function isAgentConfiguration(path: string): boolean {
  const parts = path.split("/");
  const name = parts[parts.length - 1] ?? "";
  if (AT_ANY_DEPTH_FILES.has(name)) return true;
  if (parts.slice(0, -1).some((part) => AT_ANY_DEPTH_FOLDERS.has(part))) return true;
  return UNDER_GITHUB.test(path);
}
