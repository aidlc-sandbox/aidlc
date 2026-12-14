# The repositories of a Run

A Run never writes to the repository that holds the Product. It lives in repositories of its
own, and the Product reaches them through stubs
([ADR-0008](../adr/0008-runs-live-outside-the-home-repository.md)). There are four kinds, each
defined in the [glossary](../../GLOSSARY.md#environments):

- the **Home repository** holds the Product: its configuration, scripts and workflows;
- the **Reference repository** holds the functional specifications waiting for their Run and
  the Reference material, read at the tag that the environment file pins;
- one **Delivery repository** per Bounded context holds its specification and every Artifact
  of its Run except code;
- one **Target repository** per microservice or frontend application holds that Target's code.

```mermaid
flowchart LR
  operator([Operator]) -- "start-run dispatch" --> startrun
  subgraph home [Home repository]
    startrun[start-run]
    reusable[aidlc reusable workflow]
    evaluate[evaluate and agent reusable workflows]
    checks[delivery-checks reusable workflow]
    tchecks[target-checks reusable workflow]
    receivers[provisioning, Jira mirror, review, report]
  end
  subgraph reference [Reference repository, pinned tag]
    specs[/Functional specifications/]
    standards[/Standards index/]
    devkit[/Devkit templates and libraries/]
  end
  subgraph delivery [Delivery repository]
    dstub[Stubs]
    dspec[/Specification and its index/]
    artifacts[/Artifacts/]
  end
  subgraph targets [Target repositories]
    tstub[Stubs naming the Delivery repository]
    code[/Code and Contract copies/]
  end
  specs -- copied, frozen --> dspec
  standards -- "the code is no Standards prefix" --> startrun
  startrun -- "creates, provisioning App" --> delivery
  startrun -- "Planning opens the Plan pull request, agent App" --> artifacts
  dstub -- "calls at main, secrets: inherit" --> reusable
  dstub -- "calls at main" --> checks
  tstub -- "calls at main, secrets: inherit" --> reusable
  tstub -- "calls at main" --> tchecks
  reusable -- "calls" --> evaluate
  evaluate -- "claims branches, opens Work item pull requests, agent App" --> artifacts
  evaluate -- "claims branches, opens Work item pull requests, agent App" --> code
  reusable -- "repository dispatches, agent App" --> receivers
  evaluate -- "report dispatch, agent App" --> receivers
  receivers -- "provisioning creates, provisioning App" --> targets
  devkit -- "template renamed, without its example" --> code
  artifacts -- "approved Contracts copied" --> code
```

## Starting a Run

The operator starts a Run with one dispatch of the home repository's `start-run` workflow. It
names three things: the Bounded context in kebab-case, which becomes the Delivery repository's
name; its code, which qualifies every identifier of the Run; and the path of its functional
specification in the Reference repository. The script is `product/scripts/start-run.ts`: a
pure core that decides everything from what the dispatch named and what the repositories hold,
and an executor that applies it.

**`validate`** writes nothing: its only secret is the agent App's key, with which it mints
read-only tokens. It reads the environment file that the home repository's `AIDLC_ENVIRONMENT`
names, checks out the Reference repository at its pinned tag with a token narrowed to it, asks
whether the Delivery repository exists with a token that reads only the organization's
repositories' metadata (none can name a repository that does not exist), and refuses
the Run, listing every reason it finds and creating nothing, when:

- the dispatch does not come from the operator, as actor and as triggering actor, or not from
  `main`;
- the Bounded context cannot name a repository, or a repository of that name already exists:
  start-run only ever creates, an existing name is an error and never an overwrite;
- the code is not upper-case letters and digits, or equals the prefix of a Standards file in
  the Reference repository's Standards index, so that `<code>-…` could name both a rule of
  the Standards and an Artifact of the Run;
- the environment file has no value yet for a `github` setting the Run needs;
- the specification path leaves the Reference repository, does not name a Markdown file, or
  holds no file at the pinned tag;
- the specification breaks the [format contract](specification.md#the-format-contract): each
  problem is reported with its line. The contract is checked under an accepted code only,
  because under a refused one every rule would be refused too;
- the delivery skeleton holds agent configuration, which no Run repository may carry.

**`create`** runs only for the operator, in the `provisioning` environment, which admits only
`main`. It checks out the Reference repository and plans again with the provisioning App's
token, which sees private repositories too, then:

1. creates the repository with the visibility of the environment file, the baseline's merge
   methods and its collaborator-only settings;
2. pushes the first commit: the delivery skeleton (`product/skeletons/delivery/`, with the
   home repository's name filled in) and the CODEOWNERS derived from the Approval matrix
   ([Who approves what](ownership.md));
3. pushes the second commit: the specification, unchanged, and its Specification index,
   together, so that every identifier cited later refers to one exact text;
4. gives the baseline's access to the team of every Role that owns a path of the delivery kind, applies
   the derived `main` ruleset, creates the `agent` environment with its branch policy and
   Actions retention;
5. writes the `agent` environment's secrets: the agent App's credentials and the model token of
   the Runtime and engine the environment file names (the Claude subscription's token for the
   Claude Code adapter, an API key for `gh-aw` on `engine: claude`, the Copilot token for `gh-aw`
   on `engine: copilot`), which the `provisioning` environment holds for that purpose. A token
   the environment file's Runtime needs and `provisioning` lacks fails the job.

**`planning`** then calls the Claude Code adapter, the reusable workflow `agent`, in the home
repository's own `agent` environment, and the Planning Agent opens the Plan pull request in the
new repository ([Agents and Runtimes](agents-and-runtimes.md)). Start-run runs it itself
because the first Work item of a Run follows no Gate: every later one is started by an
evaluation of the Run after a merge ([The Run and "next work"](run-and-next-work.md)).
**`evaluate`** ends start-run with one such evaluation, as every run that publishes does.

Both commits are pushed before the ruleset exists, because the baseline's ruleset admits no
bypass actor. The
values the baseline applies are on the [reference page](reference.md#baseline-per-kind-of-repository). If `create`
fails after creating the repository, the repository stays as it is: delete it and dispatch
again.

## Provisioning the Target repositories

The repository manifest, `docs/repositories.yaml`, is an Artifact of the Architecture pull
request: it names each Target, its kind (`service` or `app`), its repository, the Devkit
scaffolder it starts from, the Targets whose Contracts it consumes and the decision that
motivates it ([Artifact checks](artifact-checks.md)). The Roles that own it in the Approval
matrix approve it ([reference](reference.md#approval-matrix),
[Who approves what](ownership.md)), so no Target repository exists that they did not
approve. When the merge reaches `main`, the Delivery repository's stub sends the `provisioning`
dispatch (below), and the home repository's `provisioning` workflow creates every Target
repository that does not exist yet. The script is `product/scripts/provisioning.ts`, a pure core
and an executor like start-run's, and the two share the code that creates a repository and
applies its baseline.

Nothing in the dispatch is trusted. It only names the Delivery repository, and **`validate`**,
which writes nothing, refuses everything and creates nothing when:

- the dispatch comes from anyone but the agent App, which the stubs send it with, or the
  operator, who may send it again by hand as a recovery; or not from `main`;
- the repository it names is not a repository of the organization, or not a Delivery repository
  of this Product (its `aidlc` stub does not call the home repository);
- that repository's `main` does not require code-owner review, so a manifest there has passed
  no Gate;
- the manifest at `main` does not validate against its schema, or fails what the Architecture
  check of the manifest checks: its scaffolders, decisions and Contracts must exist, at the
  Reference repository's pinned tag;
- a scaffolder is not a `scaffolder` row of the Devkit index;
- a Target's repository name exists and is not already a Target of this Delivery repository.
  Provisioning only creates: an existing name is an error, never a takeover. A Target whose
  repository exists and whose stub names this Delivery repository was provisioned before, and
  is left alone, so a second dispatch creates only what is new.

For each new Target it runs the scaffolder's rename script from the Reference repository at the
pinned tag, with `--without-example`, and plans one first commit:

- the Devkit template, renamed for the Target and without the template's example, which stays in
  the Devkit as the pattern Code follows;
- for a service, its own approved Contract, copied unchanged into `src/main/contracts/`;
- the copies of the Contracts it consumes, unchanged, in `contracts/<provider>/`;
- the product's overlay (`product/skeletons/target-overlay/`): the two stubs below;
- the CODEOWNERS derived for its kind ([Who approves what](ownership.md)).

A scaffolder that would write the overlay, a Contract copy or agent configuration is refused.
Contract copies and the overlay are protected paths, which no Agent may write
([Guardrails and audit](guardrails-and-audit.md)).

**`create`** runs only for an admitted dispatch, in the `provisioning` environment, and only
when there is something to create. It plans again with the provisioning App's token, which sees
private repositories too, creates each repository, pushes its first commit, then applies the
baseline of its kind as start-run does for a Delivery repository: team access, the derived
ruleset, the `agent` environment with its branch policy and secrets, and Actions retention.
Nothing starts when it finishes. No pull request is opened, so nobody reviews a skeleton, and Code finds the repository when its story's Gate has passed
([The Run and "next work"](run-and-next-work.md)). If `create` fails after creating a
repository, delete it and send the dispatch again.

The template's own checks pass on the first commit: the Devkit makes sure of it, by building
both templates renamed without their example in its own CI.

## Stubs

A stub is a workflow of a Run repository with no logic. It calls a reusable workflow of the
home repository at `@main` and passes `secrets: inherit`; without it the callee resolves the
caller's `agent` environment with empty secrets. A fixed product therefore reaches every Run at
its next event, and stubs are never migrated, so the events a stub listens to are the whole
contract between a Run repository and the Product. The `aidlc` stub also grants its callee
write on contents, issues and pull requests: a called workflow may not ask for more than its
caller grants, even in a job it skips, and the `gh-aw` adapter's generated jobs ask for that
([Agents and Runtimes](agents-and-runtimes.md#how-the-gh-aw-adapter-runs-an-agent)). Every other
job of the Product reads with the run's token and writes with an App's. The stubs written before
that adapter granted read only, and were changed once when it landed. The Delivery repository
has two:

- **`aidlc`** passes every event that can concern the Run to the reusable workflow `aidlc`: a
  push to `main`, a dispatch with no inputs and an Amendment's pull request closed without a
  merge, which wake an [evaluation of the Run](run-and-next-work.md#what-wakes-an-evaluation),
  pull request events, reviews and comments.
- **`checks`** runs the Delivery repository's required checks from the reusable workflow
  `delivery-checks`: the index-freshness check, which fails when the specification changed
  without its index, and the [Artifact checks](artifact-checks.md#where-they-run) of the Plan,
  the Catalog consultation, the architecture decisions, the manifest, the stories, the design proposals and the
  Retrospective. GitHub
  names a check of a called workflow `<stub job> / <check job>`, and that is the name the
  ruleset requires; the list is on the [reference page](reference.md#baseline-per-kind-of-repository).

A Target repository has the same two, written by provisioning:

- **`aidlc`** calls the same reusable workflow and names the Delivery repository whose Run the
  Target belongs to, so that an event of the Target wakes an evaluation of that Run.
- **`checks`** is the CI overlay. It calls the reusable workflow `target-checks` with the
  Target's kind, which runs the Devkit template's own checks: for a service, the Devkit
  libraries installed from the Reference repository at the pinned tag, then the template's
  Maven build; for an app, the template's build, lint and tests. Next to them it runs the
  product's own checks on code. Its last jobs mark a draft code pull request ready once every
  check has passed, or name the failed checks of a red one and ask its owning team: see
  [The code quality bar](agents-and-runtimes.md#the-code-quality-bar).

A called workflow runs in its caller's context: `github.*`, its token and the `agent`
environment are the caller's, and only `job.workflow_repository` and `job.workflow_sha` name
the home repository and the commit it runs from. The product's scripts are checked out at that
commit. The caller's variables are the caller's too, so a called workflow cannot read
`AIDLC_ENVIRONMENT`; it takes the one environment file whose organization is the caller's.

### Repository dispatches

The reusable workflow `aidlc` turns some events into `repository_dispatch` events to the home
repository, where the workflows that need the home repository's own environments run. Its
`guard` job holds no secret and decides what to send (`product/scripts/stub-dispatches.ts`);
its `dispatch` job sends it with the agent App's token.

| Event in the Run repository | Dispatch |
| --- | --- |
| push to `main` of a Delivery repository | `jira-mirror` |
| the same push, when it changes the repository manifest | `provisioning` |
| pull request on an `aidlc/**` branch opened, marked ready, pushed to or closed | `review` |
| review submitted on such a pull request | `review` |
| the agent App's "Work item stopped" comment, or a Revision's reply, on a pull request | `review` |
| code pull request of a Target repository merged | `jira-mirror`, naming its Delivery repository |

The evaluation that finds the Run over sends one more, `report`, from its own job
([Measuring a Run](measuring.md#when-it-runs)).

A dispatch only wakes its receiver. Its payload names a repository and, for `review`, a pull
request; the receiver reads everything again from protected `main` and trusts nothing else.
The `dispatch` job holds the agent App's key, so it carries an actor guard like every job in
the `agent` environment. It admits the operator, the agent App itself and, for a review only,
the Proxy reviewers, whose one gesture is the review that records a Jira decision. The App is
admitted because its own events (a pull request opened, a Revision pushed and its reply, a
stopped Work item) are the ones the `review` workflow must hear about. A Revision's reply wakes
it as well as its push, because the reply comes after the push.

`provisioning` has its receiver, described above; `review` and the Jira mirror's receiver,
`jira-mirror`, are described on the [Jira](jira.md#the-review-workflow) page
([the Jira mirror](jira.md#the-jira-mirror)).

### Revisions

The reusable workflow `aidlc` also starts a Revision, in its own `revise` job rather than
through a dispatch: a "Request changes" review on a pull request whose branch is a Work item
branch calls the Claude Code adapter in the Run repository's context, with its `agent`
environment ([What happens at a Gate](gate.md#a-revision)). A review event runs on the pull
request's merge ref, which is why that environment admits merge refs
([baseline](reference.md#baseline-per-kind-of-repository)).

## Portability

In the corporate environment one organization ruleset, targeted by a custom property, replaces
the ruleset that start-run creates in each repository, and the Run repositories' visibility
comes from the corporate environment file. When they are private, a private caller needs the home
repository's Actions access setting opened to the organization before its stubs can call the
reusable workflows, and a private home repository must also be readable by the callers' tokens
for the reusable workflows to check out the product's scripts, which waits for the first
corporate Run ([GitHub](../adoption/github.md), step 9). The organization of the corporate
environment file must be the one the Run repositories live in, because called workflows choose
their environment file by it.

Every other read of another repository already takes the agent App's read-only token, narrowed
to what it reads, so private repositories change nothing here: start-run's and provisioning's
`validate` check out the Reference and the Delivery repositories with it, provisioning's reads
the Targets the manifest names with a read-only token for the organization, since they may not
exist yet, and the `target-checks` workflow checks out the Delivery repository, the Catalog and,
in `devkit-sources`, the Devkit, which `devkit` builds holding no secret. Its builds download from Maven Central and the npm registry, which a corporate
network may replace with a mirror.
