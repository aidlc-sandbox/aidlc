import { test } from "node:test";
import assert from "node:assert/strict";
import { isAgentConfiguration } from "./agent-configuration.ts";

test("agent configuration is found at the root and at any depth", () => {
  for (const path of [
    "CLAUDE.md",
    "src/CLAUDE.md",
    "CLAUDE.local.md",
    "AGENTS.md",
    "web/AGENTS.md",
    ".mcp.json",
    ".claude/settings.json",
    "app/.claude/skills/canary/SKILL.md",
    ".agents/x.md",
    ".github/copilot-instructions.md",
    ".github/agents/planner.md",
    ".github/skills/x/SKILL.md",
    ".github/instructions/x.instructions.md",
    "web/.github/copilot-instructions.md",
    "web/.github/agents/planner.md",
  ]) {
    assert.equal(isAgentConfiguration(path), true, path);
  }
});

test("workflows, documents and look-alikes are not agent configuration", () => {
  for (const path of [".github/workflows/aidlc.yml", ".github/CODEOWNERS", "README.md", "docs/claude.md", "docs/AGENTS-guide.md", "src/claude/x.ts", ".github/copilot-instructions.md.bak", "web/.github/workflows/ci.yml"]) {
    assert.equal(isAgentConfiguration(path), false, path);
  }
});
