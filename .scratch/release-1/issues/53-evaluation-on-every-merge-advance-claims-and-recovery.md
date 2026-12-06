# 53: Evaluation on every merge: advance, claims and recovery

**What to build:** the wiring that makes every merge wake one evaluation of the whole Run. The reusable workflow's `guard` job (no secret) checks the actor and reads the event; `advance` reads the snapshot of every repository of the Run, calls "next work", creates each claim branch with the App token (the branch name is the identity and the claim, so two racing evaluations never start the same work twice), and returns a matrix to the `agent` job. Evaluations queue per repository. A push to `main` of a delivery or target repository, a stub dispatch with no inputs, and the end of a run that published a pull request each start the same evaluation. The no-input dispatch also lists claimed branches with no pull request; re-running a failed job finds its claim and uses it; closing a pull request and deleting its branch makes the Work item startable again. The evaluation that finds the Run over says so in its summary (dispatching `report` is wired in ticket 71). See the spec, user stories 10–12, 18–22; section "Orchestration"; ADR-0011.

**Blocked by:** 50, 52

**Status:** ready-for-agent

- [ ] Merging the Plan pull request claims `aidlc/architecture/<code>` and starts the agent job for it (the Architecture Agent itself arrives in ticket 54)
- [ ] `advance` runs no Agent; `guard` holds no secret; the invariants script passes on the new jobs
- [ ] Two evaluations racing for one branch create it once; the "two evaluations racing for one branch" and "an Agent job started by `push` to `main`" unverified items are settled and recorded here
- [ ] A stub dispatch with no inputs starts whatever is missing and lists claimed branches without a pull request in its summary
- [ ] A re-run of a failed agent job reuses its claim
- [ ] The Run-over summary appears when nothing can start and nothing is open
- [ ] Product documentation: the "run and next work" page and the Stages flowchart (diagram 1)
