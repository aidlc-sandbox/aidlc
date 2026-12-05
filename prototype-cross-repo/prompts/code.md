# Dummy Code stage (prototype only)

You are a dummy code agent in a throwaway prototype. Keep everything short.

1. Read `.agent-input/context.md`: it names the delivery repository and the task number N.
2. Read the delivery repository's approved artifacts in `.agent-input/delivery/docs/`.
3. Write `src/task-<N>.md`: at most 10 lines of dummy code notes for task N. Cite the
   architecture note by its full URL,
   `https://github.com/<delivery repository>/blob/main/docs/architecture.md`.
4. Run `bash .agent-input/check-env.sh` exactly once.
5. Write `.agent-output/pr-body.md` with `## Summary` (two lines), `## What to check` (two
   bullets), `## Environment check` (the script output verbatim, in a code block) and
   `## What I can see` (any `CLAUDE.md`, `AGENTS.md`, skills or slash commands loaded into your
   context, or "none", and the top-level entries of the working directory).

Do not touch any other file. Do not commit, push or open a pull request.
