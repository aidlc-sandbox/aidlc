# 59: Stories propose an epic's stories with Tasks

**What to build:** for an epic in the Run scope, once the manifest and decisions are on `main`, the Stories Agent proposes the epic's stories in one pull request. Each story carries its Tasks, each naming one Target and the Contract operations it touches (`<target>#<operationId>`), with Given/When/Then acceptance criteria and no file paths. The Agent reads the Specification index, then the sections of the epic's `covers`, plus one hop of "cited by" (a Skill instruction); it never sees the Catalog. The epic-to-stories coverage check is required on Stories pull requests; the Gate is the Product Manager's. See the spec, user stories 14, 35, 69, 71, 76; sections "Agent definitions and Skills", "Artifacts, identifiers and formats".

**Blocked by:** 53, 54, 58

**Status:** ready-for-agent

- [ ] `stories` definition (`sonnet`, `medium`) and the `story-with-tasks` Skill with template and self-check
- [ ] After the scope and Architecture merges, the evaluation claims `aidlc/stories/<epic>` and the pull request carries `docs/stories/DEP-Ennn-Snn-*.md` with Tasks in front matter
- [ ] The coverage check for the epic's `covers` is required there
- [ ] Every Task names a Target from the manifest and real Contract operations
