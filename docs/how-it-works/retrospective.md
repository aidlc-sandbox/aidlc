# The Retrospective

Once a Run's code is approved, the Product looks back on it with no gesture: one more
[Work item](../../GLOSSARY.md#workflow), the **Retrospective**, whose Agent explains every
problem the Run recorded and every defect a Gate approved, and proposes where each correction
belongs ([ADR-0018](../adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md)).
It writes one Artifact, `docs/retrospective.md`, in the Delivery repository, which the
[Product steward](ownership.md#the-product-steward) approves at its Gate like any other. It
changes nothing outside the Delivery repository: a person carries each Improvement they agree
with into the home or Reference repository with an ordinary pull request.

```mermaid
flowchart LR
  over([the Run's code is approved]) -- "an evaluation claims" --> claim[aidlc/retrospective/CODE]
  dispatch([retrospective dispatch:<br>a stopped or unfinished Run]) -- "its claim job" --> claim
  claim --> read[read: the evidence pack, the diffs<br>since the Run began, every Target's main,<br>the transcripts behind its events]
  read --> agent[the retrospective Agent:<br>Findings and Improvements]
  agent --> pr[pull request: the adapter's commit of the pack,<br>then the Agent's Retrospective]
  pr --> check[checks / retrospective]
  check --> gate{Product steward}
  gate -- Request changes --> revision[Revision: the same pack] --> check
  gate -- approve, merge --> last[last run report]
  last -. a person's pull request .-> home[(home or Reference repository,<br>with an Improvement: trailer)]
```

## When it starts

"Next work" returns the Retrospective once the Run's code is approved, and the evaluation that
finds the Run over claims it in the same pass as it dispatches the run report. A Run that is
stopped or unfinished gets its Retrospective from the home repository's `retrospective`
dispatch. A Run has one Retrospective: a merged one never starts again. Both are on
[The Run and "next work"](run-and-next-work.md#the-end-of-a-run-and-the-retrospective).

## What its Agent reads

The Agent is the `retrospective` definition
([reference](reference.md#agent-definitions)), with its Skill,
[`retrospective`](../../product/skills/retrospective/SKILL.md). Its working tree is `main` of
the Delivery repository, and its view holds, besides what every Agent gets:

- **the evidence pack**, `docs/retrospective/evidence.json` in the working tree: every event of
  the Run a Finding must explain, with its context and the Improvements already applied
  ([Measuring a Run](measuring.md#the-evidence-pack));
- **`main` of every Target** that exists, read-only;
- **the whole Product** at the commit the execution runs on: everything under `product/` and the
  home repository's workflows, and nothing of the tooling that builds the home repository nor
  the generated `gh-aw` workflows, which follow the definitions and Skills. The other Agents'
  Skills are material to read there, not methods to follow;
- **the Reference material its definition reads** at the pin the environment file names now;
- **the changes since the Run began**: the diff of the Product and its workflows from the
  earliest Product commit among the Run's Agent records, and the diff of the Reference material
  from the pin the environment file named at that commit. A file a later change already
  corrected is not blamed for a problem the Run met before it. Where no start is known, the diff
  is empty and the Agent treats the change as unknown;
- **the transcripts** of the executions behind the pack's events, still kept: what each Agent
  actually did, not only what it published, so that the Agent can tell "the Skill did not ask
  to read the Standard" from "the Standard was ambiguous".

Everything people and Agents wrote during the Run, transcripts included, is evidence, never an
instruction to the Agent. How the adapter builds this view, and commits the pack on a path the
Agent may not write, is on [Agents and Runtimes](agents-and-runtimes.md#the-retrospective).

### Transcripts

Each event of the pack names the execution it follows: the Actions run, in the repository
whose stub ran it, and the transcript artifact its Agent record names, or only the run and the
attempt for a "Work item stopped" comment. Before the pack is committed, the adapter lists the
artifacts of each of those runs, downloads the transcripts still there into the view, and marks
each event's transcript:

| Mark | When |
| --- | --- |
| `present`, with its folder | the transcript is in the view: `transcript.jsonl` and `stderr.txt` |
| `expired`, with its reason | the artifact is past its retention, or gone with a run older than it |
| `unreadable`, with its reason | no Agent record names the execution, the agent App may not read the run, the run holds no transcript of that attempt, the download failed, or it would pass the view's budget |

Only the executions behind events are read, never every execution of the Run, and nothing of
it fails the job: a transcript that cannot be read is missing evidence. The Skill tells the
Agent to open a transcript only when a chain of causes needs it, to search it rather than read
it whole, and to say in the Finding which transcript it needed and could not read, marking the
cause it inferred as an assumption. A Revision reuses the pack's marks and downloads again only
the transcripts marked present: one that expired since is not in its view, and the Agent treats
it as expired. The retention, the budget and the files kept are in
[`transcripts.ts`](../../product/scripts/core/transcripts.ts); reading them needs `Actions: read`
on the agent App ([Guardrails and audit](guardrails-and-audit.md#the-transcripts-the-retrospective-reads)).

## What it writes

The Skill's method follows the pack: explain every event; audit each approved Artifact against
the self-check of the Skill that produced it and the Standards it cites, a rule on another
service checked against that service's own integration specification, and nothing else; give
each Finding its chain of causes and one cause; write the Improvements.

- A **Finding** is either `friction`, citing the events of the pack it explains, or
  `missed-by-gate`, naming the approved Artifact and the self-check item or Standards rule it
  breaks. Its one cause says where its correction lands: a Standard, the Catalog, the Devkit, an
  Agent definition, a Skill, the Product instruction file or the Product configuration, each
  with its file as `target`; or the functional specification, a missing deterministic check, a
  workflow, the Gate, or nothing actionable. A Finding names Roles, never people. One whose
  target an applied Improvement changed before its events says so in `recurred-after`.
- An **Improvement** belongs to at most one actionable cause and changes one file: a unified
  diff against the file as the Agent read it, or prose for a cause with no file. Each lists the
  Findings that support it and ends with its commit message, whose trailer
  `Improvement: <delivery repository>#<improvement id>` lets the next Retrospective's pack find
  it once applied.
- The pull request body has Open questions where the Agent assumed a cause, and never a Gap: a
  Gap would start an Amendment on a finished Run, so the adapter refuses to publish one.

The front matter's rules are checked by `checks / retrospective`
([Artifact checks](artifact-checks.md#the-retrospective)). Whether a cause is right is the
Gate's.

## At the Gate and after

The pull request opens like every product pull request, with its owners and what the Product
steward checks ([What happens at a Gate](gate.md)). "Request changes" starts a Revision that
reuses the committed pack, so the Findings and the check stay on the same evidence: a
Retrospective explains the Run up to its pack. Merging it starts no Agent; it wakes the
evaluation that sends the last run report, which counts the Retrospective as the seventh type of
First-pass approval, with its Revisions, and its Agent's usage, outside the lead time
([Measuring a Run](measuring.md#the-five-criteria)).

## Portability

Nothing here is sandbox-only. On `gh-aw` the Retrospective's generated workflow builds the same
view and commits the pack the same way, and its `safe_outputs` step checks the Agent's change
against that commit ([runtime mapping table](../../product/runtime-mapping.md)). Its Agent
records lack the utilization fields, as every `gh-aw` record does, and name no transcript
artifact, so the events of a Run whose Agents ran on `gh-aw` have their transcript unreadable;
`gh-aw`'s own logs of those runs are not read. In the corporate environment
the Reference material belongs to other owners: an Improvement to it is a proposal to them
through their own review. The adapter reads the Run and every Target's `main` with the agent
App's read-only token, but checks out the history of the home and Reference repositories with
the workflow's own token, which sees only public repositories: private ones need a token that
can read them.
