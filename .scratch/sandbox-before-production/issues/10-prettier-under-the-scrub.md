# Prettier under the scrub

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: open

## Question

How does a code-app Agent's `npm run lint` pass in its own run (DEP-I02 of the merged
Retrospective of `depreciation`, Finding DEP-F02)? Under `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB`
the CLI's sandbox plants files at the root of the working tree (`.bashrc`, `.gitconfig`,
`.mcp.json`, ...) that the Agent's user cannot read, and `prettier --check .` stops with
`EACCES`. Decide where the fix goes (the adapter, the Devkit template's ignore file, the
Skill) and how a probe proves it, as ticket 79 did for Spotless.
