# 04: The Retrospective check

**What to build:** a pull request that carries a Retrospective cannot merge while it leaves a recorded problem unexplained. A pure core reads the front matter of `docs/retrospective.md` and the evidence pack committed next to it, and fails, naming each one, on: an event cited by no Finding; a friction Finding with no evidence or with evidence the pack does not hold; a "missed by the Gate" Finding that names no Artifact and rule; an unknown kind or cause; a duplicate identifier; a missing target where the cause requires one; an Improvement on a Finding with no actionable cause; Findings that share an Improvement with different cause or target; a "recurred after" that names no applied Improvement of the pack or one that did not change the Finding's target; a friction Finding that omits "recurred after" although an applied Improvement changed its target before its earliest event. It runs as `checks / retrospective` in every Delivery repository, with no token, passes on a pull request without a Retrospective, and is a required check of new Delivery repositories. It never judges whether a cause is right. See the spec, user stories 44–46; sections "The Retrospective Artifact" and "The Retrospective check".

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] One test case per failure, one for a complete Retrospective and one for a pull request without one
- [ ] The output names every orphan event and every malformed Finding, not only the first
- [ ] The baseline of the delivery kind requires the check; the ruleset golden file shows it
- [ ] Live on a throwaway branch of the slice's Delivery repository: a hand-written Retrospective with one orphan event fails the check, and passes once a Finding cites it
- [ ] Product documentation: the "artifact checks" page
