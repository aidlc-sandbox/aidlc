# 07: Transcripts in the Retrospective's view

**What to build:** the Retrospective's Agent can read what an Agent actually did, not only what it published, so that it can tell "the Skill did not ask to read the Standard" from "the Standard was ambiguous". The adapter downloads into the view the transcripts of the executions behind the pack's events, from the Actions artifacts of the repositories whose stubs ran them, and the pack marks each event's transcript as present, expired (they are kept 30 days) or unreadable. The Skill tells the Agent to open a transcript only when a chain of causes needs it, and to declare a missing one in the Finding. Reading artifacts of other repositories needs `Actions: read` on the agent App, which has no Actions permission today: a person accepts the new permission on the App's installation, and the setup checklist's line on the App changes from "never Actions" to "Actions read". See the spec, user stories 20–21; section "The Retrospective Agent" (Transcripts); "Further Notes" (Unverified).

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] The developer accepts `Actions: read` on the agent App's installation (one step by hand, sudo mode), and the checklist line is read back
- [ ] The "an App token with `Actions: read` downloads an artifact of another repository's run" unverified item is settled and recorded here
- [ ] The pack marks each event's transcript present, expired or unreadable (tested at the core); a download that fails never fails the job
- [ ] The view holds only the transcripts of executions behind events, and how many fit in one execution is recorded here
- [ ] Product documentation: the Retrospective page and the "guardrails and audit" page, with the App's new permission
