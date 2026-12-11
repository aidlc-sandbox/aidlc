# Gaps and Amendments

A Stage writes only its own Artifacts, so an Agent that finds an approved Artifact wrong, or the
functional specification silent or contradictory, cannot fix it. It reports a
[Gap](../../GLOSSARY.md#workflow) in its pull request instead, and the Gap starts an
[Amendment](../../GLOSSARY.md#workflow) with no gesture by anyone: a Work item of the Stage that
owns the Artifact, which passes that Artifact's Gate again. Its owners learn of it from the
review request, and decide with their usual gestures
([ADR-0016](../adr/0016-a-gap-found-downstream-is-corrected-upstream-by-an-amendment.md)).

## Reporting a Gap

The Agent writes each Gap first among the Open questions of its body, under a fixed heading that
names one approved Artifact by its kind and identifier:
`### Gap upstream · <Kind> <identifier>: <what is wrong>`. Under it come what the Agent assumed,
the correction it proposes, and a link to the line where it marked the assumption. The
[Product instruction file](../../product/AGENTS.md) gives the kinds and the rules: a gap in the
specification names the epic or story closest to it, a Catalog entry needed outside the approved
`reuses` is a Gap on the decision that should reuse it, and what only a team outside the Run can
change is an Open question, not a Gap.

The workflow reads the heading, never the prose under it
([`gaps.ts`](../../product/scripts/core/gaps.ts)). The kind says which Stage owns the Artifact,
since a design proposal shares its epic's identifier and a Contract is named by the Target that
provides it. A heading in any other form starts nothing, and the adapter says so on the pull
request in a callout of its own, naming each such heading: a reviewer can request changes to
have it written again, or answer it in the review.

## What starts an Amendment

"Next work" ([The Run and "next work"](run-and-next-work.md)) reads the Gaps of every open
product pull request of the Run, in the Delivery repository and in every Target. It starts an
Amendment of an Artifact when:

- an open pull request reports a Gap on it;
- the Artifact is on `main`: one still under review is corrected by its own Revision;
- no Amendment of it is open; and
- no earlier Amendment of it answered that pull request, whether it was merged or closed.

One Amendment takes every open Gap on its Artifact, from every pull request that reports one.
Its branch is `aidlc/amend/<owning Stage>/<identifier>-<n>`; a closed one ends its Work item, and
the next Amendment of the same Artifact takes the next number. While it is open, nothing that
depends on the Artifact starts: the module header of
[`next-work.ts`](../../product/scripts/core/next-work.ts) says what depends on what.

## The Amendment's run

The evaluation claims the branch and calls the adapter with the Stage `amend`, the subject
`<owning Stage>/<identifier>-<n>` and the pull requests whose Gaps it takes
([Agents and Runtimes](agents-and-runtimes.md#an-amendment)):

1. The Agent of the owning Stage runs, with its own definition, on `main` of the Delivery
   repository. Its view holds what its Stage reads, plus `gaps.md`: each Gap quoted from the
   body of the pull request that reported it.
2. It corrects only that Artifact and keeps every identifier. A gap in the specification is
   answered as a **Clarification**, at the end of the epic or story: the cited rule, the
   question, the answer, the pull request that asked and the Amendment's branch. The
   specification stays frozen for the Run. The templates of
   [epics](../../product/skills/plan-and-epics/templates/epic.md) and
   [stories](../../product/skills/story-with-tasks/templates/story.md) give the form.
3. Its body adds a "Gaps answered" table: each Gap, the pull request that asked, what was done
   and where. An Agent that finds the Artifact right changes nothing and says why; the pull
   request still opens, with an empty commit.
4. The adapter adds the Amendment's **reach**, computed by a script
   ([`citing.ts`](../../product/scripts/core/citing.ts)): the pull requests it answers, the
   approved Artifacts that cite the amended one, and the open pull requests that cite it. They
   are listed so that the owners can judge the change, and none of them is redone. A hidden
   marker carries the pull requests it answers, for "next work".
5. The pull request opens like any other, and the generated CODEOWNERS asks its owners for
   their review ([Who approves what](ownership.md)). When no file changed, CODEOWNERS asks
   nobody, so the App asks the teams of the Roles that own the Artifact.

## Deciding an Amendment

| Gesture of the owners | What happens |
| --- | --- |
| **Request changes** | A Revision of the Amendment, as for any pull request ([What happens at a Gate](gate.md#a-revision)) |
| **Approve** and merge | The push to `main` wakes an evaluation, which starts a Revision of each pull request the Amendment answers that is still open, whose last commit is older than the merge, that is not stopped and that waits for no other open Amendment it asked for; at `revision_limit` none runs |
| **Close** | The correction is refused: each assumption the Gaps state stands, and the Gaps count as answered. The close wakes an evaluation, which starts what waited on the Artifact |

A Revision after an Amendment merged into `main` is started by the evaluation, not by a review;
one merged into another base passed no Gate and starts none
([Run and next work](run-and-next-work.md)). It waits in
the same queue as the Revisions of its pull request, and its `read` job checks again that the
pull request's last commit is older than the merge, so that two evaluations that find it run
the Agent once. Every Revision reads the Amendments merged into `main` that answer its pull request, so one
started by a review answers them too. The Agent receives each Amendment with its id (`A1`, `A2`, ...) and the change it
made, brings its work in line, and marks the Gap answered in its body. It replies with one table
per Amendment, as for a review, and the Revision counts towards `revision_limit`
([reference](reference.md)). A Code pull request also gets the Target's copies of a changed
Contract at that Revision, as every Code job does.

An Amendment of a Contract also reaches the Targets whose code is already on `main`: where a
Target's copy still differs after the merge, "next work" starts Code for the changed Contract
there, once no code pull request is open on it
([Agents and Runtimes](agents-and-runtimes.md#code-for-a-changed-contract)).

```mermaid
sequenceDiagram
  participant Down as Downstream pull request
  participant Eval as Evaluation (advance)
  participant Adapter as Adapter, owning Stage's Agent
  participant Amend as Amendment pull request
  actor Owners as Owners of the Artifact
  participant Main as main of the Delivery repository
  Down->>Down: the Agent reports "Gap upstream · Kind identifier" in its body
  Note over Down,Eval: the run that published evaluates once more
  Eval->>Down: read the Gaps of every open pull request of the Run
  Eval->>Eval: Artifact on main, no open Amendment, Gap not answered yet
  Eval->>Main: claim aidlc/amend/STAGE/ID-N
  Eval->>Adapter: stage amend, and the pull requests it answers
  Adapter->>Down: read job: the Gap sections, the Run's open pull requests
  Adapter->>Adapter: the Agent corrects the Artifact
  Adapter->>Amend: open it, with what it answers and what cites the Artifact
  Amend->>Owners: CODEOWNERS ask for their review
  alt approved and merged
    Owners->>Main: merge
    Main->>Eval: the push wakes an evaluation
    Eval->>Adapter: a Revision of each open pull request it answers, older than the merge, not stopped
    Adapter->>Down: the Agent brings its work in line, marks the Gap answered, replies under A1
  else closed
    Owners->>Amend: close
    Note over Down: the Gap counts as answered, and its assumption stands
  end
```

## Known limits

- A pull request that an Amendment answered starts no second Amendment of the same Artifact,
  even for a new Gap its Agent writes later. A reviewer asks for that one by hand.
- A Gap on an Artifact that is not on `main` starts nothing, and only the reviewer of its pull
  request sees it.
- A queue holds only inside one repository's Actions. Two Revisions of one pull request started
  from two repositories, an evaluation in the Delivery repository and a review in a Target, can
  run at once: the one that pushes second ends without publishing when the first answered all
  it read, and stops its Work item otherwise.
- A Clarification links the pull request that asked and names the Amendment's branch, since the
  Amendment's pull request does not exist yet while its Agent writes.
- A close wakes an evaluation only when the operator closes, as for a merge; otherwise the next
  event or a dispatch finds the work.
- A changed specification starting Amendments downstream is not built (ADR-0016).

## Portability

Gaps, Amendments and their Revisions are read from pull request bodies and branches, so they move
unchanged to GitHub Enterprise Cloud and to the `gh-aw` adapter, which receives the same Stage,
subject and pull requests from the evaluation
([ADR-0013](../adr/0013-release-1-builds-both-runtime-adapters.md)). One case differs there: an
Amendment that changes nothing opens no pull request on `gh-aw`
([Agents and Runtimes](agents-and-runtimes.md#how-the-gh-aw-adapter-runs-an-agent)). The `read` job's
read-only token for the organization reads private repositories as it reads public ones. In the
corporate environment the owners of an amended Artifact may sit in Jira: their decision on the
Amendment reaches it as a Proxy reviewer's review, like any other Gate.
