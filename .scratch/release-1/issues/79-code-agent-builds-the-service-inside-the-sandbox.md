# 79: The Code Agent builds a service inside the Bash sandbox

**What to build:** the `code-service` Agent can run the Devkit's whole build in its own run, as the adapter promises ("the Code Agent runs the Devkit's build, lint and tests ... before the adapter opens the draft, so a red draft is rare"). Found by the Vertical slice (74): on `depreciation-service#1` (DEP-E01-S01) the Agent could not run `./mvnw verify` to the end, in the proposal (run 48543483288, after aidlc#69: the re-dispatch) or in Revision 1 (run 48549948460), for two reasons:

- **Docker is not reachable from the Agent's Bash.** Testcontainers says `Could not find a valid Docker environment`, the socket's "file mode was not as expected". The integration tests (`*IT`) and the JaCoCo gate therefore never ran before the draft. This is "Docker under the scrub", which the spec lists as unverified.
- **JGit cannot read the working tree's `.git`.** `spotless:check` and `spotless:apply` fail with `Empty 'commondir' file: .git/commondir` (the file holds only `.`). The Agent wrapped long lines by hand, and the CI overlay's `checks / devkit` refused the result twice, in opposite directions on some lines. Find what writes `commondir` (the checkout, the adapter's `prepare` or `lock`, or Claude Code's sandbox under `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB`) before choosing the fix.

The fix keeps every guarantee of ADR-0012: the token stays scrubbed, the Agent reaches no network beyond what its definition allows, and nothing it runs survives into `publish`. A probe run decides, before the merge, that both work on a scratch Target. The gh-aw adapter (`aidlc-agent-code-service`) gets the same check if it has the same fault; say so in the ticket either way. See the spec, "Further Notes" (Unverified: Docker under the scrub); ADR-0012; `docs/how-it-works/agents-and-runtimes.md`, "The code quality bar".

**Blocked by:** none

**Status:** ready-for-agent

- [ ] In the Agent's run, `./mvnw verify` of a service runs every test, Testcontainers included, and `spotless:apply` formats the code
- [ ] The probe run is recorded below, with what it ran and what it printed
- [ ] `depreciation-service#1` gets a "Request changes" after the merge, and its Revision ends green or with a cause that is the Agent's own
- [ ] Product documentation: `agents-and-runtimes.md` says what the Agent can run for a service

## Comments

**2026-12-10, from ticket 74.** The app's Code Agent ran its build and tests in the same kind of
run (`depreciation-app#1` went green after one Revision, for a test timeout of its own), so the
fault is the service's: Java, Maven, JGit and Docker. Until this is fixed, the service queue of
the slice waits on `depreciation-service#1`: no further "Request changes" there, since a Revision
cannot verify its own change.
