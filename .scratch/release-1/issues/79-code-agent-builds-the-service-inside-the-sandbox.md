# 79: The Code Agent builds a service inside the Bash sandbox

**What to build:** the `code-service` Agent can run the Devkit's whole build in its own run, as the adapter promises ("the Code Agent runs the Devkit's build, lint and tests ... before the adapter opens the draft, so a red draft is rare"). Found by the Vertical slice (74): on `depreciation-service#1` (DEP-E01-S01) the Agent could not run `./mvnw verify` to the end, in the proposal (run 48543483288, after aidlc#69: the re-dispatch) or in Revision 1 (run 48549948460), for two reasons:

- **Docker is not reachable from the Agent's Bash.** Testcontainers says `Could not find a valid Docker environment`, the socket's "file mode was not as expected". The integration tests (`*IT`) and the JaCoCo gate therefore never ran before the draft. This is "Docker under the scrub", which the spec lists as unverified.
- **JGit cannot read the working tree's `.git`.** `spotless:check` and `spotless:apply` fail with `Empty 'commondir' file: .git/commondir` (the file holds only `.`). The Agent wrapped long lines by hand, and the CI overlay's `checks / devkit` refused the result twice, in opposite directions on some lines. Find what writes `commondir` (the checkout, the adapter's `prepare` or `lock`, or Claude Code's sandbox under `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB`) before choosing the fix.

The fix keeps every guarantee of ADR-0012: the token stays scrubbed, the Agent reaches no network beyond what its definition allows, and nothing it runs survives into `publish`. A probe run decides, before the merge, that both work on a scratch Target. The gh-aw adapter (`aidlc-agent-code-service`) gets the same check if it has the same fault; say so in the ticket either way. See the spec, "Further Notes" (Unverified: Docker under the scrub); ADR-0012; `docs/how-it-works/agents-and-runtimes.md`, "The code quality bar".

**Blocked by:** none

**Status:** resolved

- [x] In the Agent's run, `./mvnw verify` of a service runs every test, Testcontainers included, and `spotless:apply` formats the code
- [x] The probe run is recorded below, with what it ran and what it printed
- [x] `depreciation-service#1` gets a "Request changes" after the merge, and its Revision ends green or with a cause that is the Agent's own
- [x] Product documentation: `agents-and-runtimes.md` says what the Agent can run for a service

## Comments

**2026-12-10, from ticket 74.** The app's Code Agent ran its build and tests in the same kind of
run (`depreciation-app#1` went green after one Revision, for a test timeout of its own), so the
fault is the service's: Java, Maven, JGit and Docker. Until this is fixed, the service queue of
the slice waits on `depreciation-service#1`: no further "Request changes" there, since a Revision
cannot verify its own change.

**2026-12-10, resolved in pull request #71 (merged as `7b042e5`).** Both faults come from Claude
Code's subprocess scrub, read in the code of the pinned CLI 2.1.337 and confirmed by runs.

- **Who writes `commondir`: the CLI.** At startup under the scrub it opens `.git/commondir`
  exclusively and writes `.`, then mounts the file read-only in the Agent's shell. Not the
  checkout, `prepare` or `lock`. git reads `.` well; Spotless 3.12.0 (`GitWorkarounds`) throws
  "Empty 'commondir' file" for any path of one character. Probe run 48554932649 of
  `aidlc-sandbox/probe-79`: `.` and `.` with a newline fail, `./`, `../.git` and the absolute
  path pass.
- **Why Docker is not reachable: the scrub hides it on purpose.** Its sandbox lists
  `/run/docker.sock` under `denyRead` and covers it with `/dev/null`, hence "file mode was not
  as expected". The socket is root on the runner, so it must stay hidden.
- **The fix for git:** the adapter sets `GIT_COMMON_DIR` to the working tree's git directory in
  every Agent's environment (`claude-code-flags.ts`). git and Spotless read it before the file.
- **The fix for containers:** for a service, the `agent` job starts the runner's rootless Podman
  (5.7.0 on `ubuntu-latest`) before the Agent, as the user `agent-containers` in a systemd unit
  with `ProtectSystem=strict`, and names its socket in `DOCKER_HOST`. Container logs go to
  files: with the default journal the engine's user cannot read them back, and Testcontainers'
  waits on a log line time out (run 48556457898).
- **Tried and dropped, each by a run:**
  - writing `.git/commondir` before the CLI starts. The CLI moves it aside as
    `commondir.claude-sandbox-quarantine-…` and covers the path: Spotless passes, but
    `git status`, `git log` and `git rev-parse` fail in the Agent's shell with "failed to read
    .git/commondir: Permission denied" (run 48560808358 of the home repository, variant `file`).
    This was the first version of #71;
  - a rootless engine as a user of its own, with no read-only unit. A privileged container
    wrote `/usr/local/bin`, which anyone may write on a hosted runner (run 48555845317);
  - Docker's own rootless mode: the runner has no `dockerd-rootless.sh` and apt offers none
    (run 48554570842).
- **The probe, before the merge.** The scratch Target is `aidlc-sandbox/probe-79`, branch
  `target`: the service of `depreciation-service#1` at `0e3755d`, without its workflows. The
  draft #70 of the home repository (closed, never merged) ran the pinned CLI on it under the
  scrub, with the three steps of #71 copied from `agent.yml` and the real invocation of
  `code-service`. Its last run, 48561705191, in the Agent's own shell:
  - `./mvnw -B -ntp spotless:apply`: `BUILD SUCCESS`, 5 files changed;
  - `./mvnw -B -ntp verify`: `BUILD SUCCESS`, "Tests run: 49, Failures: 0, Errors: 0, Skipped:
    0", the five `*IT` classes on PostgreSQL and Kafka included;
  - `git status`, `git log` and `git rev-parse --git-common-dir` work, with `.git/commondir`
    still holding `.`;
  - the token is not in the shell's environment, and the runner's own socket answers "Cannot
    connect";
  - a privileged container that shares the engine's process namespace sees 206 processes and
    reads the token in none; it sees the CLI's process and can read neither its environment nor
    its memory map, nor signal it;
  - a privileged container with the runner's root mounted is denied every write tried:
    `~/.claude.json`, `~/.bashrc`, the working tree, its `.git/hooks`, `/usr/local/bin`,
    `/opt/hostedtoolcache`, `/usr/share`, `/etc`. It cannot list the runner's home, remount
    `/usr` read-write or use `sudo`. `/tmp` is writable, and is the unit's private one: nothing
    appears on the runner;
  - the runner's Docker socket mounted into a container answers "permission denied".
- **The stub's tree** started from `probe-79` with its job skipped (run 48560094699), and `test`
  was green on #71: typecheck, 646 tests (two new in `claude-code-flags.test.ts`), actionlint
  and the static checks.
- **`depreciation-service#1`, after the merge.** A "Request changes" as Tech Lead started
  Revision 2 (run 48562679613). The Agent ran `spotless:apply`, then `verify` to the end: 49
  tests, none skipped, `BUILD SUCCESS`, and its self-check passed. Every check of the draft
  passed on `cd15044`, `checks / devkit` and `checks / operations` included, and `ready` marked
  it ready for review. It now waits for the Tech Lead's approval.
- **Guarantees of ADR-0012, amended in #71.** The token stays scrubbed. The Agent's network is
  what it was, open: the allow-list is still a cut. Nothing the build ran is published, since
  `publish` runs on a fresh runner.
- **The `gh-aw` adapter: not verified, ticket 80.** Code has never run on `gh-aw` (ticket 73),
  and the sandbox holds no engine credential for it. By reading the generated workflow: the
  Agent runs inside the firewall's container, which gets no container socket, so the tests on
  Dev Services cannot start there; the `commondir` fault does not apply, since that workflow
  does not set the scrub.
- **Known and harmless.** When the last container of a network is removed, Podman cannot stop
  its `pasta` process: the runner's AppArmor profile of `pasta` denies the signal. `docker rm`
  then answers with an error although the container is gone; the build's output shows nothing.
- **Left in place:** the repository `aidlc-sandbox/probe-79`, because this ticket links its
  runs. It holds no secret and is safe to delete.
