# 70: Jira mirror

**What to build:** approved epics, stories and Tasks are mirrored into Jira as Epic, Story and Sub-task issues so that sprints can be planned there. The mirror runs only in the home repository, in `jira`, woken by the stubs' dispatches (every push to `main` of a delivery repository, every merged code pull request). It checks that the named repository is a Delivery repository and reconciles its whole Run, reading `main` of it and of its Targets. Issues are keyed by the label `aidlc-<id>` plus `aidlc-run-<code>`; the entity property `aidlc` is a guard, not a key; Jira keys are never written back. It writes only the summary `<id> <title>`, a minimal description, the parent, its own labels, required-field defaults and moves to Done; remote links with `globalId` `aidlc:<repo>:<id>:<kind>[:<target>]` to the Artifact on `main` and the approving pull request (a Story also its code pull requests and decisions, an Epic its design proposal). A Sub-task goes to Done when its story's code pull request is merged on its Target, a Story when all its Sub-tasks are Done, an Epic when all its stories are; transitions by status category; never back. See the spec, user stories 60–66; section "Jira mirror"; "Testing Decisions" module 5.

**Blocked by:** 47, 50

**Status:** ready-for-agent

- [ ] The pure core is tested for issue mapping, labels, remote links, Done propagation, never moving back, `aidlc-removed` for an identifier that left `main`, and Review issues excluded from the run query
- [ ] Sprints, assignees, story points and comments are never touched
- [ ] A dry-run input prints the calls and writes nothing
- [ ] Retries with backoff honouring `Retry-After`; one run at a time per Delivery repository; nobody notified on failure
- [ ] After the Plan pull request merges, the epics appear in Jira as Epics with their remote links
- [ ] Product documentation: the mirror section of the "jira" page
