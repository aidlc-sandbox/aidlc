# Guardrails and audit

Map: [Release 1 map](../map.md)
Type: grilling
Status: open
Blocked by: 02, 07, 11

## Question

What limits what an agent may do, and what record of its work is kept?

Decide: tool allowlists and permission mode per agent; what an agent may read and write in the
repository during each stage; which transcripts and run records are archived, where, and for
how long, given that Actions logs of the sandbox are public; how the public-repository
protections become product behavior rather than one-off settings; and whether separating data
per client bank needs anything in release 1 or is only a portability note.

## Comments

**2026-11-30, from "Synthetic pilot inputs and the vertical slice".**

- The key of the planted cases in the synthetic inputs is kept under `.scratch/`. The
  product's agents must not read that folder, or the cases stop testing anything.

**2026-11-30, from "Agent runtime portability".**

- Limits live in the runtime adapter's tool allowlist; release 1 agents use no hooks and no MCP servers. A hook added here must also get its Copilot translation in the mapping table.
- Agents never commit, push or edit their own configuration; the adapter gives them a view without dev tooling and without `.scratch/`.
- Transcript capture is adapter-specific: `execution_file` in the sandbox, `gh aw audit` in the corporate environment.
