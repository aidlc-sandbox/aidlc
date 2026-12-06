# Consistency across artifacts

Map: [Release 1 map](../map.md)
Type: grilling
Status: resolved

## Question

What happens when a later Artifact contradicts an approved earlier one, or when the
functional specification changes after Artifacts exist, and how much of it is in release 1?

Settled: a Stage that finds a gap upstream reports it and never fixes it in place. Decide:

- **Scope first.** Which of the cases below release 1 handles, and which are ruled out of
  scope or cut.
- **Who is told** about a gap report, and where it is written.
- **How an earlier Gate is passed again.** "Next work" has no rule for a second Work item on
  the same subject.
- **What waits meanwhile:** the Work items that depend on the Artifact in question.
- **A Contract that proves wrong** after stories or code exist. Contracts are frozen before
  stories are written.
- **A specification that changes** during a Run.
- **A Target added after its stories exist.**

## Comments

**2026-12-06, graduated from the map's "Not yet specified".** Known so far:

- The specification index records the specification's version and hash, and a check fails
  when the specification changes without it ("Spec ingestion and catalog consultation").
- Two kinds of gap report exist: a gap in the specification, and a Code stage that needs a
  catalog entry outside the approved `reuses` ("Code stage quality bar").
- A Target added after its stories exist needs the event after provisioning that "Stage
  orchestration" cut.
- Earlier sessions marked this "possibly beyond release 1".

**2026-12-06, from the consistency review.** "A Contract that proves wrong" is completed, and
ADR-0016 amended, because two rules made it impossible:

- a Target has one open code pull request (ADR-0011), so the Work item of Code for the changed
  Contract waited behind the pull request that had asked for the change, whose Revision failed
  the Contract copies check;
- contract copies are a protected path, so no Agent can update one (ADR-0012).

Decided with the developer in the review:

- Every Code job, a proposal or a Revision, begins with the adapter bringing the Target's
  copies in line with the approved Contracts. The Agent then changes only the code. The check
  of the changed paths counts only what the Agent changed, and the copies stay protected.
- So a code pull request that is open when a Contract changes carries the new copy at its
  next Revision, the one a merged Amendment starts included.
- The Work item of Code for a changed Contract starts only where the copy on `main` still
  differs once the Target's queue is free. It is then the next in that queue, before the next
  story.
- This replaces "The Code Agent of that Target updates the copy of the Contract and the code
  together": the adapter updates the copy, the Agent the code.

**2026-12-06, from the consistency review, on the branch of an Amendment.** Decided with the
developer, and ADR-0016 amended:

- The branch is `aidlc/amend/<stage>/<id>-<n>`, where `<stage>` is the Stage that owns the
  Artifact. `aidlc/amend/<id>-<n>` could not tell an epic from its design proposal, which
  takes the epic's identifier ("Artifact layout, ownership and traceability").
- A design proposal is amended by the Agent `design`. The list of Agents had no line for it.
- The identifier of a Contract is the identifier of the Target that provides it. It is the
  `<id>` of the Contract's Amendment, under `architecture`, and the `<contract-id>` of
  `aidlc/code/<target>/<contract-id>-<n>`.

## Answer

A gap found downstream is corrected upstream, and the Agent that finds it starts the
correction. The person decides only with the review gestures the Gate already uses. The
functional specification stays frozen for the whole Run. Decided with the developer on
2026-12-06; nothing here was run. New ADR-0016, which amends ADR-0011. The glossary gains
**Gap**, **Amendment** and **Clarification**, and changes **Revision** and **Work item**.

**Scope of release 1**

- In: gap reports of both kinds (a gap in the specification or in an approved Artifact, and a
  Code stage that needs a catalog entry outside `reuses`), and the Amendment of an approved
  Artifact, which is how an earlier Gate is passed again. A Contract that proves wrong goes
  the same way.
- Cut, each with a line in the [register of cuts](../cuts.md):
  - a specification that changes during a Run;
  - a Target added after its stories exist;
  - redoing approved Artifacts downstream of an Amendment automatically.

**Gap or Open question**

- An Agent that finds something upstream it cannot follow never stops and never fixes it in
  place (ADR-0005). It makes a marked assumption and goes on.
- A **minor ambiguity** stays an Open question, as "Reviewer experience on GitHub" has it:
  the reviewer approves, which accepts it, or answers it with a line comment.
- A **contradiction or a hole that prevents doing the right thing** is a **Gap**. It is listed
  first among the Open questions, under the heading "Gap upstream", and says:
  - the identifier of the upstream Artifact, rule or catalog entry;
  - what is missing or contradicts what;
  - what the Agent assumed meanwhile;
  - the correction it proposes.
- The section's headings are fixed by the template, so the workflow reads the identifiers
  from the pull request body. There is no separate file in the repository.
- A reviewer who sees a Gap the Agent did not report, or who judges an Open question to be
  one, uses "Request changes" with a line of text. The Revision reports it as a Gap if the
  problem is upstream.

**The Amendment**

- Every Gap starts an Amendment, with no gesture: a Work item whose subject is the approved
  Artifact, proposed by the Agent of the Stage that owns it (`stories` for a story,
  `architecture` for a decision or a Contract, `planning` for an epic).
- Branch `aidlc/amend/<id>-<n>`, where `n` counts the Amendments of that Artifact. It is the
  identity and the claim, as for every Work item (ADR-0011).
- One open Amendment per Artifact. Its Agent takes every Gap on that Artifact that is open
  when it starts. A Gap raised while it is open waits for the next one.
- Its pull request body links every pull request whose Gap it answers, and lists the other
  Artifacts and open pull requests that cite the amended one. A script computes that list
  from the identifiers in front matter; the Agent does not write it.
- It passes the Gate of the amended Artifact's owners. They learn of it from the review
  request that code owners already make, or from the Review issue in Jira for a Role decided
  there. These pull requests are never drafts, so the request is made at once. Nothing else
  tells the upstream owners, and nothing else is needed.
- The owners decide with native gestures:
  - **Approve**, then merge: the correction is in;
  - **Request changes**: a Revision of the Amendment;
  - **close the pull request**: the Gap is not corrected upstream and the downstream
    assumption stands. A Gap whose Amendment was closed is answered and never starts another.
- An Amendment's Agent may find a Gap further upstream. It goes the same way.
- The manual dispatch of the stub stays as recovery, as ADR-0011 has it.

**Who starts what** (ADR-0016)

- The pull request carrying a Gap is published by the App, and events made by the App wake
  nothing (ADR-0007). So the run that publishes a pull request evaluates "next work" once more
  before it ends. Any other evaluation also finds a Gap with no Amendment and starts it.
- When an Amendment is merged, the push to `main` evaluates "next work". It starts a Revision
  of every pull request the Amendment links that is still open and whose last commit is
  older than the merge. The Revision reads the amended Artifact from `main`, counts toward
  `revision_limit`, and costs that pull request its First-pass approval.
- While an Amendment is open, "next work" starts no new Work item that depends on the
  Artifact being amended. Work items already open are not stopped: they wait for their
  reviewer.

**A Contract that proves wrong**

- It is corrected by an Amendment of the Architecture Work item that holds it.
- The amended Contract reaches each Target as a **Work item of Code**: branch
  `aidlc/code/<target>/<contract-id>-<n>`. The Code Agent of that Target updates the copy of
  the Contract and the code together. The pull request stays a draft until its checks are green
  and passes the Tech Lead's Gate. "Next work" starts it when the approved Contract differs
  from the Target's copy.
- This replaces "a pull request opened by the automation" in "Artifact layout, ownership and
  traceability": a copy alone would turn the conformance check red on code already merged.

**A catalog entry outside `reuses`**

No special case. The Gap starts an Amendment of the architecture decision that names the
Target. It adds the entry to `reuses` and changes its outcome in the Catalog consultation.
After its merge, the Revision of the code sees that entry's `integration.md`.

**A gap in the specification**

- The specification and its index do not change during a Run.
- The answer goes into the Artifact closest to the gap, the epic or the story, through an
  Amendment. That Artifact gains a **Clarifications** section, with one entry per answer: the
  rule or section cited (`DEP-BR-045`), the question, the answer, and the link to the pull
  request that decided it. Later Stages read it as part of the Artifact.
- The run report ("Measuring the success criteria") counts Gaps, Amendments and
  Clarifications per kind of Artifact, with no target.

**Cut for speed** (also in the [register of cuts](../cuts.md))

| Cut | To take it up again |
| --- | --- |
| A specification that changes during a Run | An Amendment of the Plan whose Gap is the specification's diff, with the regenerated index; the Amendments downstream follow from the list of citing Artifacts. |
| A Target added after its stories exist | The event after provisioning (already cut in "Stage orchestration"), and an Amendment of each story that gains Tasks on the new Target. |
| Approved Artifacts redone automatically after an Amendment | "Next work" starts an Amendment of every approved Artifact in the list of citing Artifacts, instead of leaving it to a person. |

**Unverified**

- An evaluation of "next work" at the end of the run that publishes a pull request, starting
  an agent job in another repository in the same run.
- Reading the Gaps reliably from a pull request body written by an Agent. A reviewer can edit
  the body, which is accepted: the reviewer can also close the pull request.

**Left to other tickets**

- Tests of the new rules of "next work" (Gaps, Amendments, the Revision after a merged
  Amendment, the Contract propagation) and of the script that lists citing Artifacts: "How the
  product itself is tested".

**Portability:** nothing here depends on the environment. With different people in each Role,
the review request of an Amendment reaches the real owner of the upstream Artifact instead of
the developer, and a closed Amendment is a real disagreement between Roles, settled outside
the product. On `gh-aw` the Amendment is one more branch pattern in `allowed-branches`, and
the evaluation at the end of a run is a plain Actions job, unchanged.
