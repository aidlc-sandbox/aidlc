# Release 1 spec: Northwind AI-SDLC

Status: ready-for-agent

Source: [Release 1 map](map.md), its 41 resolved tickets, ADR-0001 to ADR-0017, `GLOSSARY.md`
and the [register of cuts](cuts.md). Where a ticket carries a dated comment "from the
consistency review", the comment wins over the ticket's answer, and this spec follows it.

## Problem Statement

Northwind Lending wants AI Agents to propose every delivery Artifact of a legacy modernization
(Plan, epics, architecture decisions, Contracts, stories with their Tasks, design proposals and
code), while people in defined Roles approve each one. Nothing that does this exists yet. The
developer has only a plan: decisions, ADRs, synthetic inputs and a provisioned sandbox
(GitHub organization `aidlc-sandbox` on Free, Jira Cloud Free site `aidlc-sandbox`, a Claude Max
subscription).

From the developer's point of view the problem is this:

- There is no Product to show the company. Nobody can watch a Bounded context's functional
  specification become approved code with every Gate a native review, and nobody can measure
  whether the result is any good.
- The company will run the Product on GitHub Copilot, Enterprise Cloud and its own Jira. The
  sandbox runs Claude Code on GitHub Free and Jira Free. Unless the Product is built so that the
  move changes settings and not code, a proof in the sandbox proves nothing for the company.
- Some Role holders, the functional expert first, have no GitHub account. Unless they can decide
  from Jira, the Product cannot be used by the people who must approve the epics.
- The people who will build, run, adopt and extend the Product have nothing to read: no
  explanation of how it works, no guide to installing it at Northwind Lending, and no ordered
  view of what release 1 left out.

## Solution

Release 1 is the Product running one Vertical slice of the Pilot end to end in the Sandbox, plus
three documents for people.

- A person starts a Run with one dispatch, naming a Bounded context and its functional
  specification. The Product creates the Delivery repository and Agents propose the Plan and the
  epics. Everything after that happens with native GitHub gestures (Approve, "Request changes",
  merge) and, for the Functional Expert, with a transition of a Review issue in Jira.
- Each merge wakes the workflow. It derives from repository state alone what can start next:
  Architecture (architecture decisions, Contracts, the repository manifest), then the Targets'
  repositories, then Stories, Design and Code for the epic in the Run scope. Code means one
  microservice (Quarkus) and one frontend application (Angular 19). Every pull request comes
  from an Agent and is approved by its owning Roles. A Gap found downstream is corrected
  upstream by an Amendment.
- A `report` computes the five success criteria from git and pull requests: lead time,
  First-pass approval, test coverage, Catalog reuse and traceability. The five planted cases of
  the synthetic inputs show whether the Agents read what they were given.
- Agents are defined once, independently of the Runtime. A Claude Code adapter runs them in the
  sandbox. A `gh-aw` adapter, generated and committed, is proven once on `engine: claude`, so the
  move to Copilot is a checklist of settings.
- Delivered with release 1, for people and read by no Agent: the Product documentation (how it
  works, with flow and sequence diagrams), the Adoption guide (installing and using it at
  Northwind Lending) and the Roadmap (every Cut given a level and a wave toward an enterprise
  product).

## User Stories

### Starting and scoping a Run

1. As the operator of a Run, I want to start a Run with one dispatch that names the Bounded
   context, its short code and the path of its functional specification in the Reference
   repository, so that one gesture turns an approved specification into work for Agents.
2. As the operator, I want the dispatch to refuse a specification that breaks the format
   contract, and to say what does not conform, so that no Agent works on an input it cannot
   cite.
3. As the operator, I want the dispatch to refuse a Bounded context code that equals a prefix
   of the Standards' rules, so that identifiers stay unambiguous.
4. As the operator, I want the dispatch to create the Delivery repository with its baseline,
   generated CODEOWNERS and rulesets, and its `agent` environment, so that the Run's Gates are
   enforced from the first commit.
5. As the operator, I want the specification and its Specification index committed together as
   the first content of the Delivery repository, so that every identifier cited later refers to
   one exact text.
6. As the operator, I want Planning to start by itself at the end of the start-run dispatch,
   so that I do not have to trigger the first Stage separately.
7. As the operator, I want to choose the Run scope (all epics, or named ones) through a `scope`
   dispatch that opens a pull request changing only `docs/run.yaml`, so that the choice is
   reviewed and recorded like everything else.
8. As the operator, I want the `scope` dispatch to refuse an identifier that is not an epic on
   `main`, so that a typo cannot start nothing silently.
9. As the operator, I want removing an epic from the Run scope to close nothing that is already
   open, so that the scope only ever starts work.

### Orchestration with native gestures

10. As the operator, I want every merge in any of the Run's repositories to wake one evaluation
    of the whole Run, so that the next work starts without any gesture of mine.
11. As the operator, I want the workflow to keep no state of its own and read everything from
    branches, pull requests and approved Artifacts on `main`, so that a lost event can never
    leave the Run stuck.
12. As the operator, I want a work item's branch name to be its identity and its claim, so that
    two evaluations racing in different repositories never start the same work twice.
13. As the operator, I want Architecture to start once the Plan is on `main`, so that Targets
    and Contracts are decided before any story exists.
14. As the operator, I want Stories of an epic to start only when the epic is in the Run scope
    and the manifest and architecture decisions are on `main`, so that Tasks can name real
    Targets.
15. As the operator, I want Design of an epic to start only when its stories are on `main` and
    at least one Task names an application Target, so that epics without a user interface skip
    Design.
16. As the operator, I want Code of a story on a Target to start only when the Target's
    repository exists, no other code pull request is open there, it is the next story in order
    and, for an application, the epic's Design is on `main`, so that work on one Target stays
    sequential and frontend code follows an approved design.
17. As the operator, I want the microservice and frontend code pull requests of one story to
    start together when both can, so that the backend never waits for the Design Gate.
18. As the operator, I want a dispatch of a repository's stub with no inputs to start whatever
    is missing and list the claimed branches that have no pull request, so that I can recover
    from any failure with one gesture.
19. As the operator, I want re-running a failed job to find its claim and use it, so that a
    failure leaves nothing half done.
20. As the operator, I want closing a pull request and deleting its branch to make its work
    item startable again, so that I can start a work item over from nothing.
21. As the operator, I want the evaluation that finds the Run over (nothing can start, nothing
    is open) to say so in its summary and dispatch the `report`, so that the measurement comes
    without polling.
22. As the operator, I want a change to the product to reach every open pull request at its
    next run, because stubs call the product at `@main`, so that a fixed prompt helps the Run
    in progress.
23. As the operator, I want each pull request to record the product commit that proposed it,
    so that every Artifact can be traced to the product version behind it.

### Reviewing on GitHub

24. As any Role holder, I want every product pull request to open with its owners, the Open
    questions and what each Role checks, so that I know what I must decide before I read the
    Artifacts.
25. As any Role holder, I want each Open question to show what was assumed, the alternative and
    a link to the marked line, so that I can accept or answer it precisely.
26. As any Role holder, I want "Approve" to accept every assumption I did not answer, so that
    approving needs no extra gesture.
27. As any Role holder, I want "Request changes" with one line of text, plus my line comments,
    to start exactly one Revision, so that asking for changes is an ordinary review.
28. As any Role holder, I want comments and "Comment" reviews to start nothing but to be read
    by the next Revision, so that I can discuss without triggering an Agent.
29. As any Role holder, I want reviews that arrive close together, from me or another owner,
    to be merged into one Revision, so that the Agent answers everyone at once.
30. As any Role holder, I want each Revision to reply with a "You asked / Done / Where" table
    per review, what was not changed and the Open questions left, so that I can verify the
    Revision without diffing it myself.
31. As any Role holder, I want the Revision to rewrite the pull request body to the current
    state, with answered questions marked "Decided by", so that the body is always the summary
    of what is proposed now.
32. As any Role holder, I want my approval to lapse when the Agent pushes a Revision, so that
    I never approve something I have not seen.
33. As any Role holder, I want the instructions on how my review reaches the Agent, and the
    Agent record, collapsed in the body, so that they are there when I need them and out of the
    way otherwise.
34. As a person who merges, I want to merge by hand once the Gate is satisfied, so that no
    Artifact enters `main` without a person's gesture.

### The Roles and their Gates

35. As the Product Manager, I want to own the Plan and the stories alone and the epics together
    with the Functional Expert, so that scope and delivery are judged by the Role that answers
    for them.
36. As the Functional Expert, I want my approval to be required on the epics, so that no epic
    passes unless it says what the specification says.
37. As the Architect, Security and DevOps, I want each of us to be required on the architecture
    decisions and Contracts, so that a single approval cannot pass a three-Role Gate.
38. As DevOps, I want to own the repository manifest, so that no Target repository is created
    without my approval.
39. As UI/UX, I want to own the design proposals, so that frontend code follows a design I
    approved.
40. As the Tech Lead, I want to own all code in Target repositories, so that every code change
    passes my Gate.
41. As the Tech Lead, I want never to review a Target's skeleton, because it follows from the
    approved manifest with no choice in between, so that my Gates are only about real work.

### Deciding from Jira

42. As the Functional Expert with no GitHub account, I want a Review issue assigned to me in
    Jira for each pull request I must decide on, so that I can take part without a GitHub
    account.
43. As the Functional Expert, I want the Review issue to carry every Artifact as a PDF, a
    one-line index, the Agent's summary and its Open questions, so that I never need to open a
    repository.
44. As the Functional Expert, I want the Review issue to say which commit I am deciding on and
    that my decision counts only for that version, so that I understand why a later change asks
    me again.
45. As the Functional Expert, I want to approve with one transition, so that approving is as
    simple as in GitHub.
46. As the Functional Expert, I want "Request changes" to require a comment, so that I can never
    send the Agent a rejection without saying why.
47. As the Functional Expert, I want my comments since the issue last entered Waiting for review
    to travel with my decision, approval included, so that my answers to Open questions reach
    the Agent.
48. As the Functional Expert, I want a confirmation comment on the issue when my decision is
    recorded on the pull request, so that its absence tells me the path failed.
49. As the Functional Expert, I want a Revision to replace the PDFs, post the Agent's reply and
    move the issue back to Waiting for review, so that I see exactly what changed and decide
    again.
50. As the Functional Expert, I want reviews by the other owner on GitHub, a stopped Work item,
    the merge and the close to appear as comments and statuses on my issue, so that the issue
    tells the whole story without GitHub.
51. As the Functional Expert, I want Jira's own emails to tell me when a Review issue needs me,
    so that I do not have to watch Jira.
52. As the Product Manager, I want the Proxy reviewer's review to name who decided, as which
    Role, on which issue, when, for which commit, with their comment, so that the pull request
    stays the only record of the Gate.
53. As Security, I want a Jira decision to be recorded only after the workflow has re-read Jira
    and GitHub and passed its eight checks, so that nobody who can edit Jira can approve as a
    Role.
54. As Security, I want who holds a Role in Jira to be a list of account ids in the environment
    file, checked together with the Jira group, so that changing Jira alone grants no approval.
55. As Security, I want the token that can approve as a Role to live alone in the `gate`
    environment and be used by one job, so that no job that handles Agent-written text can
    reach it.
56. As Security, I want the token held in Jira to belong to the machine account and only to
    wake the `review` workflow, so that the call from Jira carries an issue key and nothing
    else.
57. As the operator, I want a decision made on a superseded commit to record nothing and send
    the issue back to review with the reason, so that an approval never lands on code the
    holder did not see.
58. As the operator, I want every pull request event and every transition to run one full
    reconciliation of that pull request, so that any event also recovers a lost one.
59. As the operator, I want to join the `functional-expert` team and approve on GitHub when the
    path from Jira is broken, so that nothing on the Jira side can stop the Run.

### The Jira mirror

60. As the Product Manager, I want approved epics, stories and Tasks mirrored into Jira as Epic,
    Story and Sub-task issues, so that sprints can be planned in Jira.
61. As the Product Manager, I want each mirrored issue to link its Artifact on `main` and the
    pull request that approved it, so that Jira shows the evidence of approval.
62. As the Product Manager, I want Sub-tasks, Stories and Epics moved to Done as their code is
    merged, and never moved back, so that Jira reflects delivered work.
63. As the Product Manager, I want the mirror never to touch sprints, assignees, story points or
    comments, so that planning in Jira is never overwritten.
64. As the operator, I want the mirror to reconcile the whole Run on every event, by label, so
    that a failed run is repaired by the next event or a re-run.
65. As the operator, I want a dry run of the mirror that prints the calls it would make, so that
    a new Jira configuration can be checked before it is written.
66. As the operator, I want an issue whose Artifact no longer exists to get a label instead of
    being deleted, so that nothing in Jira is ever lost by the Product.

### Agents

67. As the operator, I want six Agents (planning, architecture, stories, design, code-service,
    code-app), each with its own model, effort, Skills, tools, commands, reading rights, writing
    rights and limits, so that each Stage gets exactly what it needs.
68. As the Architect, I want Planning and Architecture to run on `opus` at high effort, so that
    the most consequential judgments get the strongest model.
69. As the operator, I want Stories, Design and Code to run on `sonnet` at medium effort, so that
    the many executions stay within the subscription's budget.
70. As the Product Manager, I want the Plan to cover every rule of the specification, or list it
    as excluded with a reason, checked by script, so that nothing in the specification is
    silently dropped.
71. As the Product Manager, I want an epic's stories to cover the epic's `covers` in the same
    way, so that stories never lose a rule of their epic.
72. As the Architect, I want exactly one architecture decision per Run to give every Catalog
    entry an outcome (reused, rejected, not relevant), checked by script, so that I can see the
    Catalog was consulted.
73. As the Architect, I want architecture decisions to cite the Standards they apply and the
    ones they deviate from, so that I can judge them against the rules.
74. As the Architect, I want Architecture to propose each microservice's Contract (OpenAPI 3.1,
    AsyncAPI 3.0) in the same pull request, so that the frontend and other work can build
    against it before code exists.
75. As DevOps, I want Architecture to propose a repository manifest naming each new Target, its
    kind, its scaffolder and the Contracts it consumes, and never permissions or teams, so that
    I approve what will be created and the baseline does the rest.
76. As the Product Manager, I want each story to carry its Tasks, each naming one Target and the
    Contract operations it touches, with Given/When/Then acceptance criteria and no file paths,
    so that stories stay reviewable and do not go stale.
77. As UI/UX, I want a design proposal that shows every state of every screen as a rendered
    image inside the pull request, so that I can judge layout and states without a checkout.
78. As UI/UX, I want a Revision of a design proposal to show as image diffs, so that I can see
    what changed at a glance.
79. As UI/UX, I want a missing design-system component to be an Open question naming the
    Standard and the use case, never an invented tag, so that the design system stays the only
    source of components.
80. As the Tech Lead, I want code agents to work test-first and run the build, lint and tests
    in their own run before the pull request opens, so that a red pull request is rare.
81. As the Tech Lead, I want code agents to self-review against the Standards and the story
    before writing the pull request body, so that what no script checks is still checked once.
82. As the Tech Lead, I want every business-rule test to carry the rule's identifier in its
    name, so that the code links straight back to the specification.
83. As any reviewer, I want an Agent that could not ask to write marked assumptions and list them
    as Open questions, so that nothing it guessed is hidden from me.

### Gaps and Amendments

84. As a downstream reviewer, I want an Agent that finds an upstream Artifact or the
    specification contradictory or silent to report a Gap first among the Open questions, with
    the identifier, what is wrong, what it assumed and the correction it proposes, so that the
    problem reaches the right owners.
85. As an upstream owner, I want a Gap to start an Amendment of my Artifact by the Agent of my
    Stage, with no gesture by anyone, so that I learn of it from a review request and decide
    with my usual gestures.
86. As an upstream owner, I want closing the Amendment's pull request to be how I refuse it, so
    that the downstream assumption stands and the Gap counts as answered.
87. As an upstream owner, I want the Amendment's pull request to list, computed by script, the
    approved Artifacts and open pull requests that cite the amended one, so that I can judge
    the reach of the change.
88. As a downstream reviewer, I want a merged Amendment to start a Revision of the pull request
    that asked for it, so that the correction reaches the work that needed it.
89. As the operator, I want no new work that depends on an Artifact to start while that
    Artifact's Amendment is open, so that nothing is built on a text about to change.
90. As the Product Manager, I want a gap in the specification to be answered as a Clarification
    in the nearest epic or story, while the specification stays frozen, so that the Run keeps
    one input text.
91. As the Tech Lead, I want a changed Contract to reach each Target by the adapter bringing the
    copies in line at the start of every Code job, and by a Work item of Code where the copy on
    `main` still differs, so that code and Contract never drift.
92. As the Architect, I want a Code Agent that needs a Catalog entry outside the approved
    `reuses` to report a Gap that amends the architecture decision, so that no microservice is
    integrated without the three Roles' approval.

### When an Agent cannot converge

93. As the operator, I want a Work item stopped when its last job failed or its pull request had
    five Revisions, so that a non-converging Agent does not burn the budget.
94. As the operator, I want a "Work item stopped" comment from the App with the cause, the run,
    the product commit and the three ways on, so that I know what to do without reading logs.
95. As the Tech Lead, I want a red draft to name the failed check and the rules it touches, and
    the App to request my team's review on it, so that a red draft never waits unseen.
96. As the Tech Lead, I want "Request changes" on a red draft to start a Revision that receives
    the output of the failed checks, so that the Agent fixes its own failures.
97. As the operator, I want a job stopped by the usage limit to say "re-run after the reset", so
    that I know the failure is the budget and not the work.

### Guardrails and audit

98. As Security, I want no secret in the Agent's process (the subscription token scrubbed, the
    App token minted only after the Agent ends), so that nothing the Agent runs can leak a
    credential.
99. As Security, I want the Agent's inputs, the Reference material and the product to be
    read-only folders outside the working tree, so that the Agent cannot commit or alter what it
    was given.
100. As Security, I want the adapter to refuse a checkout that holds agent configuration, and to
     fail the job and publish nothing if any changed path falls outside the definition's
     `writes` or inside a protected path, so that an Agent can never change workflows, contract
     copies, the specification, the Run scope or agent configuration.
101. As Security, I want MCP, subagents, web fetch and web search denied to every Agent with no
     way for a definition to lift it, so that the product-wide limits hold on every Agent.
102. As Security, I want every Agent job to admit only the operator as actor and triggering actor
     and skip the App's own events, and the Revision workflow to admit the Proxy reviewer for
     reviews only, so that nobody else can start an Agent.
103. As an auditor, I want an Agent record in every pull request body and Revision reply (product
     commit, model, duration, turns, tokens, subscription utilization, denials, every input
     with its origin, link to the transcript), so that each execution can be accounted for.
104. As an auditor, I want the full transcript kept as a 30-day Actions artifact and every
     repository's retention at 90 days, so that checks of slow Gates are not erased.

### Code quality

105. As the Tech Lead, I want the Standards' own checks (formatter, layer test, tests, coverage
     threshold, lint, design-system rules, accessibility tests) to come from the Devkit's
     templates, so that they are the company's checks, not the product's.
106. As the Tech Lead, I want required product checks on every code pull request (contract
     copies, OpenAPI match, a test per covered rule and example, no Catalog call outside
     `reuses`, deployment descriptors that build and validate), so that what the Standards
     cannot say is still enforced.
107. As the Tech Lead, I want a code pull request to open as a draft and be marked ready only
     when every required check is green, so that a code owner is asked only once it is ready.
108. As the Tech Lead, I want 80 % line coverage on the whole module enforced by the build, so
     that coverage is a threshold and not a hope.

### Measuring the success criteria

109. As the developer presenting the Product, I want lead time from the Delivery repository's
     first commit to the last code merge, split per Work item into agent time and Gate wait, so
     that I can show where time goes.
110. As the developer, I want First-pass approval per six Work item types with its counts, mean
     Revisions and Open questions per first proposal, so that I can show how often Agents get it
     right.
111. As the developer, I want whole-module line coverage per Target computed from a fresh build
     of each Target's `main`, so that the number does not depend on any retention.
112. As the developer, I want the Catalog reuse rate from the consultation, plus realised reuse
     in code and Devkit libraries used, so that reuse is measured both as decided and as built.
113. As the developer, I want per-rule traceability completeness on the slice epic, listing every
     missing link, so that the chain spec → epic → story/Task → decision → code → test is
     checkable.
114. As the developer, I want the planted cases' outcomes, Agent usage per Stage and counts of
     Gaps, Amendments and Clarifications in the same report, so that I see what Agents read and
     what they cost.
115. As the developer, I want the report regenerable at any time from git and pull requests, as a
     job summary and an artifact, so that nothing needs to be stored.

### Portability to the corporate environment

116. As a Northwind Lending adopter, I want the move to Copilot to change only the corporate
     environment file, one secret and the regenerated `gh-aw` workflows, so that no Agent
     definition, Skill, product instruction file, orchestration or reviewer gesture is touched.
117. As the developer, I want the `gh-aw` workflows generated from the same Agent definitions,
     committed, compiled and checked for drift on every change, so that the Copilot adapter is
     never stale.
118. As the developer, I want one real gate loop run on the `gh-aw` adapter with `engine: claude`
     at the end of the build, so that the generated workflows are proven once.
119. As the developer, I want a mapping table with one row per field or behaviour of an Agent
     definition and its proof state, so that the adopter knows what is proven and what is not.
120. As a Northwind Lending adopter, I want the sandbox and corporate environment files to share
     one schema, with unknown corporate values set to `null`, so that the configuration is
     shown to work for both without inventing anything.

### Building and testing the Product

121. As the developer building the Product, I want every script split into a pure core over a
     snapshot and a thin executor, so that the logic is tested without GitHub, Jira or a model.
122. As the developer, I want a required `test` workflow, with no secrets, running unit tests,
     type checks, golden files, `actionlint`, workflow invariants, schema and Skill structure
     checks, the `gh-aw` drift check and compilation, so that a broken `main` cannot break a Run
     in progress.
123. As the developer, I want a change to the Approval matrix to show the CODEOWNERS and rulesets
     it derives in the pull request diff, so that ownership changes are reviewable.
124. As the developer, I want a schema check of the configuration and Agent definitions on every
     push, so that a broken configuration is caught before a Run fails on it.
125. As the developer, I want the first real Agent run to prove that the Agent sees no
     `CLAUDE.md`, no dev skills and only its own Skills, so that the clean view is verified and
     not assumed.

### Documents for people

126. As someone who builds or runs the Product, I want hand-written pages explaining how it works,
     with eight required Mermaid diagrams, so that I can understand the mechanism without
     reading the code.
127. As someone reading the documentation, I want every configured value to appear only on a
     generated reference page that CI keeps equal to the product configuration, so that the
     prose never states a stale value.
128. As a Role holder, I want one page "What happens at a Gate" from the reviewer's side, so that
     I understand the loop I take part in.
129. As a Northwind Lending installer, I want an Adoption guide with numbered procedures, a
     "done when" check per step and a Verified, Unverified or Corporate only mark on each, so
     that I know what was proven and what I must verify first.
130. As a Northwind Lending input author, I want the rules of each kind of input with its checking
     command and a worked example from the synthetic inputs, so that I can write a conforming
     specification, Standard, Catalog entry or Devkit description.
131. As a decision maker at Northwind Lending, I want a Roadmap that gives every Cut a level
     (Blocker, Accepted risk, Improvement) and orders the work in waves, so that I know what must
     happen before production and what can wait.
132. As Security, I want no file the Agents can see to link to or name any of these documents, so
     that documents for people never become instructions for Agents.
133. As a visitor of the public home repository, I want a root README that says what the Product
     is and links the documentation, the Adoption guide, the Roadmap, the ADRs and the glossary,
     so that I can find my way in.

## Implementation Decisions

### Repositories, identities and environments

- **Four kinds of repository** (ADR-0008), all public in the sandbox because GitHub Free
  enforces CODEOWNERS and rulesets only there:
  - **Home** (`aidlc-sandbox/aidlc`): the Product and its dev tooling. No Run writes to it.
  - **Reference** (`aidlc-sandbox/reference`, new): functional specifications waiting for their
    Run, Standards, Catalog, Devkit, provenance note, and three hand-written index files. The
    content of `synthetic-inputs/` moves there unchanged. It is read at a tag pinned in the
    environment file. A CI check there verifies that every index row points at existing files
    and that every folder has its row.
  - **Delivery**, one per Bounded context (`aidlc-sandbox/depreciation` for the slice), created
    by the start-run dispatch: the specification, its index, the Run scope and every Artifact
    except code.
  - **Target**, one per microservice or frontend application, created by provisioning from the
    approved manifest.
- **Two GitHub Apps.** The agent App `aidlc-sandbox-agent` (Contents, Issues, Pull requests
  write, Metadata read, organization Members read; never Workflows, Actions or Administration)
  opens pull requests, pushes Revisions, claims branches and sends dispatches. The provisioning
  App (Repository creation, Administration, Contents, Environments, Workflows write, Members
  read) only creates repositories. Both are installed on all repositories of the organization.
- **The Proxy reviewer** `aidlc-proxy-reviewer` is a machine account, the only member of the
  team `functional-expert`. Its fine-grained token (Pull requests write on every repository)
  lives only in the `gate` environment. A second token of the same account (Actions write on the
  home repository only) is held in a hidden header of the Jira Automation rule. The account has
  write on the home repository, because a dispatch needs it.
- **Seven Role teams**: `architect`, `security`, `devops`, `product-manager`,
  `functional-expert`, `ui-ux`, `tech-lead`. A team needs explicit write on a repository for its
  members to count as code owners there, so the baseline grants it.
- **Environments.** No repository or organization secret exists.
  - `agent` (every home, delivery and target repository): admits `main` and `refs/pull/*/merge`.
    It holds the Claude token and the agent App's credentials.
  - `provisioning` (home only, `main` only): the provisioning App's key, plus the Claude token
    and the agent App's key that it writes into each new repository's `agent` environment. It
    runs no Agent.
  - `jira` (home only, `main` only): the Jira token. It runs no Agent.
  - `gate` (home only, `main` only): the Proxy reviewer's token and the Jira token. One job uses
    it. It runs no Agent.
- **Stubs.** Every delivery and target repository carries a caller stub with no logic. It calls
  the home repository's reusable workflow at `@main` with `secrets: inherit`, and in a target it
  also names the Delivery repository. It also sends `repository_dispatch` events to the home
  repository with the agent App's token:
  - to provisioning when a merge changes the manifest;
  - to the Jira mirror on every push to `main` of a delivery repository and on every merged code
    pull request;
  - to `review` on every pull request event that may concern a Review issue: opened or marked
    ready, a push, a review, the App's "Work item stopped" comment, closed.
  - No payload is trusted. Each receiving workflow reads state again from protected `main`.
- **Planning is the exception.** The start-run workflow runs Planning itself as its last job,
  in the home repository's `agent` environment, opening the pull request in the new Delivery
  repository. Events made by an App wake nothing, so nothing else would start it.

### Product configuration (ADR-0010)

- Everything that says which Agents run, how, and who approves what lives under `product/` of
  the home repository:
  - the Product instruction file;
  - the Agent definitions;
  - the Skills with their templates and self-checks, and the provenance file with any licence
    notices;
  - `product.yaml` and the two environment files;
  - the JSON Schemas;
  - the product's scripts;
  - the delivery skeleton and the target overlay;
  - the runtime mapping table.
  Outside `product/` there are only the workflows, the Claude Code adapter and the dev tooling.
- **`product.yaml`** holds what does not change between environments:
  - **Approval matrix** per kind of repository, written with Role names, never team handles:
    - delivery:
      - Plan and stories: `product-manager`;
      - epics: `product-manager` and `functional-expert`, each with a `required_reviewers`
        rule;
      - architecture decisions and Contracts: `architect`, `security` and `devops`, each with a
        `required_reviewers` rule;
      - repository manifest: `devops`, with its own rule;
      - design proposals: `ui-ux`;
      - the specification, `docs/run.yaml`, `.github/` and the default owner: the operator,
        whom the environment file names;
    - service and app: everything to `tech-lead`, `.github/` to the operator.
  - **Baseline** per kind of repository:
    - public visibility in the sandbox, and team access by Role;
    - a ruleset requiring code-owner review, the kind's required checks, stale approvals
      dismissed, merge commits only, no bypass;
    - the `agent` environment's branch policy;
    - Actions retention of 90 days;
    - collaborator-only settings where an API exists.
  - **Protected paths**, never writable by any Agent:
    - `.github/**`;
    - contract copies;
    - the CI overlay;
    - the specification;
    - `docs/run.yaml`;
    - agent configuration at any depth: `.claude/**`, `.mcp.json`, `CLAUDE.md`, `AGENTS.md`,
      `.github/copilot-instructions.md`.
  - `revision_limit: 5`.
  - Jira mirror settings: the label prefix `aidlc-`, the `globalId` scheme and the mirrored
    Artifact kinds.
- **Environment files** (`sandbox.yaml`, `corporate.yaml`, one schema), selected by the home
  repository's `AIDLC_ENVIRONMENT` variable. Keys:
  - `runtime` (`claude-code` or `gh-aw`), `engine`, the pinned Claude Code CLI and `gh-aw`
    versions, and the threat detection switch;
  - the organization, the Reference repository and its pinned tag (which is also the
    scaffolders' version), and the visibility of new repositories;
  - the Role-to-team mapping, the operator's login for the actor guard and, per Role, the Jira
    account ids of its holders and the login of its Proxy reviewer;
  - Jira: site, `cloudId`, project key and authentication mode;
  - Jira issue type ids for epic, story, task and `Review`, and the defaults of required fields.
  Release 1 fills only `sandbox.yaml`. `corporate.yaml` has every key, with unknown values `null`.
- **Derived, never committed**:
  - provisioning and start-run generate CODEOWNERS and `required_reviewers` rules from the
    Approval matrix and the Role-to-team mapping when they create a repository;
  - the Claude Code adapter turns a definition into flags when the Agent's job starts.
  - The one exception is the `gh-aw` workflows (ADR-0013).
  - Changing the matrix does not reach existing repositories (a Cut).
- **Schemas**: one each for `product.yaml`, the environment files, the Agent definitions' front
  matter and the repository manifest.

### Agent definitions and Skills

- **Six Agent definitions**, one Markdown file each. The body is the job (inputs, steps, what to
  deliver) and the front matter holds:

  | Field | Holds |
  | --- | --- |
  | `name`, `description` | identity |
  | `model` | `opus` or `sonnet` only |
  | `effort` | optional, `low`, `medium` or `high` (default `medium`) |
  | `skills` | Skill names under `product/` |
  | `tools` | abstract tools: `read`, `edit`, `search`, `execute` |
  | `commands` | command prefixes `execute` may run |
  | `reads` | kinds of Reference material, resolved against the Reference repository's index files; `catalog.integration.approved` is computed |
  | `writes` | path globs with placeholders resolved from the Work item's identity |
  | `timeout` | minutes, the job's `timeout-minutes` |
  | `max_turns` | turn limit |

- **Starting values:**

  | Agent | Skills | `model` | `effort` | `timeout` | `max_turns` |
  | --- | --- | --- | --- | --- | --- |
  | `planning` | `plan-and-epics` | `opus` | `high` | 30 | 100 |
  | `architecture` | `architecture-decision`, `contract` | `opus` | `high` | 30 | 100 |
  | `stories` | `story-with-tasks` | `sonnet` | `medium` | 30 | 100 |
  | `design` | `design-proposal` | `sonnet` | `medium` | 30 | 100 |
  | `code-service` | `code-service`, `test-first` | `sonnet` | `medium` | 60 | 200 |
  | `code-app` | `code-app`, `test-first` | `sonnet` | `medium` | 60 | 200 |

  A Revision and an Amendment use the definition of the Stage that owns the Artifact, with
  different inputs. The Code Agent follows the Target's kind in the manifest (`service` or
  `app`).
- **Reading by Stage:**
  - Planning and Architecture read the whole specification. Architecture also reads Catalog
    capabilities, the Devkit's list and the Standards it needs.
  - Stories and Design read the Specification index, then the sections of the epic's `covers`,
    plus one hop of "cited by", which is a Skill instruction.
  - Design also reads the design system and its static kit, and the frontend Standards.
  - Code reads the index and the sections of the story's `covers` plus one hop. It also reads
    the Standards and Devkit for its kind, the `integration.md` of only the entries in the
    approved `reuses` for its Target, and for an application the design proposal's Markdown
    and mocks.
  - Planning and Stories never see the Catalog.
- **Skills** are written in our own words, using the sources in `docs/research/` only as
  reading material, and with the dev skill `writing-for-agents`.
  - One Skill per kind of Artifact, plus a shared `test-first`.
  - Each has steps, a template of its Artifact and a self-check. The self-check delegates to the
    product's scripts whatever a script checks.
  - Skills hold method and never Standards: no library, version or convention is named.
  - The provenance file has one row per Skill. A licence notice is added only where text is
    copied.
  - Per-Skill sources and exclusions are in "Methodology source for stage skills".
- **The Product instruction file** holds the rules common to every Agent:
  - identifiers and front matter;
  - marked assumptions and Open questions;
  - the Gap report format;
  - writing the pull request body file;
  - never committing, pushing or opening pull requests.

### Artifacts, identifiers and formats

- **Delivery repository layout:**
  - `docs/specification.md` and `docs/specification.index.md`;
  - `docs/run.yaml`;
  - `docs/plan.md`;
  - `docs/epics/<epic-id>-<slug>.md`;
  - `docs/adr/<decision-id>-<slug>.md`;
  - `docs/contracts/<target>/openapi.yaml` and `asyncapi.yaml`;
  - `docs/repositories.yaml`, the repository manifest;
  - `docs/stories/<story-id>-<slug>.md`;
  - `docs/designs/<epic-id>/`;
  - stubs under `.github/workflows/`, and the generated CODEOWNERS.
  The skeleton is a folder of the product pushed as the first commit. It holds no agent files.
- **Identifiers** are ASCII, hierarchical, qualified by the Bounded context code, assigned when
  proposed and stable after merge.
  - Plan `DEP-PLAN`, epic `DEP-E01`, story `DEP-E01-S03`, Task `DEP-E01-S03-T2`, architecture
    decision `DEP-AD-001`.
  - A design proposal takes its epic's identifier, and a Contract its Target's identifier.
  - The specification's identifiers are cited qualified (`DEP-BR-045`, `DEP-EX-07`,
    `DEP-UF-03`, sections as `DEP-5.4`).
  - Targets are kebab-case. A Contract operation is `<target>#<operationId>`.
- **One Markdown file per Artifact.** YAML front matter carries everything scripts read. The
  body is prose for the reviewer.
  - Common fields: `id`, `covers`, `epic`, `decisions`, `targets`.
  - The Plan also carries `excludes`: the rules left out of the Run, each with `rule` and
    `reason`.
  - Stories also list their Tasks, each with `id`, `target` and `operations`.
  - Architecture decisions also carry `status`, `reuses`, `standards`, `deviates-from`, and in
    exactly one decision per Run a `consultation` list (`entry`, `outcome`, `cites`). Their
    sections are Context, Decision, Considered options and Consequences.
  - An epic or story answered by a Clarification gains a Clarifications section. Each entry
    gives the cited rule, the question, the answer and the link to the deciding pull request.
- **Contracts**: OpenAPI 3.1 and AsyncAPI 3.0.
- **Repository manifest**: per new Target, its identifier, kind (`service` or `app`),
  repository name, scaffolder from the Devkit index, the Targets whose Contracts it consumes and
  the motivating decision. It names no permission, team or ruleset. Provisioning validates it
  against its schema and only creates; an existing name is an error.
- **Design proposal**, under `docs/designs/<epic-id>/`:
  - `design.md` carries the screens table, and per screen its data by Contract operation, a
    component tree, a states table and an interactions table, each with its rendered images.
    It ends with the badge mapping and the Open questions.
  - One HTML mock per screen in `mocks/`, using only `ds-` tags, with its states declared in a
    meta tag and `data-when`, and no script or `style` attribute.
  - Generated PNGs in `screens/`, one per screen and state.
  - A static kit (stylesheet and script) in the Devkit's application template draws the tags.
    Light theme only, at 1280 pixels.
- **Links from code.**
  - Code branches are `aidlc/code/<story-id>` in the Target repository.
  - The adapter writes Conventional Commits footers `Refs: <story>` and `Implements: <tasks>`.
  - Merge commits only, so the footers survive.
  - Business-rule tests carry the rule's identifier in their name.
  - Artifacts link Target repositories by full URL.
  - A Standard that enforces branch names must admit `aidlc/**`.

### Orchestration (ADR-0011, ADR-0016)

- **Events.**

  | Event | Where | Starts |
  | --- | --- | --- |
  | start-run dispatch | home | creates the Delivery repository, then runs Planning |
  | `scope` dispatch | home | a pull request changing only `docs/run.yaml`, branch `aidlc/scope/<code>` (no Work item, no Agent) |
  | `push` to `main` | delivery, target | an evaluation of "next work" |
  | stub dispatch with no inputs | delivery, target | the same evaluation |
  | "Request changes" review | the pull request's repository | a Revision |
  | end of a run that published a pull request | any | one more evaluation |
  | repository dispatch of a changed manifest | home | provisioning |

- **Reusable workflow jobs:**
  - `guard` holds no secret, checks the actor and reads the event;
  - `advance` computes "next work", creates the claims with the App token and returns a matrix
    (it runs no Agent);
  - `agent` runs once per Work item: the Agent, then publication;
  - `revise` is the agent job with a Revision's inputs;
  - `notify` runs after a failed or cancelled agent job, mints the App token, posts "Work item
    stopped" and runs no Agent.
  - Evaluations queue per repository and Revisions per pull request, both with
    `cancel-in-progress: false`.
- **Work items and branches** (identity and claim):

  | Work item | Branch | Repository |
  | --- | --- | --- |
  | Planning | `aidlc/planning/<code>` | delivery |
  | Architecture | `aidlc/architecture/<code>` | delivery |
  | Stories of an epic | `aidlc/stories/<epic>` | delivery |
  | Design of an epic | `aidlc/design/<epic>` | delivery |
  | Code of a story on a Target | `aidlc/code/<story>` | that Target |
  | Amendment of an Artifact | `aidlc/amend/<owning-stage>/<id>-<n>` | delivery |
  | Code for a changed Contract | `aidlc/code/<target>/<contract-id>-<n>` | that Target |

  A Work item has started when its branch exists or its Artifact is on `main`.
- **"Next work"** is a pure function of a snapshot of the Run's repositories. It returns every
  Work item that can start and has not started:
  - Planning never: start-run runs it.
  - Architecture when the Plan is on `main`.
  - Stories of an epic when the epic is in the Run scope and the manifest and decisions are on
    `main`.
  - Design when the epic's stories are on `main` and a Task names an `app` Target.
  - Code of a story on a Target when:
    - the Target's repository exists and has no open `aidlc/code/*` branch;
    - it is the next story with Tasks on that Target, epics in the Plan's order and then
      stories by number, with epics strictly ordered;
    - for an `app`, the epic's Design is on `main`; a frontend queue stops at the first story
      whose epic has no approved Design.
  - An Amendment when an open pull request reports a Gap with no Amendment. There is at most one
    open Amendment per Artifact, and it takes every Gap open when it starts.
  - A Revision of each pull request that a merged Amendment answers, when it is still open and
    its last commit is older than the merge.
  - Code for a changed Contract when the approved Contract differs from the Target's copy on
    `main` once the Target's queue is free. It goes before the next story.
  - No Work item that depends on an Artifact under an open Amendment.
  - The Run is over when nothing can start and nothing is open. That evaluation dispatches
    `report`.
  - The structural limits are one open code pull request per Target, and one Stories and one
    Design pull request per epic. There is no global limit.
- **Revisions.**
  - Started only by a "Request changes" review (the Proxy reviewer's included) or by a merged
    Amendment.
  - It reads every review, line comment and comment newer than the Agent's last commit, and on a
    draft the output of the failed checks.
  - It ends without running the Agent when nothing is newer.
  - It replies with one "You asked / Done / Where" table per review and rewrites the body.
- **Stopped Work items** are read from state, never stored:
  - a claimed branch with no pull request (a failed proposal);
  - a "Work item stopped" comment newer than the last review (a failed Revision);
  - App reply comments equal to `revision_limit`. At the limit `revise` runs no Agent and
    answers each new "Request changes" with the comment.
  The ways on are a re-run; a push by hand and an approval; or close, delete the branch and
  dispatch.
- **Agent inputs** sit read-only outside the working tree:
  - `work.json` (Stage, subject, Target, product SHA), `review.md` and `checks.md` under the
    runner's temp folder;
  - the Reference material and the product's sparse view next to them.
  The first step reads `job.workflow_sha` as the product SHA.
- **Provisioning**, home repository only, in `provisioning`:
  - It is woken by the delivery stub's dispatch and reads the manifest again from protected
    `main`.
  - It creates each new Target repository. The first commit holds the Devkit template copied
    and renamed by its rename script, the Target's own approved Contract in
    `src/main/contracts/`, the Contracts it consumes in `contracts/<provider>/`, and the
    product's overlay (stub naming the Delivery repository, CI).
  - It applies the baseline, the generated CODEOWNERS and rulesets, team access, the `agent`
    environment and its secrets.
  - Nothing starts when it finishes, because Code relies on the repository existing by the time
    the Stories Gate passes.

### The Claude Code adapter (ADR-0007, ADR-0012)

- It runs the pinned Claude Code CLI (`claude -p`) itself, never `claude-code-action`.
- **Before the Agent:**
  - check out the delivery or target repository as the working tree;
  - make a sparse checkout of the product at `main` that includes only the instruction file,
    scripts and schemas, then copy in only the Skills the definition names;
  - make a sparse checkout of the Reference repository at its pinned tag with only the
    definition's `reads`;
  - build and install the Devkit libraries locally;
  - for Code, bring the Target's contract copies in line with the approved Contracts;
  - refuse to start if the checkout holds any agent configuration.
- **Flags.**
  - `--permission-mode dontAsk`, `--model`, `--effort`, `--max-turns`.
  - `--tools` from `tools`: `read` to Read, `search` to Glob and Grep, `edit` to Edit and
    Write, `execute` to Bash.
  - `--allowedTools "Bash(<prefix> *)"` per command prefix, plus every other tool of `tools`,
    because `dontAsk` denies Edit and Write unless a rule names them (ADR-0012, amended on
    2026-12-07).
  - The fixed `--disallowedTools "mcp__*" WebFetch WebSearch Task`.
  - `--strict-mcp-config` with no servers, and `--disable-slash-commands`: the Skills are files
    of the Agent's view, named in its prompt, so the CLI lists no Skill of its own (amended on
    2026-12-07, ticket 50).
  - `--append-system-prompt-file` with the Product instruction file, and `--add-dir` on the
    Agent's view.
  - `--output-format stream-json --verbose --no-session-persistence`.
- **Environment:**
  - `CLAUDE_CODE_DISABLE_CLAUDE_MDS=1`, `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS=1` and
    `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1`;
  - the runner needs `bubblewrap`, `socat` and the AppArmor user-namespace sysctl;
  - no settings file is written into the working tree.
- **After the Agent:**
  - compare the diff with `writes` minus the protected paths; on any violation fail, list the
    files and publish nothing;
  - for Design, render every declared state of every mock to PNG with headless Chrome. The
    render fails on a script, a `style` attribute or an unused state;
  - for Code, run the product's checks;
  - write the cause before exiting on `max_turns`, the usage limit or the path check;
  - carry the change out as a patch to a `publish` job on a fresh runner, which applies it to
    a fresh checkout at the same commit and runs the path check there (amended on 2026-12-07,
    ticket 50: nothing the Agent left on its runner can reach the token);
  - only then mint the App token, commit with footers, and open the pull request (Code as a
    draft) or push the Revision with its reply;
  - when a draft stays red, request the owning team's review;
  - upload the transcript as `transcript-<work item>-<attempt>` for 30 days;
  - evaluate "next work" once more.
- **The Agent record** goes in the body and in each reply. It holds the product SHA, the model,
  duration, turns and tokens, the five-hour and seven-day utilization from the last
  `rate_limit_event` (empty when absent), the permission denials, every input with its origin
  (GitHub login, or Jira account, issue and changelog entry), and the transcript link.
- The adapter's publishing code is sandbox-only and is never ported.

### The `gh-aw` adapter (ADR-0013)

- A generation script writes one `gh-aw` workflow per Agent definition and runs
  `gh aw compile` with `inlined-imports: true`. The developer commits sources and lock files on
  `main`, and a CI check fails on drift.
  - The prompt inlines the definition's body, the Product instruction file and each named Skill
    with its template and self-check.
  - No `.agent.md` files are generated, and no `AGENTS.md` is placed in the checkout.
- The agent job of the reusable workflow picks the compiled workflow by an `if:` on `runtime`.
  `guard`, `advance`, "next work" and the review gestures are shared by both adapters.
- **Mapping to `gh-aw`:**
  - `engine:` and the pinned version come from the environment file;
  - `effort` becomes `CLAUDE_CODE_EFFORT_LEVEL` in `engine.env` on `engine: claude`, and an
    `?effort=` suffix on the model alias on `engine: copilot`;
  - the Code workflows open drafts and the document Stages use `draft: false`;
  - pull requests are not checked out on the Stage workflow;
  - each safe output gets the App's credentials;
  - branch names use `preserve-branch-name` and `allowed-branches` on the `aidlc/**` patterns;
  - threat detection stays at the default, without its tracking issue;
  - the Agent record holds only what is known before the run, plus a link to the run.
- **The runtime mapping table** has one row per field or behaviour, with its Claude Code form,
  its `gh-aw` form and its state: proven on the CLI, proven on `gh-aw` with `engine: claude`,
  compiled only, unverified on Copilot, or accepted difference.
- **Proof:** compile on every change to `product/`, and one end-to-end gate loop (start, one
  "Request changes", merge) on `runtime: gh-aw`, `engine: claude` at the end of the build, on
  already-bought API credit. `ANTHROPIC_API_KEY` stays out of the environments until that run,
  and a new key is made for it. The Vertical slice runs on the Claude Code adapter only.

### Specification ingestion and Reference material (ADR-0009)

- **Format contract**, validated by the index script:
  - numbered sections;
  - rules as a bold `<CODE>-BR-nnn Title.` at a paragraph's start;
  - examples `EX-nn` and user functions `UF-nn`;
  - unique identifiers.
- **Specification index** (deterministic, never summarising):
  - sections with their line ranges;
  - rules, examples and user functions with their section;
  - "cited by" for each rule;
  - the document version and the file hash.
  A required check in the delivery repository fails if the specification changes without the
  index. The specification is frozen for a Run.
- **Coverage check** (required on Planning and Stories pull requests): every rule is in some
  epic's `covers` or excluded in the Plan with a reason, and likewise for an epic's stories.
- **Catalog consultation check:** exactly one decision has `consultation`; its rows equal the
  Catalog entries at the pinned tag; `reused` rows cite a capability and `rejected` rows cite a
  reason; `not-relevant` needs no citation; `reused` equals the union of the decisions'
  `reuses`.
- **Index files** in the Reference repository:
  - the Catalog index has, per entry, the identifier, name, purpose, status and the locations
    of its two files;
  - the Standards index has, per file, the area, the group, the file and the rule prefix;
  - the Devkit index has, per library or scaffolder, the identifier, kind and path. It is the
    list the manifest chooses from.

### Code stage quality bar

- **The Devkit**, built in release 1 and stored in the Reference repository:
  - two backend libraries, uniform error responses (`error-model`) and the Kafka event envelope
    (`event-envelope`);
  - a model Quarkus project, `service-template`, with `./mvnw verify` (formatter, ArchUnit
    layer test, tests, JaCoCo at 80 % of the whole module), the OpenAPI match test and the
    kustomize base with `dev`, `test` and `prod` overlays;
  - a model Angular 19 application, `app-template`, with the design system as thin wrappers
    over Angular Material, ESLint and Stylelint design-system rules, Prettier, Jest at 80 %,
    `jest-axe`, and the static kit;
  - a rename script per template.
- **Tests in Targets.**
  - Unit tests without the framework cover business rules, and `@QuarkusTest` covers
    operations, topics and repositories.
  - Kafka and PostgreSQL come from Dev Services.
  - Catalog services are replaced by WireMock stubs and in-memory connectors, built from their
    `integration.md`.
  - The frontend uses a typed client generated from its Contract copy, tested with
    `HttpTestingController`.
  - There are no end-to-end tests.
- **Product checks in the CI overlay**, required on every code pull request:
  - contract copies equal the approved Contracts (both kinds);
  - OpenAPI match (service);
  - a test per covered `DEP-BR-nnn` and per `EX-nn` of a covered section (service);
  - no REST client or topic matching a Catalog entry outside `reuses` (service). The script
    reads every entry's `integration.md`, which the Agent never sees;
  - `kustomize build` and `kubeconform` on every overlay (service).
  - The last CI job marks a draft ready when every check is green.
- **Cut in the sandbox** (declared Devkit deviations): static analysis, vulnerability scanning,
  the image build, and coverage of changed code only.

### Pull request body and comments (templates of the Skills and the adapter)

- **One body template for every Stage**:
  1. head line: Stage, subject, Agent, owning Roles, and for Roles decided in Jira the Review
     issue and the Proxy reviewer;
  2. a status callout only when needed (`WARNING` for Open questions, `CAUTION` for a red draft,
     `NOTE` once answered);
  3. the Open questions, with Gaps first under "Gap upstream" in fixed headings that the
     workflow parses;
  4. what each owning Role checks;
  5. what is proposed, one row per Artifact (per Task for Code, with the first rendered state
     inline for Design);
  6. collapsed: how your review reaches the Agent, and the Agent record;
  7. the footer: branch, the proposal's commit, product SHA.
  An Amendment's body also links the pull requests it answers and the script-computed list of
  citing Artifacts.
- **Revision reply**:
  - "Revision n of `revision_limit`", for whose review and as which Role;
  - one table per review;
  - "Not changed" and "Open questions left";
  - a note that approvals were dismissed;
  - the collapsed Agent record, commit and product SHA.
- **"Work item stopped"**: the cause, the run, the product SHA and the three ways on. It
  mentions nobody.
- **The Proxy reviewer's review body**: a bold line with the decision, who, as which Role, the
  Review issue, the time and the commit. The holder's comments follow as a quote, then a note
  on images left out and the changelog entry's id. No email address is ever written.

### Jira: Review issues and the `review` workflow (ADR-0014, ADR-0015)

- **Jira configuration**, created by a product script that needs Administer Jira, starting from
  the prototype's setup script:
  - the issue type `Review`, with its own workflow. Its statuses are Waiting for review (To Do),
    Approved and Changes requested (In Progress), Merged and Closed (Done);
  - the transitions Approve and Request changes, limited to the group `aidlc-functional-expert`;
    Request changes requires a comment through a validator;
  - Back to review, Merge and Close, limited to the group `aidlc-product`, which holds the
    product's Jira account;
  - the transition screen and the groups.
  The Automation rule and its token are made by hand from a checklist that ends with a live test
  of Jira's error email.
- **Automation rule**: "Work item transitioned" into Approved or Changes requested, for
  `Review`, then "Send web request" to `workflow_dispatch` of `review` with only the issue key.
  It costs 2 steps a decision. The owner is the operator, with "Notify on error" set.
- **The Review issue**:
  - one per pull request whose Gate has a holder in Jira;
  - labels `aidlc-pr-<repository>-<number>` and `aidlc-run-<code>`;
  - assigned to the holder, with the product's account as reporter;
  - summary `Review: <code> <Stage>, <what it carries>`;
  - an info panel saying what to decide, as which Role, for which commit, how to answer, and to
    expect a confirmation;
  - a table of Artifacts, the Agent's summary and the Open questions;
  - one PDF per Artifact named `<id>_<commit>.pdf`, rendered with a Markdown library and
    headless Chrome. A design proposal's PDF embeds its PNGs.
  - It never links the mirror's issues.
- **Workflow `review`**, home repository, one reconciliation per pull request:
  - `resolve` (`jira`) pairs an issue with its pull request by label, and ends when no owner has
    holders in Jira;
  - `record` (`gate`) verifies and submits;
  - `render` (no environment) produces the PDFs;
  - `issue` (`jira`) creates or updates the Review issue per the event table: open or ready
    creates it; a push brings new PDFs, a new description, the Agent's reply and Back to review;
    a review or a "Work item stopped" comment becomes a comment; closed brings a comment and
    then Merge or Close.
  - The jobs after `resolve` share one concurrency group per pull request.
  - It is woken by the rule's dispatch, a dispatch by hand (issue key, or repository and number)
    and the stubs' repository dispatches.
- **The eight checks of `record`**, in order:
  1. the type is `Review` in the project;
  2. the summary, description and labels were last written by the product's account, and every
     named PDF is attached by it;
  3. the label names an open pull request of the agent App, on an `aidlc/**` branch, in a
     repository of the Run;
  4. the author of the last move is listed for a Role that owns paths the pull request changes;
  5. the issue is still in that status;
  6. the commit shown is the head;
  7. no review carries that changelog entry's id;
  8. a rejection has text.
  - When all pass, it submits the review with `commit_id` set to the commit shown, and posts a
    confirmation comment.
  - When check 7 fails, it does nothing.
  - When any other check fails, it comments the reason and moves the issue Back to review.
  - The review body carries every comment the decider wrote since the issue last entered
    Waiting for review, as plain text.
- **Actor guards**:
  - `review` admits the agent App for repository dispatches, and the Proxy reviewer or the
    operator for workflow dispatches;
  - no other home workflow admits the Proxy reviewer;
  - `revise` admits it for `pull_request_review` only.

### Jira mirror

- It runs only in the home repository, in `jira`, woken by the stubs' dispatches. It reconciles
  the whole Run of the named Delivery repository after checking that it is one, reading from
  `main` of it and of its Targets.
- **What becomes what**:
  - an epic becomes an Epic, a story a Story under it, and a Task a Sub-task under its story;
  - each is keyed by the label `aidlc-<id>`, plus `aidlc-run-<code>`;
  - the entity property `aidlc` (identifier, repository, source SHA) is a guard, not a key;
  - Jira keys are never written back.
- **Fields written**:
  - the summary `<id> <title>`;
  - a minimal description, "Mirrored from <URL>. Change it by pull request.";
  - the parent, its own labels, the defaults of required fields, and moves to Done.
  Nothing else is ever touched.
- **Remote links** with a `globalId` of the form `aidlc:<repo>:<id>:<kind>[:<target>]`:
  - every issue links its Artifact on `main` and the approving pull request;
  - a Story also links its code pull requests (marked resolved when merged) and its decisions;
  - an Epic also links its design proposal.
- **Status**:
  - a Sub-task moves to Done when its story's `aidlc/code/<story>` pull request is merged on its
    Target;
  - a Story moves when all its Sub-tasks are Done, and an Epic when all its stories are;
  - transitions are chosen by status category, and issues never move back.
- **Robustness**:
  - an issue whose identifier left `main` gets `aidlc-removed`, never a deletion;
  - Review issues are excluded from the run query;
  - a run retries with backoff, honouring `Retry-After`;
  - one run at a time per Delivery repository;
  - a dry-run input prints the calls and writes nothing;
  - nobody is notified on failure.

### Measuring: the `report` workflow

- It runs in the home repository with the Delivery repository as input, dispatched by hand or by
  the evaluation that finds the Run over. Its output is a job summary plus an artifact with
  `report.md` and `metrics.json`. Every rate shows its counts. There are no target values, and
  Jira is not a source.
- **Lead time**: from the Delivery repository's first commit to the merge of the Run scope's
  last code pull request. Per Work item, from its first pull request to its merge, split into
  agent time (the sum of its Agent records) and Gate wait.
- **First-pass approval** over six types (Planning, Architecture, Stories, Design, Code on a
  service, Code on an app):
  - a Work item has it when merged with no Revision, only App commits on its branch, and one
    pull request on its branch;
  - the denominator is merged plus stopped Work items;
  - mean Revisions and the Open questions of first proposals are shown next to it;
  - Amendments and Contract Code Work items are counted only in their own section.
- **Coverage**: the job checks out each Target's `main`, builds it, and reads JaCoCo or Jest
  whole-module line coverage.
- **Reuse**:
  - the Catalog rate is `reused / (reused + rejected)` from the consultation;
  - realised reuse is the `reuses` entries actually called by code on `main`, with the same
    match as the CI check;
  - Devkit reuse is the Devkit libraries among each Target's build dependencies.
- **Traceability**: per `DEP-BR-nnn` covered by the slice epic, the chain is complete when:
  - an epic and a story cover it;
  - the story has a Task and its `decisions` exist;
  - an `Implements:` commit for one of its Tasks exists;
  - a test carries the rule's identifier.
  The report lists the missing links, the script-checked floor and the rule-test check.
- **Extra sections**:
  - planted cases 1, 2 and 4 checked by script, cases 3 and 5 marked to check by hand;
  - Agent usage per Stage, with utilization deltas;
  - Gaps, Amendments and Clarifications per kind of Artifact.

### Documents for people

- **Product documentation**, `docs/how-it-works/`, written with the build and corrected after
  the slice:
  - pages: README index, overview, repositories, run and next work, gate, amendments, jira,
    agents and runtimes, guardrails and audit, measuring, testing, reference;
  - eight hand-written Mermaid diagrams:
    1. the Stages flowchart;
    2. the Gate loop sequence;
    3. the Revision sequence;
    4. the Amendment sequence;
    5. the Jira path sequence;
    6. the repositories flowchart;
    7. the Work item state diagram;
    8. the Runtime adapters flowchart;
  - `reference.md` is generated by a TypeScript generator from `product/`, committed, and kept
    equal by `test`. It shows the Approval matrix, every Agent definition field, `product.yaml`
    settings and the Role mappings of both environments;
  - hand-written pages never repeat a value: they link `reference.md`, the ADRs and the
    glossary.
- **Adoption guide**, `docs/adoption/`, written once after the slice:
  - pages: README, prerequisites, github, jira, runtime, roles, operating a Run, writing the
    inputs;
  - numbered procedures with a "done when" check per step, and every step marked Verified,
    Unverified or Corporate only;
  - an acceptance checklist that absorbs step 4 of ADR-0013 and links the Roadmap's Wave 0;
  - a table "What the sandbox did differently";
  - it describes the corporate target state only.
- **Roadmap**, `docs/roadmap.md`, written after the slice, with the classification of "Enterprise
  roadmap from the cuts":
  - three levels plus the sandbox mark, and promotion rules;
  - Wave 0 Before production (11 Early checks, 12 Blockers), Wave 1 Operable (16 Accepted risks
    with their signing Role), Wave 2 Wider reach, Wave 3 Many runs and Wave 4 Learning;
  - Unscheduled and Not planned lists;
  - one Mermaid diagram of the dependencies between waves.
  The register of cuts stays the index and gets no level column.
- **Root `README.md`** of the home repository: one paragraph and links to the three documents,
  the ADRs and the glossary.
- **`CLAUDE.md` rule**: a pull request that changes `product/` or `.github/` updates the
  affected pages of the Product documentation and the Adoption guide in the same pull request.

### Sandbox housekeeping that is part of the build

- Set Actions retention to 90 days in the organization and in every baseline.
- Grant the agent App the organization permission Members read.
- Grant `functional-expert` write where it must count as code owner.
- Keep usage credits off on the subscription, checked once by hand.
- Remove `ANTHROPIC_API_KEY` from the environments until the `gh-aw` proof run.
- Renew the organization interaction limit when it expires.
- Move `synthetic-inputs/` into the Reference repository and tag it. The planted cases' key
  stays under `.scratch/`.
- Put the organization-level setup checklist next to the sandbox environment file.

## Testing Decisions

- **What a good test is here**: it exercises external behaviour, meaning what a script decides
  given what GitHub and Jira returned, and never how it decides. Every script is a pure core
  that turns a snapshot into a list of intended actions, plus a thin executor that reads the
  snapshot and applies them. Tests call the core only, with hand-written JSON fixtures shaped
  like the answers the prototypes saw and typed like the snapshot. There are no live
  recordings, and one test case per rule named in a ticket or an ADR (ADR-0017).
- **Language and runner**: TypeScript on Node.js 24 with type stripping and erasable syntax only
  (no `enum`, `namespace` or parameter properties; imports with `.ts`). The runner is
  `node:test`, with `tsc --noEmit` over scripts, tests and fixtures.
- **Modules tested at their core** (the seams confirmed with the developer):
  1. **"next work"**: every row of the start table, ordering, the frontend wait, structural
     limits, Run over, Gaps starting Amendments, one open Amendment per Artifact, the Revision
     after a merged Amendment, blocked dependants, Contract propagation, and the stopped states
     with `revision_limit`.
  2. **The path check**: `writes` with placeholders resolved from the Work item, minus the
     protected paths; agent configuration found in a checkout.
  3. **The definition-to-flags translation** of the Claude Code adapter: tools, commands, the
     fixed denials, model, effort, `max_turns`, `timeout`.
  4. **`review`**: each of the eight checks of `record`, the comment text gathered since the last
     Waiting for review, and the writes that bring the Review issue in line for each event.
  5. **The Jira mirror**: issue mapping, labels, remote links, Done propagation, never moving
     back, `aidlc-removed`, Review issues excluded.
  6. **The Specification index and format contract**, run on the real synthetic specification
     plus fixtures of non-conforming ones.
  7. **Artifact scripts**: the `covers` coverage check, the Catalog consultation check, the
     traceability check, and the list of Artifacts that cite an amended one.
  8. **The CI overlay checks**: contract copies, the rule and example test check, Catalog calls
     outside `reuses`.
  9. **The run report**: each criterion's definition, and planted cases 1, 2 and 4.
  10. **Generators against golden files** made from the real `product.yaml` and Agent
      definitions: CODEOWNERS, rulesets, `reference.md`. One command regenerates them. The
      `gh-aw` workflows keep their drift check plus `gh aw compile`.
- **Static checks**:
  - `actionlint` on every home workflow;
  - an invariants script that every Agent job uses `agent`, carries the login guard and has
    minimal `permissions`, that there is no `pull_request_target`, that actions are pinned by
    SHA and that stubs pass `secrets: inherit`;
  - schema checks of the configuration and the six Agent definitions (`model`, `effort`, tools,
    commands, existing Skills, `reads` against the index files, `writes` agreeing with the path
    check, limits present);
  - a structure check of every Skill (steps, template, self-check);
  - the invariant that nothing under `product/` links to or names `docs/how-it-works/`,
    `docs/adoption/` or `docs/roadmap.md`.
- **The workflow `test`** runs all of the above on `pull_request` and `push` to `main`, with no
  secret and no environment. The `main` ruleset requires it. Changes to `product/` and
  `.github/` go through pull requests; the admin bypass stays for `.scratch/` and `docs/`.
- **Not tested on their own**: executors and workflows end to end. The Run of the Vertical slice
  in the sandbox is their only test. A fixture that drifted from a real API shape is fixed when
  the Run finds it.
- **Agents** are checked only by the five planted cases, read in the run report. When a Skill
  changes, the developer re-runs that Stage by hand on the slice.
- **Live verifications** that belong to the build:
  - the canary run proving the Agent's clean view (a planted `CLAUDE.md` and
    `.claude/skills/canary/` must not appear in the transcript);
  - Docker under the subprocess scrub on the first Code run;
  - the App requesting a team's review on the first red draft;
  - the Jira error email in the setup checklist;
  - the single `gh-aw` proof loop.
- **Prior art**: the repository has no product code yet. The closest prior art is in the
  prototypes on the archived branches:
  - `prototype/gate-loop-walking-skeleton` (gate loop and adapter shape);
  - `prototype/review-issue-in-jira` (Review issue builder and Jira setup script);
  - `prototype/reviewer-experience-on-github` (body and reply templates);
  - `prototype/design-proposal-form` (mocks, static kit, renderer);
  - the walking-skeleton branches of "Cross-repository gate loop" and "Jira approval walking
    skeleton".
  Also `.scratch/release-1/assets/worked_examples.py` for checking examples against the
  specification.

## Out of Scope

- **Ruled out of release 1** (the map's Out of scope):
  - the evaluation stage;
  - deploying to EKS (descriptors are generated and validated, no cluster is touched);
  - the move to the corporate environment itself (only the Adoption guide is written);
  - running the Copilot runtime in the sandbox;
  - Amazon Bedrock;
  - the whole fixed asset management domain;
  - reverse engineering COBOL;
  - specifications larger than a context window;
  - running Catalog microservices;
  - integration between Runs;
  - extending a Catalog microservice owned elsewhere.
- **Cut for speed.** The [register of cuts](cuts.md) is authoritative and holds 74 rows; the
  Roadmap orders them. The main ones that shape this build:
  - only one epic goes beyond Planning, and an epic without a user interface is not carried to
    code;
  - only new Targets; no event after provisioning;
  - no auto-merge, no merge from Jira, no global agent limit, no automatic correction of a red
    draft, no migration of stubs, no product tag pinned per Run;
  - only the Functional Expert decides from Jira, and only at Planning, with no line comments,
    no per-epic remarks, no change of mind after Approve, and no dedicated repository for the
    call from Jira;
  - the mirror copies no bodies, sends no notification, never sets In Progress, and does not use
    GitHub for Atlassian;
  - no network allow-list for the Agent's Bash; no drift check of repository settings; no
    `zizmor`;
  - no `replay` runtime and no regression suite of Agents;
  - no end-to-end tests between frontend and microservice; no AsyncAPI conformance script; the
    four sandbox Devkit deviations;
  - no check that a pull request body follows its template, and no shared review guide;
  - no subagents; no `copilot -p` fallback; the slice is not run on `gh-aw`; the Agent record on
    `gh-aw` is incomplete;
  - no Devkit consultation record and no computed reading list;
  - no target values for the criteria;
  - no dark theme, second width, Figma or preview deployment for designs;
  - no documentation site, no screenshots, no generated diagrams, no input templates, no
    corporate setup script, no translations;
  - no cost estimates or per-item dependencies in the Roadmap.

## Further Notes

- **Order of work.**
  - The Product and its Product documentation are built together, each pull request writing the
    page of the mechanism it builds.
  - The Vertical slice is then run on the Claude Code adapter: one epic with a user interface,
    chosen by the developer after the Planning Gate. Expect about 12 proposals and 24 executions
    over several five-hour windows; the Gates are the only pace.
  - After Planning and Architecture, the developer reads their utilization deltas and
    extrapolates Code before approving Architecture.
  - The one `gh-aw` proof loop comes at the end of the build.
  - After the slice: the `report`, one correcting pass over the Product documentation, then the
    Adoption guide and the Roadmap. Model, effort and limits are tuned once by hand.
- **The Gate passed from Jira in the slice** is Planning. The developer approves the Plan and
  epics on GitHub as Product Manager, and the account "Functional Expert (sandbox)" approves the
  epics from Jira. `functional-expert` holds only the Proxy reviewer, so the merge really waits
  for Jira.
- **One person plays every Role** in the sandbox.
  - One approval satisfies several code-owner teams and `required_reviewers` rules, so a Role is
    a request, not an enforced separation.
  - The developer pushes documents and the map to `main` through the admin bypass, and keeps
    "green before merge" for `product/` and `.github/` as a discipline.
  - The Agent workflows' actor guard admits only the developer's login.
- **Unverified, to be settled by the build:**
  - an Agent job started by `push` to `main`;
  - start-run running Planning against a repository it has just created;
  - two evaluations racing for one branch;
  - `head.ref` in review events;
  - a `notify` job after a `timeout-minutes` kill;
  - what a usage-limit stop prints;
  - Docker under the scrub;
  - the App requesting a team's review with Members read;
  - the machine account as `actor` of the rule's dispatch;
  - the changelog naming the author of label and attachment changes;
  - an approval with an outdated `commit_id`;
  - type stripping on `setup-node` 24 and Octokit's types under erasable syntax;
  - `gh aw compile` with no secret;
  - reading Gaps reliably from Agent-written bodies;
  - the evaluation at the end of a publishing run starting work in another repository.
  Each one found wrong is fixed in place and recorded in the ticket that decided it.
- **Every answer and page ends with Portability.** In the corporate environment:
  - repositories are private and rulesets become one organization ruleset;
  - the Runtime is `gh-aw` on Copilot after ADR-0013's checklist;
  - each Role decided in Jira needs its own paid machine account;
  - the real Standards, Catalog, Devkit and scaffolders replace the synthetic ones without
    touching a Skill;
  - the Jira configuration is mapped by id and installed by an administrator.
- **Never write the real company name** or its business specifics anywhere. The company is
  Northwind Lending and the Product Northwind AI-SDLC. All repository content is in English.
- **`product.yaml` location**: "Product configuration" places it under `product/config/`. Where
  ADR-0017 and "How the product itself is tested" write `product/product.yaml`, read that as
  shorthand.
- **The synthetic inputs' final home** is the Reference repository. Where the Adoption guide
  points input authors to `synthetic-inputs/` as worked examples, it links the Reference
  repository's copies.
