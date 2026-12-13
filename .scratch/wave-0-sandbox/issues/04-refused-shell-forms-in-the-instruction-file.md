# 04: Refused shell forms in the instruction file

**What to build:** `product/AGENTS.md`, under "Your tools", names the shell forms the CLI
refuses and what to use instead, as DEP-I01 of the Run DEP's Retrospective proposes (merged
`docs/retrospective.md` of `aidlc-sandbox/depreciation`, with its diff):
- Read with offset and limit, Grep and Glob, Edit and Write, where Write creates folders;
- no `cd`, `;`, `&&`, `|`, redirection, loop or `$VARIABLE` in a command line;
- a long output searched with Grep, not filtered;
- a command the definition does not list is refused.

The diff refers to "the Product has since raised the code Agents' limit to 300". Ticket 03
reverts that, so this text says nothing of limits. Regenerate with
`npm run generate:gh-aw -- sandbox` (ADR-0013). The proof is the Run of ticket 14: fewer
refused command lines than DEP-F01's 99 across comparable executions.

**Blocked by:** none. By the order of work, after 03.

**Status:** ready-for-agent

- [ ] `product/AGENTS.md` carries DEP-I01, its commit message citing `aidlc-sandbox/depreciation#DEP-I01`
- [ ] The generated `gh-aw` workflows are regenerated
- [ ] Product documentation: `agents-and-runtimes.md`, where it describes the Agent's shell
