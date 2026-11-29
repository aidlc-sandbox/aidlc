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
