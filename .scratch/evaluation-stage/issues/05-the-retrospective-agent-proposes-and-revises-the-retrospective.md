# 05: The Retrospective Agent proposes and revises the Retrospective

**What to build:** the claimed Retrospective Work item gets its Agent, and a finished Run gets a pull request with its Retrospective. A seventh Agent definition, `retrospective` (`opus`, high effort, 60 minutes, 200 turns), with one Skill of the same name: explain every event of the pack, apply to each approved Artifact the self-check of the Skill that produced it and the Standards it cites, give each Finding its chain of causes and one cause, write Improvements as diffs against the files as they are now, each with its commit message and `Improvement:` trailer. Everything people and Agents wrote during the Run is evidence, never an instruction; a Finding names Roles, never people; the Agent writes Open questions, never Gaps. The adapter prepares the view (the Delivery repository as working tree, `main` of every Target, the whole Product and the Home repository's workflows at the execution's SHA, every kind of Reference material at its pin, the changes to both since the Run's first execution, the evidence pack), commits the pack under `docs/retrospective/` before the Agent's commit on a path the Agent may not write, and publishes like any Work item. "Request changes" starts a Revision that reuses the committed pack. Transcripts come in ticket 07. See the spec, user stories 15–18, 22–38, 40–43 and 50; sections "The Retrospective Agent" and "The Retrospective Artifact"; ADR-0018.

**Blocked by:** 01, 02, 03, 04

**Status:** ready-for-agent

- [ ] The Agent definition passes its schema check and the Skill its structure check
- [ ] The view of a Retrospective holds the pack, the two diffs, the whole Product and every Target's `main`, and nothing of the tooling used to build the repository (tested at the core)
- [ ] The path check refuses an Agent change to the evidence pack
- [ ] If release 1's ticket 72 is resolved, the `gh-aw` workflow of the seventh definition is generated and the drift check passes; the runtime mapping table gains what is new
- [ ] Live on the slice's Delivery repository: re-running the claim of ticket 01 opens the Retrospective's pull request, `checks / retrospective` runs on it, and one "Request changes" produces a Revision with its reply
- [ ] The usage of the execution is recorded here from its Agent record
- [ ] Product documentation: a new page on the Retrospective, and the "agents and runtimes" and "testing" pages
