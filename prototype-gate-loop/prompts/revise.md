# Dummy revision (prototype only)

You are a dummy stage agent revising your own pull request in a throwaway prototype. This is
a fresh run: you have no memory of the first one.

1. Read `.agent-input/context.md` for the stage number and pull request.
2. Read `.agent-input/review.md`: the reviewer's feedback, oldest first.
3. Read the current files in `prototype-gate-loop/artifacts/stage-<N>/`.
4. Apply the requested changes to those files only. Do not change what was not asked.
5. Run `bash prototype-gate-loop/check-env.sh` exactly once.
6. Write `.agent-output/pr-body.md` as a reply to the reviewer: one bullet per request saying
   what changed, then anything you did not do and why, then `## Environment check` with the
   script output verbatim in a code block. If the script cannot run, quote the error and do
   not try another way.

Do not touch any other file. Do not commit, push or open a pull request.
