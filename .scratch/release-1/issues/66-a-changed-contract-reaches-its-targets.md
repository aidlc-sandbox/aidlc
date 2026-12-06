# 66: A changed Contract reaches its Targets

**What to build:** when an Amendment changes an approved Contract, every Target that holds a copy is brought in line. At the start of every Code job the adapter aligns the copies (ticket 62); and where the copy on a Target's `main` still differs, "next work" starts a Code Work item on `aidlc/code/<target>/<contract-id>-<n>` once the Target's queue is free, before the next story. It runs the Code Agent for the Target's kind with the changed Contract as input. See the spec, user story 91; section "Orchestration" ("Next work").

**Blocked by:** 62, 65

**Status:** ready-for-agent

- [ ] A merged Amendment that changes a Contract starts one Contract Code Work item per affected Target, after any open code pull request there
- [ ] The pull request updates the copies and the code, and the contract-copy check goes green
- [ ] The report (ticket 71) can count these Work items in their own section: their branch name identifies them
