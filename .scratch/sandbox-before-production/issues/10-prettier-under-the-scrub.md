# Prettier under the scrub

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: resolved

## Question

How does a code-app Agent's `npm run lint` pass in its own run (DEP-I02 of the merged
Retrospective of `depreciation`, Finding DEP-F02)? Under `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB`
the CLI's sandbox plants files at the root of the working tree (`.bashrc`, `.gitconfig`,
`.mcp.json`, ...) that the Agent's user cannot read, and `prettier --check .` stops with
`EACCES`. Decide where the fix goes (the adapter, the Devkit template's ignore file, the
Skill) and how a probe proves it, as ticket 79 did for Spotless.

## Answer

**Decided on 2026-12-11: fix it, in the Devkit's app template, not in the adapter or the Skill.**

**The facts.** In the Agent's shell under the scrub, the pinned CLI (2.1.337) plants unreadable
files at the root of the working tree. Prettier opens each of them and stops with `EACCES`. The
transcript of `depreciation-app` run 48616975241 names `.bash_profile`, `.bashrc`, `.idea`,
`.mcp.json`, `.profile`, `.ripgreprc`, `.vscode`, `.zprofile` and `.zshrc`; the Product
documentation also names `.gitconfig`. Every real file passed ("All matched files use Prettier
code style!"), but the exit code was 2, so `npm run lint` and `npm run format` can never pass in
a code-app Agent's run. In all four app executions of the Run DEP the Agent tried to filter the
errors, and the CLI refused each attempt. Only the Claude Code adapter is affected: the sandbox,
and the trial profile of the setup assistant. `gh-aw` does not set the scrub.

**Why it is worth fixing.** It costs a few lines and one probe. Without the fix, a developer
trying the Product on the Claude Code adapter sees the lint fail for no reason, and the
`code-app` self-check asks for something the Agent cannot get.

**Why not in the adapter or the Skill.** Prettier reads no environment variable for its ignore
files, so the Retrospective's suggestion (DEP-I02, an ignore path through the invocation's
environment) has no mechanism. The adapter cannot edit a tracked file such as `.prettierignore`:
the path check would refuse it. The Skill must stay the same on every runtime, so it does not
learn one runtime's quirk.

**The fix.**

- `devkit/app-template/.prettierignore` of the Reference repository gets the planted names,
  under a comment: "planted by the Claude Code CLI's sandbox; not project files". Prettier reads
  `.prettierignore` (and `.gitignore`) by default. The file is `.prettierignore`, not
  `.gitignore`: the fix touches Prettier only, and does not silently stop a team from committing
  `.vscode/` or `.mcp.json`. `git status` keeps listing the planted files as untracked, as it
  does today, which did no harm. The names are the ones the probe sees, not this list. A new
  Devkit tag follows.
- Only the app template. The service template runs no Prettier, and Spotless's own fault
  (`commondir`) is fixed already (ticket 79).
- `depreciation-app` is not touched: the Run DEP is closed, and a new Run provisions from the
  new tag. The implementation ticket says so in one line.
- The `code-app` Skill is unchanged.

**The probe, before the new tag is merged in the Reference repository.** As in ticket 79: a
draft pull request of the home repository, never merged, runs the pinned CLI under the scrub.
Its Target is `aidlc-sandbox/probe-79`, on a new branch `app-target`: the app template at the
new Devkit content, unchanged. In the Agent's shell:

- `npm run lint` exits 0;
- `npm run format` exits 0 and changes no file;
- a control case: one badly formatted file in `src` makes `npm run lint` fail for that file
  only, so the format check still works.

**Documentation, in the same pull request.**

- `product/scripts/core/claude-code-flags.ts`: a comment next to the one on `GIT_COMMON_DIR`
  says the planted files are the Devkit's to ignore, since Prettier gives the adapter no way.
- `docs/how-it-works/agents-and-runtimes.md`: the paragraph that says an app's `npm run lint`
  never passed in the Agent's own run (DEP-F02) is replaced by what the Devkit does. A company
  that runs the Claude Code adapter with a Devkit of its own learns from there that it must list
  these names.
- The Adoption guide's page on the Devkit, if one names the template's ignore files.

No Cut is taken up, no new term enters `GLOSSARY.md`, and no ADR: the choice is easy to reverse.

**Portability.** The fix lives in the Devkit, which the company owns, and only the Claude Code
adapter needs it. On `gh-aw`, the corporate runtime, no files are planted and the extra lines of
`.prettierignore` match nothing. A Copilot port needs nothing either, unless its runtime plants
files of its own.
