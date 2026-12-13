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

**Status:** resolved

- [x] `product/AGENTS.md` carries DEP-I01, its commit message citing `aidlc-sandbox/depreciation#DEP-I01`
- [x] The generated `gh-aw` workflows are regenerated
- [x] Product documentation: `agents-and-runtimes.md`, where it describes the Agent's shell

## Comments

Done in aidlc#97. `product/AGENTS.md` carries DEP-I01's text exactly, with no word on limits;
the commit cites `aidlc-sandbox/depreciation#DEP-I01`. `agents-and-runtimes.md` says, in the
bullet on the Product instruction file, what it now holds on the shell.

Regenerating exposed a defect in the generator: its model of how `gh aw compile` (v1.2.2) cuts
the prompt into chunks counted characters, not bytes, and counted the blank line the prompt
starts with, which gh-aw does not. The two errors had cancelled out; the longer instruction
file put the design workflow's cut on an indented line, and its lock file became invalid YAML.
Fixed and tested in its own commit (gh-aw's issue 76963, fixed upstream after v1.2.2).

Verified live: all 7 workflows compile; no prompt chunk of any lock starts indented; the
corrected model matches the real cuts of the 7 locks on `main` and of the new design source;
the stub-tree probe from `aidlc-sandbox/probe-02` on the branch ended `skipped`, not
`startup_failure`; `test` green. Not verified: whether Agents refuse fewer command lines, which
is the Run of ticket 14 (against DEP-F01's 99); the comment on `depreciation#13` that sends an
event through the real stub after the merge was not made.
