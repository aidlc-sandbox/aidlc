# 06: The app template under the scrub

**What to build:** two changes to `devkit/app-template/` of the Reference repository, released
together as one new Devkit tag.

1. **`.prettierignore`** lists the names the Claude Code CLI's sandbox plants at the working
   tree's root, under the comment "planted by the Claude Code CLI's sandbox; not project
   files". The names are the ones the probe sees; the transcript of run 48616975241 names nine
   and the documentation names `.gitconfig`. See
   [Prettier under the scrub](../../sandbox-before-production/issues/10-prettier-under-the-scrub.md).
2. **`jest.config.js`** gets the test timeout of DEP-I05 (the Run DEP's Retrospective, with its
   diff).

**The probe, before the tag is merged in the Reference repository.** It runs from a draft pull
request of the home repository, never merged, on the pinned CLI under the scrub. The Target is
`aidlc-sandbox/probe-79`, branch `app-target`, holding the app template at the new content.
- `npm run lint` and `npm run format` exit 0, and `format` changes no file.
- One badly formatted file in `src` makes `lint` fail for that file only.
- The app's tests pass under the new timeout.

Then the Reference pin moves to the new tag. `depreciation-app` is not touched, because the
Run DEP is closed; say so in one line. The adapter and the `code-app` Skill do not change.

**Blocked by:** none. By the order of work, after 05.

**Status:** resolved

- [x] The probe run is recorded below, with what it ran and what it printed
- [x] A new Devkit tag holds both changes, and the home repository pins it
- [x] `claude-code-flags.ts`: a comment next to the one on `GIT_COMMON_DIR` says the planted files are the Devkit's to ignore
- [x] Product documentation: `agents-and-runtimes.md` replaces the DEP-F02 paragraph; the Adoption guide's Devkit page, if it names the template's ignore files

## Comments

**2026-12-13, resolved.** Reference pull request #7, merged as `a9646ec` and tagged `v0.7.0`
(the Reference repository's devkit and index checks green; the service's skeleton job failed once
on a 429 from Maven Central and passed on its rerun). The home pull request pins `v0.7.0`.

- **`.prettierignore`** lists ten names under the comment: `.bash_profile`, `.bashrc`,
  `.gitconfig`, `.idea`, `.mcp.json`, `.profile`, `.ripgreprc`, `.vscode`, `.zprofile`, `.zshrc`.
  Each is anchored to the root (`/.bashrc`). They are the planted entries the Agent's user cannot
  read, as the probe saw them. The nine of run 48616975241 and the documentation's `.gitconfig`
  were all confirmed.
- **What the CLI plants and is left out.** It also plants readable, empty files: `.env` and seven
  variants, `.gitmodules`, `.npmrc`, `.yarnrc`, `.yarnrc.yml`, `bunfig.toml`, `pnpm-lock.yaml`,
  `yarn.lock`, plus a readable `.claude` folder. Prettier passes on them, so they are not listed.
  They stay on the runner after the CLI ends; `git status` lists them as untracked, as before.
  2.1.337 holds the protected names in its code (`.gitconfig`, `.gitmodules`, the shell profiles,
  `.ripgreprc`, `.mcp.json`; `.vscode`, `.idea`, `.claude/commands`, `.claude/agents`).
- **`jest.config.js`** gets DEP-I05's diff unchanged, committed with its message and trailer
  `Improvement: aidlc-sandbox/depreciation#DEP-I05`.
- **`depreciation-app` is not touched:** the Run DEP is closed, and a new Run provisions from
  `v0.7.0`.

**The probe.** Draft aidlc#99 (closed, never merged) ran the pinned CLI 2.1.337 under the scrub
with the real invocation of `code-app`. It repeated the steps of `agent.yml` from the
application's `npm ci` to "Run the Agent". The Target was `aidlc-sandbox/probe-79`, branch
`app-target`: the app template at the Reference branch's content. The Agent ran `npm run lint`
itself, then a probe script with five subcommands, in its own shell. Run 49173186117:

- **Attempt 1** (template alone, `.gitmodules` still listed): `npm run lint` and `npm run format`
  exited 2. The cause was `[error] EACCES: permission denied, open '…/work/.github'`. The CLI
  plants an unreadable `.github` where the tree has none. Every Target has one: provisioning
  always writes the stub `.github/workflows/aidlc.yml` (`product/scripts/core/provisioning.ts`),
  and both Targets of the Run DEP hold one. Run 48616975241 of `depreciation-app` did not name it
  either. So the Target got the `.github/CODEOWNERS` of `depreciation-app`, without its workflows,
  rather than an eleventh line. `.gitmodules` proved readable and was dropped from the list.
- **Attempt 2** (`app-target` at `b8f6a5d`: the template at `4d8d41c` plus `.github/CODEOWNERS`),
  7 turns, no denial:
  - `npm run lint`: exit 0, "All matched files use Prettier code style!";
  - `npm run format`: exit 0, tracked files changed before 0, after 0;
  - control, with `src/app/probe-unformatted.ts` badly formatted: `npm run lint` exit 1, with
    `[warn] src/app/probe-unformatted.ts` as the only file named; after removal, 0 tracked files
    changed;
  - `npm test`: exit 0, "Test Suites: 11 passed", "Tests: 32 passed", lines 100 %, 12.5 s;
  - every planted unreadable entry reports `prettier --file-info` `"ignored": true`.

**Verified live:** the probe above, the Reference repository's CI on the new template, and the
home `test` on the pull request.
**Not verified live:**
- a code-app Agent's real Work item on `v0.7.0`, since no Run is open;
- the 30 s timeout on a page spec as slow as DEP-E01-S02's (121 s in the Agent's run): the
  template's own tests take 12.5 s in total.

The adapter changes by a comment only, and the `code-app` Skill not at all. The Adoption guide
names no ignore file of the template; its worked-example links move to `v0.7.0`.
