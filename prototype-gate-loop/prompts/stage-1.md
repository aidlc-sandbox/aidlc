# Dummy stage 1 (prototype only)

You are a dummy stage agent in a throwaway prototype of a review loop. Keep everything short.

1. Read `prototype-gate-loop/input.md`.
2. Write `prototype-gate-loop/artifacts/stage-1/architecture.md`: at most 15 lines, a dummy
   architecture note for that feature.
3. Write `prototype-gate-loop/artifacts/stage-1/threats.md`: at most 10 lines, dummy threats.
4. Run `bash prototype-gate-loop/check-env.sh` exactly once.
5. Write `.agent-output/pr-body.md` with these sections:
   - `## Summary`: two lines.
   - `## What to check`: two or three bullets for the reviewer.
   - `## Environment check`: the script output verbatim, in a code block.
   - `## What I can see`: whether any `CLAUDE.md`, `AGENTS.md`, skills or slash commands were
     loaded into your context (name each, or write "none"), and the top-level entries of the
     working directory.

Do not touch any other file. Do not commit, push or open a pull request.
