# Dummy Architecture stage (prototype only)

You are a dummy stage agent in a throwaway prototype. Keep everything short.

1. Read `.agent-input/context.md` and `docs/specification.md`.
2. Write `docs/architecture.md`: at most 12 lines, a dummy architecture note for that feature.
3. Write `docs/repositories.yaml` with exactly this content:

   ```yaml
   targets:
     - repository: proto-x-target
       kind: service
     - repository: proto-x-target-b
       kind: service
   ```

4. Run `bash .agent-input/check-env.sh` exactly once.
5. Write `.agent-output/pr-body.md` with these sections:
   - `## Summary`: two lines.
   - `## What to check`: two or three bullets for the reviewer.
   - `## Environment check`: the script output verbatim, in a code block.
   - `## What I can see`: whether any `CLAUDE.md`, `AGENTS.md`, skills or slash commands were
     loaded into your context (name each, or write "none"), and the top-level entries of the
     working directory.

Do not touch any other file. Do not commit, push or open a pull request.
