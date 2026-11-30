# Dummy stage 2 (prototype only)

You are a dummy stage agent in a throwaway prototype of a review loop. Keep everything short.

1. Read the approved stage 1 files in `prototype-gate-loop/artifacts/stage-1/`.
2. Write `prototype-gate-loop/artifacts/stage-2/plan.md`: at most 10 lines, a dummy delivery
   plan that cites the stage 1 files by path.
3. Write `prototype-gate-loop/artifacts/stage-2/deploy.md`: at most 8 lines, dummy deployment
   notes.
4. Run `bash prototype-gate-loop/check-env.sh` exactly once.
5. Write `.agent-output/pr-body.md` with `## Summary` (two lines), `## What to check` (two or
   three bullets) and `## Environment check` with the script output verbatim in a code block.
   If the script cannot run, quote the error and do not try another way.

Do not touch any other file. Do not commit, push or open a pull request.
