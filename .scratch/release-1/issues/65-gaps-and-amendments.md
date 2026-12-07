# 65: Gaps and Amendments

**What to build:** a Gap found downstream is corrected upstream (ADR-0016). An Agent that finds an upstream Artifact or the specification contradictory or silent reports a Gap first among the Open questions, under "Gap upstream" in the fixed headings, with the identifier, what is wrong, what it assumed and the proposed correction. The evaluation parses Gaps from open pull requests and starts an Amendment of the cited Artifact on `aidlc/amend/<owning-stage>/<id>-<n>`, run by the definition of the Stage that owns it with the Gaps as inputs; at most one open Amendment per Artifact, taking every open Gap. The Amendment's body links the pull requests it answers and the script-computed list of approved Artifacts and open pull requests citing the amended one. Closing it refuses it (the downstream assumption stands); merging it starts a Revision of each pull request it answers. No new work depending on an Artifact under an open Amendment starts. A gap in the specification is answered as a Clarification in the nearest epic or story, while the specification stays frozen. See the spec, user stories 84–90, 92; sections "Orchestration", "Artifacts, identifiers and formats" (Clarifications), "Pull request body and comments"; ADR-0016.

**Blocked by:** 51, 53, 54

**Status:** ready-for-agent

- [ ] The Product instruction file defines the Gap report format; the body template's Gap headings are parsed by a tested core
- [ ] The citing-Artifacts script is a pure core with tests
- [ ] A Gap on an open pull request starts one Amendment with no gesture; the owners are asked for review by their CODEOWNERS
- [ ] A merged Amendment starts a Revision of the pull request that asked for it; a closed one counts the Gap as answered
- [ ] The Clarifications section format is in the epic and story templates
- [ ] The "reading Gaps reliably from Agent-written bodies" unverified item is settled and recorded here
- [ ] Product documentation: the "amendments" page and the Amendment sequence (diagram 4)

## Comments

**2026-12-07, from ticket 53.** `readWork` in `product/scripts/advance.ts` sets `gaps` and
`answers` to `[]`: parse them from the bodies there, through a core. The evaluation already puts
Revisions after a merged Amendment in the adapter's matrix, with `pull_request` set. They
bypass the `revise` queue per pull request, and a queued second evaluation would start them
again. Their job must therefore check again that the last commit is older than the merge (as
ticket 52 said), or join that queue.
