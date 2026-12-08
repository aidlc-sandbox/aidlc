---
status: accepted, amends ADR-0001, ADR-0011 and ADR-0017
---

# A Run is followed by a Retrospective that changes nothing outside its Delivery repository

The run report counts what went wrong in a Run (Revisions, Gaps, Amendments, stopped Work
items) but says neither why nor what to change, so every Run would repeat the same mistakes
until someone read the pull requests by hand. We decided that once a Run's code is approved,
"next work" starts one more Work item, the Retrospective, on the branch
`aidlc/retrospective/<code>`. Its Agent reads an evidence pack built by a pure core from the
Run's pull requests, the Run's Artifacts and code, and the Reference material and the Product
as they are when it runs, with what changed in both since the Run began. It writes
`docs/retrospective.md` in the Delivery repository: one Finding per problem, each with its
evidence, its chain of causes and the place its correction belongs, and Improvements, each a
change to one file ready to apply. A new Role, the Product steward, approves it at its Gate.
An Improvement takes effect only when a person carries it into the Home or Reference
repository with an ordinary pull request, whose commit carries the trailer
`Improvement: <delivery repository>#<improvement id>`.

This amends:

- **ADR-0001:** the Product steward is an eighth Role, and owns the Retrospective.
- **ADR-0011:**
  - A Run is over when its code is approved: its Run scope names at least one epic, every
    story of those epics has its code merged in every Target it names, no Contract copy is
    behind, and nothing is open. It used to be over whenever nothing could start and nothing
    was open, which was also true of a Run that only waited for its Run scope.
  - The end of a Run starts a Work item. ADR-0011 said that the end of a story and of a Run
    are only read from the state and that "no work item is started by them"; that now holds
    for a story only. The Run, and its lead time, still end before the Retrospective.
  - A Run that is stopped or unfinished gets its Retrospective only by a dispatch in the Home
    repository.
- **ADR-0017:** the Retrospective's Agent is checked by a deterministic check that every event
  of the evidence pack is cited by a Finding, and by its Gate, which the run report counts as a
  seventh type of First-pass approval. The planted cases stay the only check of the other
  Agents, and the evidence pack says nothing of them, so that the Retrospective of the
  Vertical slice can be read against their key.

## Considered options

- **The judge opens pull requests in the Home and Reference repositories itself.** Rejected.
  No Run writes to the Home repository and a Run never produces Reference material. It would
  also give the App write access to the Home repository and open many pull requests after every
  Run. A dispatch that applies one Improvement at an operator's request is a Cut.
- **A script that calls the model outside the Runtime adapters.** Rejected. It would have no
  Agent record, no path check and no port to `gh-aw`.
- **One judge per Stage plus a synthesis.** Rejected. It costs more and loses the chains of
  causes that cross Stages, such as code that is wrong because an architecture decision was
  ambiguous. It is the way to take up a Run too large for one execution.
- **Only a job summary and an artifact, like the run report.** Rejected. A model's output
  cannot be regenerated identically, so it must be kept, and nobody could correct it through a
  review.
- **`report` dispatches the judge.** Rejected. ADR-0011 derives what starts from repository
  state, and what a follow-up evaluation starts waits for the next event.
- **The operator owns the Retrospective,** as the default owner of a Delivery repository
  already does for everything without a rule. Rejected. The operator runs a Run and may not be
  the one who maintains the Skills and Agent definitions; the review request must reach those
  who can act on the Improvements. It is what happens in a Delivery repository created before
  this decision.
- **Improvements as diffs against the Product and the Reference material the Run used.**
  Rejected. A Run has no single version of either: every execution calls the Product at
  `main` and reads the pin of that moment. A diff must apply to the files as they are now.

## Consequences

- Findings are classified by where their correction lands: Standards, Catalog, Devkit, the way
  functional specifications are written, an Agent definition, a Skill, the Product instruction
  file, the Product configuration, a missing deterministic check, a workflow or script of the
  Product, or the Gate. Planning and Architecture appear only as links in a chain of causes:
  inside a Run, Amendments already correct them.
- A Finding names Roles, never people.
- The evidence pack is committed with the Retrospective by the adapter, so the check needs no
  token and the evidence outlives the 30 days of the transcripts.
- A Retrospective reads the `Improvement:` trailers in the history of the Product and of the
  Reference material, and reports a Finding that recurs after an applied Improvement. Reading
  the Retrospectives of other Runs is a Cut.
- The Retrospective's Agent writes Open questions but never Gaps: after the Run, a problem
  upstream is a Finding, not an Amendment.
- A Run has one Retrospective. A Run scope that grows after it gets no second one, which is a
  Cut.
- Reading transcripts across the Run's repositories needs `Actions: read` on the agent App,
  which had no Actions permission until now.
