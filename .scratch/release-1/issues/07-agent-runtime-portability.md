# Agent runtime portability

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 01

## Question

How are agents authored once so that they run on Claude Code in the sandbox and on Copilot in
the corporate environment?

Decide: which Copilot surface is the intended corporate runtime; which parts of an agent are
written in a portable form (skills, `AGENTS.md`) and which are generated or translated per
runtime (custom agent files, hooks, MCP configuration, the workflow step that starts the
agent); where the line between "agent definition" and "runtime adapter" sits; and what is
accepted as untested until the corporate environment exists.
