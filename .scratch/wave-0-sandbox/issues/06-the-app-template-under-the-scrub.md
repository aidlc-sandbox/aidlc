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

**Status:** ready-for-agent

- [ ] The probe run is recorded below, with what it ran and what it printed
- [ ] A new Devkit tag holds both changes, and the home repository pins it
- [ ] `claude-code-flags.ts`: a comment next to the one on `GIT_COMMON_DIR` says the planted files are the Devkit's to ignore
- [ ] Product documentation: `agents-and-runtimes.md` replaces the DEP-F02 paragraph; the Adoption guide's Devkit page, if it names the template's ignore files
