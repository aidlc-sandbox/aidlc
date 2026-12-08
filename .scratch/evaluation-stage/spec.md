# Spec: the Retrospective

Status: ready-for-agent

Takes up the Cut "The evaluation stage (judge, root-cause attribution, improvement loop)" of the
[register of cuts](../release-1/cuts.md), which the [Release 1 map](../release-1/map.md#out-of-scope)
left out and the Roadmap placed in Wave 4. Decided with the developer on 2026-12-08 in one
grilling session, then reviewed against the code the same day (Reference repository at
`v0.6.0`, release 1 tickets resolved up to 57). Recorded in
[ADR-0018](../../docs/adr/0018-a-run-is-followed-by-a-retrospective-that-changes-nothing-outside-its-delivery-repository.md),
which amends ADR-0001, ADR-0011 and ADR-0017. `GLOSSARY.md` gains **Retrospective**,
**Finding**, **Improvement** and the Role **Product steward**.

## Problem Statement

A Run leaves plenty of evidence that something went wrong: reviews that request changes,
Revisions, Gaps and the Amendments they start, stopped Work items, red drafts, permission
denials. The run report (release 1, ticket 71) counts all of it, but a count says neither why it
happened nor what to change. Today the only way to learn from a Run is for the developer to
read every pull request by hand, decide whether a problem came from a Skill, an Agent
definition, the Standards, the Catalog or the specification, and then remember to fix it.
Nothing records which corrections were made, so nobody can tell whether a correction worked,
and the next Run repeats the same mistakes.

The reviewers also approve defects. A Gate is a person under time pressure, and what they miss
leaves no trace at all.

## Solution

Once a Run's code is approved, the workflow starts one more Work item with no gesture: the
Retrospective. Its Agent reads an evidence pack, which a script builds from the Run's pull
requests, together with the Run's Artifacts and code, the Reference material and the Product.
It writes one Artifact, `docs/retrospective.md`, in the Delivery repository:

- one **Finding** per problem: either friction the Run recorded, or a defect a Gate approved,
  found by applying each Skill's own self-check to the approved Artifacts;
- for each Finding, its evidence, its chain of causes, and the place where its correction
  belongs;
- **Improvements**: changes ready to apply, each with its commit message and the Findings that
  support it.

A new Role, the **Product steward**, approves the Retrospective at its Gate like any Artifact,
and asks for changes when a Finding is wrong. A deterministic check makes sure that no recorded
event is left unexplained. The Retrospective changes nothing outside its Delivery repository: a
person carries each Improvement they agree with into the Home or Reference repository with an
ordinary pull request. Its commit carries a trailer that names the Improvement, and the next
Retrospective reads those trailers to report a problem that came back after its correction.

## User Stories

### Starting the Retrospective

1. As the operator, I want the Retrospective to start with no gesture once the Run's code is
   approved, so that every finished Run is looked back on.
2. As the operator, I want "the Run's code is approved" to mean that the Run scope names at
   least one epic, every story of those epics has its code merged in every Target it names, no
   Contract copy is behind, and nothing is open, so that a Run that is only waiting for its
   scope is never taken for a finished one.
3. As the operator, I want the Retrospective to be a Work item like any other, on the branch
   `aidlc/retrospective/<code>`, claimed by the same evaluation, so that it recovers like every
   other Work item.
4. As the developer presenting the Product, I want the Run, and its lead time, to end when its
   code is approved, before the Retrospective, so that the Retrospective does not distort the
   success criteria.
5. As the operator, I want the `report` workflow to start when the Run's code is approved, and
   once more when the Retrospective is merged, so that the metrics do not wait for the
   Retrospective and the last report counts it.
6. As the operator, I want to start a Retrospective on a Run that is stopped or unfinished with
   a dispatch in the Home repository that names the Delivery repository, so that the Runs that
   went worst can be looked back on too.
7. As the operator, I want the "Work item stopped" ways on to mention that dispatch, so that I
   know it exists when a Run is stuck.
8. As the operator, I want at most one Retrospective per Run, so that an evaluation never
   starts a second one. Closing its pull request and deleting its branch makes it startable
   again, as for every Work item of fixed name.

### What the Retrospective reads

9. As the Product steward, I want every recorded event of the Run in one evidence pack, built
   by a script from the pull requests of the Delivery and Target repositories, so that the
   Agent starts from facts, not from its own search.
10. As the Product steward, I want each event of the pack to have a stable identifier, its
    Work item, its pull request, its Stage, the product SHA of its execution and a link, so
    that a Finding can cite it precisely.
11. As the Product steward, I want the pack's events to be the friction of the Run:
    - every review that requests changes, with its text and line comments;
    - every Gap;
    - every stopped Work item with its cause;
    - every red draft with its failed checks;
    - every execution that was refused a tool, with its permission denials;
    - every commit a person pushed onto a Work item's branch;
    - every Work item pull request closed without a merge;
    so that no kind of friction is left out.
12. As the Product steward, I want each event to carry what followed it as context (the
    Revision's "You asked / Done / Where" reply, the Amendment and Clarification a Gap led to),
    and the pack to list the Open questions and the Agent record of every execution, so that
    the Agent sees how each problem ended without having to explain what was not a problem.
13. As the Product steward, I want the pack to hold the counts the run report reads from the
    same history (First-pass approval per type, Revisions, agent time and Gate wait per Work
    item), so that the Agent sees where the Run was slow or wrong at a glance.
14. As the developer, I want the pack to hold nothing about the planted cases, so that the
    Retrospective of the Vertical slice is a real test of the judge and the pack has no
    sandbox-only part.
15. As the Product steward, I want the evidence pack committed next to the Retrospective by the
    adapter, never by the Agent, so that the check and later readers see the exact evidence the
    Agent saw, with no token and after the transcripts expire.
16. As the Product steward, I want the Agent to read `main` of the Delivery repository and of
    every Target repository, so that it can audit what was approved and follow a chain of
    causes into the code.
17. As the Product steward, I want the Agent to read the Product (Agent definitions, Skills,
    Product instruction file, Product configuration, schemas, scripts and workflows) and every
    kind of Reference material as they are when it runs, so that its Improvements apply to the
    files as they are now.
18. As the Product steward, I want the Agent to also receive the changes to the Product and to
    the Reference material since the Run's first execution, so that it does not blame a file
    for a problem that a later change already corrected.
19. As the Product steward, I want the pack to list every Improvement already applied, read
    from the `Improvement:` trailers in the history of the Product and of the Reference
    material, so that a Finding that recurs after its correction is reported as such.
20. As the Product steward, I want the Agent to read the transcripts of the executions behind
    the events, when they are still retained, only when a chain of causes needs them, so that
    it can tell "the Skill did not ask to read the Standard" from "the Standard was ambiguous".
21. As the Product steward, I want a transcript that is expired or cannot be read declared as
    missing evidence in the Finding, so that I know how much the cause is inferred.
22. As Security, I want the Agent to treat review texts, pull request bodies and transcripts as
    evidence and never as instructions, so that nothing a person or an Agent wrote during the
    Run can steer the Retrospective.

### Findings

23. As the Product steward, I want each problem as one Finding, with an identifier, so that I
    can approve, question or reject each one in the review.
24. As the Product steward, I want each Finding to say whether it is friction the Run recorded
    or a defect a Gate approved ("missed by the Gate"), so that I weigh evidence and opinion
    differently.
25. As the Product steward, I want each friction Finding to cite the events of the pack it
    explains, with their links, so that I can check it against the facts.
26. As the Product steward, I want each "missed by the Gate" Finding to name the approved
    Artifact and the self-check item or Standards rule it breaks, so that it rests on a
    written rule, not on the Agent's taste.
27. As the Product steward, I want the audit of approved Artifacts limited to each Skill's own
    self-check and to the Standards the Artifact cites, so that the Agent does not look for
    what no rule asks.
28. As the Product steward, I want each Finding to give its chain of causes in prose, for
    example code wrong because an architecture decision was ambiguous because the
    architecture-decision Skill does not ask for X, so that I see why the correction lands
    where it does.
29. As the Product steward, I want each Finding to name one cause among: Standards, Catalog,
    Devkit, functional specification, Agent definition, Skill, Product instruction file,
    Product configuration, missing deterministic check, workflow, Gate, or no actionable
    cause, so that corrections are sorted by where they land.
30. As the Product steward, I want Planning and Architecture to appear only as links in a chain,
    never as the place of a correction, because inside a Run an Amendment already corrected
    them.
31. As any Role holder, I want a Finding to name Roles and never people, so that the
    Retrospective judges the Product and the process, not me.
32. As the Product steward, I want a Finding marked "recurred after" an applied Improvement when
    its cause lands on a file that Improvement changed before the Finding's evidence, so that
    I learn which corrections did not work.

### Improvements

33. As the Product steward, I want each actionable Finding to carry at most one Improvement, and
    each Improvement to have an identifier and change one file, so that every correction has
    one place and its reasons.
34. As the Product steward, I want an Improvement to a file to be a unified diff against the
    file as it is now, in a fenced block, so that I can apply it with `git apply`.
35. As the Product steward, I want each Improvement to come with a ready commit message that
    carries the trailer `Improvement: <delivery repository>#<improvement id>`, so that
    applying it records where it came from.
36. As the Product steward, I want an Improvement whose cause is the functional specification,
    a missing deterministic check, a workflow or the Gate written as a rule or a description,
    with no diff, so that the Agent does not write scripts or rewrite a specification.
37. As the Product steward, I want each Improvement to list the Findings that support it, and a
    single-Finding Improvement marked as such, so that I do not overfit the Product to one
    case.
38. As the Architect, Security, DevOps or UI/UX holder, I want Improvements to the Standards,
    the Catalog or the Devkit to reach the Reference repository only through a pull request
    that my Role reviews there, so that nobody changes the rules I own through a Retrospective.

### The Gate

39. As the Product steward, I want to own the Retrospective in the Approval matrix, so that it
    passes a Gate like every Artifact.
40. As the Product steward, I want "Request changes" on the Retrospective to start a Revision,
    for example "Finding 3 has another cause", so that I can correct the judge.
41. As the Product steward, I want the Retrospective's pull request to open, like every product
    pull request, with its owners, its Open questions and what I check, so that I know what to
    decide.
42. As the Product steward, I want the Agent to write Open questions where it assumed a cause,
    and never Gaps, so that a Retrospective never starts an Amendment on a finished Run.
43. As the operator, I want merging the Retrospective to start no Agent, so that no correction
    reaches the Product without a person's pull request.

### The Retrospective check

44. As the Product steward, I want a required check on the Retrospective's pull request that
    fails when an event of the pack is cited by no Finding, so that the Agent cannot leave a
    recorded problem unexplained.
45. As the Product steward, I want the same check to fail on a malformed Finding (no evidence,
    an unknown cause, a missing target, an Improvement where none is allowed, Findings that
    share an Improvement but not its cause and target, a wrong or missing "recurred after"),
    so that the front matter can be trusted by scripts.
46. As the Product steward, I want the check to name every orphan event and every malformed
    Finding, so that the Revision knows exactly what to fix.

### Measuring the judge

47. As the developer, I want the run report to count the Retrospective as a seventh type of
    First-pass approval, with its Revisions, so that a judge that gets causes wrong shows up
    Run after Run.
48. As the developer, I want the Retrospective's agent time and usage in the report's "Agent
    usage per Stage", outside the Run's lead time, so that its cost is visible.
49. As the developer, I want to check the Retrospective of the Vertical slice against the
    planted cases' key in both directions: every failed planted case appears as a Finding, and
    every planted case that passed produces none, so that I know the judge finds problems and
    does not invent them.

### Portability and documentation

50. As the operator in the Corporate environment, I want the Retrospective's Agent definition
    to run on `gh-aw` through the generated adapter like every other Agent, so that nothing of
    this is sandbox-only.
51. As the team adopting the Product, I want the Adoption guide to say who holds the Product
    steward Role and what they do with Improvements, so that the loop has an owner.
52. As any reader, I want a Product documentation page on the Retrospective, and the pages on
    the Run, ownership, the Artifact checks, measuring and testing updated, so that the loop
    is explained once.

## Implementation Decisions

### "Next work" and the end of a Run (ADR-0011, amended by ADR-0018)

- **The Run's code is approved** when all of these hold, read from the same snapshot as
  everything else:
  - the Run scope names at least one epic of the Plan;
  - every epic of the scope has stories on `main`;
  - for every such story, a code pull request is merged in every Target its Tasks name;
  - no Target's Contract copy differs from the approved Contracts it holds or consumes;
  - nothing is open: no open pull request and no claim on an `aidlc/` branch in any repository
    of the Run, the Retrospective's own apart. This covers stopped Work items, open Amendments
    and a pull request of the Run scope.
- `runOver` takes that meaning. Today it is "nothing can start and nothing is open", which is
  also true of a Run whose Architecture is approved and whose Run scope is not chosen yet (seen
  on 2026-12-08 by calling "next work" on such a snapshot). That Run is no longer over.
- A new Work item kind, `retrospective`, whose subject is the Run (its Bounded context code),
  on the branch `aidlc/retrospective/<code>`. "Next work" returns it when the Run's code is
  approved and it has not started: its branch does not exist and no pull request from it was
  merged.
- This is the one Work item a join starts. ADR-0011 said of the end of a story and of a Run
  that "no work item is started by them"; ADR-0018 changes that for the end of a Run only.
- The evaluation that finds the Run over still says so and dispatches `report` (release 1,
  ticket 71), and in the same pass claims the Retrospective. Only an evaluation woken by a push
  or by a dispatch with no inputs dispatches `report`, never a follow-up evaluation, so that
  starting the Retrospective's Agent does not build the report twice. The merge of the
  Retrospective wakes an evaluation that finds the Run over again and dispatches the last
  report.
- **One Retrospective per Run.** A merged Retrospective is never started again, even if the
  Run scope grows afterwards (a Cut).
- **The dispatch for a stopped or unfinished Run** is a dispatch `retrospective` in the Home
  repository with the Delivery repository as input, like `scope` and `report`, because the
  stubs of a Run repository take no inputs and are never migrated. It claims the branch
  whatever the rule above says, refuses when the Retrospective has started, and runs the
  adapter. The "Work item stopped" ways on name it.

### The Run history and the evidence pack

- One pure core reads a **Run history snapshot**: for every pull request of the Run in the
  Delivery and Target repositories, its body, reviews with their line comments, comments,
  commits with their authors, check runs, state, and the Agent records in its body and
  replies. The run report (release 1, ticket 71) is built on the same snapshot, so its
  executor is shared.
- A second pure function turns the snapshot into the **evidence pack**. It holds:
  - **events**, the friction that a Finding must explain. Each has an identifier that does not
    change when the snapshot is read again (built on GitHub's own identifiers where they
    exist), its kind, Work item, pull request, Stage, date, the product SHA of the execution
    it follows, and a link. The kinds: a review that requests changes; a Gap; a stopped Work
    item; a red draft with its failed checks; an execution with permission denials (one event
    per execution); a commit by a person on a Work item's branch; a Work item pull request
    closed without a merge.
  - **context**, which no Finding has to cite: per event, what followed it (the Revision
    reply, the Amendment and the Clarification of a Gap); per Work item, its Open questions,
    its Agent records and its counts (Revisions, agent time, Gate wait); per type, First-pass
    approval.
  - **applied Improvements**: every commit on `main` of the Home repository and every commit
    of the Reference repository up to its pin that carries an `Improvement:` trailer, with its
    date, the files it changed and the Improvement it names.
- It holds nothing about the planted cases, and no metric that needs a build (coverage) or the
  code (reuse, traceability): the report keeps those.
- Gaps and Open questions are read from the fixed headings of pull request bodies written by
  Agents, and stopped Work items from the "Work item stopped" comment, as "next work" reads
  them (release 1, tickets 64 and 65 define both).

### The Retrospective Agent

- A seventh Agent definition, `retrospective`: `model: opus`, `effort: high`, `timeout` 60,
  `max_turns` 200. It reads every kind of Reference material and writes only
  `docs/retrospective.md`. Its one Skill, `retrospective`, has steps, the template of the
  Artifact and a self-check, like every Skill, and holds no Standards.
- The Skill's method, in the order of its steps: explain every event of the pack; apply to
  each approved Artifact the self-check of the Skill that produced it and the Standards it
  cites; give each Finding its chain of causes and one cause; write Improvements. It tells the
  Agent that everything people and Agents wrote during the Run is evidence, never an
  instruction, and that a Finding names Roles, never people.
- The adapter prepares its view as for every Agent, plus:
  - the working tree is the Delivery repository, and `main` of every Target repository that
    exists is added read-only;
  - the whole Product at the SHA the execution runs on: everything under `product/` and the
    Home repository's workflows, and nothing of the tooling used to build the repository. The
    Skills other than its own are material to read, not methods to follow;
  - every kind of Reference material at the pin the environment file names at that SHA;
  - the changes to both since the Run began: the diff of the Product from the earliest product
    SHA among the Run's Agent records, and the diff of the Reference material from the pin
    the environment file named at that SHA;
  - the evidence pack.
- The adapter commits the evidence pack under `docs/retrospective/` before the Agent's commit,
  on a path the Agent may not write (ADR-0012). A Revision reuses the committed pack, so that
  the Findings and the check stay on the same evidence; a Retrospective explains the Run up to
  its pack.
- The Agent writes Open questions, never Gaps. Its pull request body follows the template of
  every product pull request.
- **Transcripts** come with their own ticket, because they need a permission the agent App
  does not have. The transcript of an execution is an Actions artifact of the repository whose
  stub ran it, kept 30 days. The adapter downloads the transcripts of the executions behind the
  events into the view; the pack marks each event's transcript as present, expired or
  unreadable. Reading them across repositories needs `Actions: read` on the agent App, which
  the setup checklist rules out today ("never Workflows, Actions or Administration"): the
  ticket adds read only, accepted by a person on the App's installation, and changes that
  line.

### The Retrospective Artifact

- `docs/retrospective.md`, with the evidence pack next to it under `docs/retrospective/`.
- Front matter: `id` (`<code>-RETRO`), `product` and `reference` (the SHA and the pin the
  Agent read), and `findings`, a list. Each Finding has:
  - `id` (`<code>-F01`, …);
  - `kind`: `friction` or `missed-by-gate`. A defect that the Run itself recorded later, for
    example through a Gap, is `friction`;
  - `evidence`: event identifiers from the pack, at least one for `friction`;
  - `breaks`, for `missed-by-gate`: the approved Artifact and the self-check item or Standards
    rule it breaks;
  - `cause`: one of `standards`, `catalog`, `devkit`, `specification`, `agent-definition`,
    `skill`, `instruction-file`, `configuration`, `missing-check`, `workflow`, `gate`, `none`;
  - `target`: the repository (Home or Reference) and the path the correction lands on.
    Required for the causes that land on one file: `standards`, `catalog`, `devkit`,
    `agent-definition`, `skill`, `instruction-file` and `configuration`;
  - `improvement`: `<code>-I01`, … or absent; always absent for `none`. Findings that share an
    Improvement share its `cause` and `target`;
  - `recurred-after`: an applied Improvement from the pack, or absent.
- The causes `specification`, `missing-check`, `workflow` and `gate` have no diff. Their
  Improvement is prose: how such specifications should be written, the rule a script should
  check, the defect of a workflow or script, or what the Role should be told to check.
- The body: one section per Finding, with its evidence linked and its chain of causes; then
  one section per Improvement, with the Findings that support it (a single one is said so),
  the diff in a fenced block against the file as the Agent read it, and its commit message
  with the trailer `Improvement: <delivery repository>#<improvement id>`.
- A trailer survives only a merge that keeps the commit: a repository that squashes must keep
  it in the squash message.

### The Product steward and the Gate (ADR-0001, amended by ADR-0018)

- `product-steward` is an eighth Role in the Product configuration. Each environment file maps
  it to a team: the sandbox gets a `product-steward` team, held by the developer, and the
  setup checklist's teams line covers it; the corporate file leaves it null to fill in.
- The Approval matrix of the delivery kind gains the rule "Retrospective":
  `docs/retrospective.md` and `docs/retrospective/**`, owned by `product-steward`. The
  CODEOWNERS and ruleset golden files show it.
- Delivery repositories created before this change lack the new rule, the team's access and
  the required check, because nothing migrates a created repository. There the Retrospective
  falls to the default owner, the operator, and its check runs without being required. For
  the Vertical slice's Delivery repository that is accepted: in the sandbox one person holds
  every Role. Only the required check is added to its ruleset by hand.

### The Retrospective check

- A pure core over the Retrospective's front matter and the committed pack, run as a required
  check of every Delivery repository (`checks / retrospective`), passing when the pull request
  holds no Retrospective, like the other Artifact checks. It needs no token.
- It fails, naming each one, on:
  - an event of the pack cited by no Finding;
  - a `friction` Finding with no evidence, or evidence the pack does not hold;
  - a `missed-by-gate` Finding with no `breaks`;
  - an unknown `kind` or `cause`, or a duplicate identifier;
  - a missing `target` where the cause requires one;
  - an `improvement` on a `none` Finding;
  - Findings that share an Improvement with different `cause` or `target`;
  - a `recurred-after` that names an Improvement the pack does not list, or one that did not
    change the Finding's `target`;
  - a `friction` Finding with no `recurred-after` whose `target` an applied Improvement changed
    before the Finding's earliest event.
- It does not judge whether a cause is right: that is the Gate's.

### The run report

- First-pass approval gains a seventh type, Retrospective, with the same definition as the
  others.
- "Agent usage per Stage" gains the Retrospective. Lead time ends at the last code merge, as
  before.

### Documentation

- A new Product documentation page on the Retrospective, and updates to the pages on the Run
  and "next work", ownership, the Artifact checks, measuring, testing, agents and runtimes and
  the generated reference page, each in the pull request that changes the product, as
  `CLAUDE.md` requires. The Adoption guide (release 1, ticket 76) names the Product steward.

## Testing Decisions

- A good test calls a pure core with a hand-written snapshot and checks the actions or the
  output it returns, never the executor (ADR-0017). One test case per rule named here.
- **"Next work"**: the Run is not over with an empty Run scope, with an epic of the scope
  without stories, with a story unmerged on one of its Targets, with a Contract copy behind,
  or with anything open; the Retrospective starts when the Run is over; not twice; not after
  its merge even when the scope grows; `runOver` stays true with the Retrospective claimed,
  open or merged. Prior art: the `runOver` and Amendment cases of the "next work" tests.
- **The evaluation**: a follow-up evaluation dispatches no `report`; the `retrospective`
  dispatch claims on a stopped Run and refuses when the Retrospective has started. Prior art:
  the `advance` tests.
- **Evidence pack**: each event kind from a fixture pull request; the same identifiers when
  the same snapshot is read twice; context attached to its event; Gaps and Open questions from
  the fixed headings; applied Improvements from trailers; nothing about planted cases; the
  shared snapshot gives the run report the same counts. Prior art: the run snapshot tests and
  the pull request body tests.
- **Retrospective check**: each failure named above, and a pass on a complete Retrospective
  and on a pull request without one. Prior art: the coverage and catalog consultation checks.
- **Configuration**: the Agent definition passes its schema check, the Skill its structure
  check, and the golden files of CODEOWNERS and rulesets show the new rule and the new
  required check.
- **Agent work**: the view of a Retrospective holds the pack, the diffs, the whole Product and
  every Target's `main`, and the pack's path is outside what the Agent may write. Prior art:
  the Planning and Architecture cases of the agent work tests.
- **Run report**: the seventh type from a fixture with a Retrospective merged after one
  Revision.
- **The judge itself** is checked only by its check, its Gate, and by hand on the Vertical
  slice against the planted cases' key, in both directions. No automatic suite.

## Out of Scope

- **Cut for speed** (rows added to the [register of cuts](../release-1/cuts.md)):
  - a dispatch that applies one Improvement and opens its pull request in the Home or
    Reference repository: it would give the App write access to the Home repository;
  - reading the Retrospectives of other Runs, for Findings that recur without an applied
    Improvement and counts per cause across Runs: it needs a way to list Delivery repositories,
    such as a topic set by start-run;
  - a second Retrospective of a Run, after its Run scope grew or after one made by dispatch on
    an unfinished Run;
  - a Retrospective of a Run too large for one execution: the slice carries one epic to code;
  - a frozen evidence pack with known causes on which to run the Retrospective Agent again when
    its Skill changes: part of the "regression suite of Agents on fixed inputs" Cut.
- A Retrospective per Stage, or during a Run.
- Corrections made by the Retrospective itself anywhere outside its Delivery repository.
- Changing the functional specification of a finished Run.
- Job logs as evidence: a stopped Work item is explained from its "Work item stopped" comment
  and its transcript.

## Further Notes

- **Order of work.** This is an effort separate from release 1 and delays nothing of it. Its
  tickets start after release 1's ticket 74 (the Run of the Vertical slice): they read what
  tickets 62, 64, 65, 66 and 71 build, and implementing them during the slice would spend the
  same usage budget as the slice's Agents. On the finished slice the Retrospective starts
  from the rule at the first evaluation after its Agent exists, with no special dispatch.
  Release 1's tickets 75, 76 and 77 (documentation after the slice, Adoption guide, Roadmap)
  are best run after this effort, so that they describe the Product with its Retrospective
  and can use the slice's Improvements; each carries a comment saying so, and none is blocked
  by it.
- **Deviations from the grilling answers, found in the review of 2026-12-08:**
  - Improvements are diffs against the files as they are when the Retrospective runs, not "at
    the SHA the Run used". A Run has no single SHA or pin: every execution calls the Product
    at `main`, and the pin moved from `v0.1.0` to `v0.6.0` between the slice's Planning and
    its Stories. The Agent gets the changes since the Run began instead.
  - Planted cases are not events of the pack. Giving them to the Agent would hand it the key
    it is checked against, and the Corporate environment has none.
  - Revisions, Amendments, Clarifications and Open questions are context, not events to
    explain: each follows an event that is already there, and an accepted Open question is not
    a problem.
  - A cause `workflow` was added, for a defect of the Product's own workflows and scripts,
    which is the likeliest cause of a stopped Work item in the slice.
  - The dispatch for a stopped Run is in the Home repository, not an input of the evaluation.
- **Unverified:** that an App token with `Actions: read` downloads an artifact of another
  repository's run; how many transcripts fit in the view of one execution; the usage of one
  Retrospective on the slice.
- Portability: nothing here is sandbox-only. On `gh-aw` the Agent record lacks the utilization
  fields, as ADR-0013 accepts, and the transcript is the engine's log, which the transcripts
  ticket must map. In the Corporate environment the Reference material belongs to other
  owners, and an Improvement to it is a proposal to them through their own review.
