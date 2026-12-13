# 12: Reads of private repositories

**What to build:** every job that reads another repository does so with a token of the agent
App, narrowed per read. See
[Reads of private repositories](../../sandbox-before-production/issues/07-reads-of-private-repositories.md).

- **The token.** It is narrowed to the repositories the job reads (`repositories:`), with
  `permission-contents: read`. The checkout uses `persist-credentials: false`. A job that mints
  takes `environment: agent`. `advance`'s `owner`-wide read token is narrowed too.
- **A job that runs the Run's code holds no secret.** That covers `target-checks`' `devkit`,
  `coverage`, and any other check job this ticket classifies as building a Target. A preceding
  job with no build mints the token, checks out, and hands the content over as an artifact.
- **`test` reads the pin of its own environment.** `reference-pin.ts` takes
  `vars.AIDLC_ENVIRONMENT`.
- **A static check**, in `npm run check`, as a pure core over the workflows' YAML. It refuses:
  - an `actions/checkout` of another repository with no `token:`;
  - a `GH_TOKEN: ${{ github.token }}` handed to a script that reads another repository.
- **ADR-0012 is amended:** no secret in a job that runs the Run's code. No new ADR.
- **The setup checklist** gets the rule for the sandbox's visibility: a repository is public
  when the Product needs its rulesets or environments.

**Proof (decided in
[Order of the sandbox work](../../sandbox-before-production/issues/13-order-of-the-sandbox-work.md)):**
1. the Reference repository is made private;
2. `test` on `main` before the change fails at its checkout;
3. the change makes it pass.

The Reference repository then **stays private** for the Run of ticket 14, which is the run-time
proof of `target-checks`, the Delivery checks and `coverage`. Ticket 14 makes it public again.
The reads that Run does not exercise (the `validate` of start-run and provisioning, the
Retrospective, `evidence`) rest on the static check and the same mechanism. The reads of a
private Delivery repository, of private Targets and of a private home repository go to the
first corporate Run; say so once.

**Takes up a Cut:** "The reads that private repositories need". The Roadmap moves the Blocker
to Taken up, with the corporate reads named. The register of cuts follows.

**Blocked by:** none. By the order of work, after 11 and right before 14.

**Status:** ready-for-agent

- [ ] Static check core tests: each refused form, and a narrowed checkout passing
- [ ] Every cross-repository read narrowed; no job that builds a Target references a secret
- [ ] `test` red then green with the Reference repository private, the runs linked below; the Reference repository left private, its two rulesets intact
- [ ] Product documentation: Adoption guide (GitHub, step 9), `measuring.md`, ADR-0012, the setup checklist, the Roadmap and the register of cuts
