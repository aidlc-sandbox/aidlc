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
    checks[delivery-checks reusable workflow]
    receivers[provisioning, Jira mirror, review]
  end
  subgraph reference [Reference repository, pinned tag]
    specs[/Functional specifications/]
    standards[/Standards index/]
  end
  subgraph delivery [Delivery repository]
    dstub[Stubs]
    dspec[/Specification and its index/]
    artifacts[/Artifacts/]
  end
  subgraph targets [Target repositories]
    tstub[Stub naming the Delivery repository]
    code[/Code/]
  end
  specs -- copied, frozen --> dspec
  standards -- "the code is no Standards prefix" --> startrun
  startrun -- "creates, provisioning App" --> delivery
  startrun -- "Planning opens the Plan pull request, agent App" --> artifacts
  dstub -- "calls at main, secrets: inherit" --> reusable
  dstub -- "calls at main" --> checks
  tstub -- "calls at main, secrets: inherit" --> reusable
  reusable -- "repository dispatches, agent App" --> receivers
  receivers -- "provisioning creates" --> targets
```

## Starting a Run

The operator starts a Run with one dispatch of the home repository's `start-run` workflow. It
names three things: the Bounded context in kebab-case, which becomes the Delivery repository's
name; its code, which qualifies every identifier of the Run; and the path of its functional
specification in the Reference repository. The script is `product/scripts/start-run.ts`: a
pure core that decides everything from what the dispatch named and what the repositories hold,
and an executor that applies it.

**`validate`** holds no secret. It reads the environment file that the home repository's
`AIDLC_ENVIRONMENT` names, checks out the Reference repository at its pinned tag and refuses
the Run, listing every reason it finds and creating nothing, when:

- the dispatch does not come from the operator, as actor and as triggering actor, or not from
  `main`;
- the Bounded context cannot name a repository, or a repository of that name already exists:
  start-run only ever creates, an existing name is an error and never an overwrite;
- the code is not upper-case letters and digits, or equals the prefix of a Standards file in
  the Reference repository's Standards index, so that `<code>-…` could name both a rule of
  the Standards and an Artifact of the Run;
- the specification path leaves the Reference repository, or holds no file at the pinned tag;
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
5. writes the `agent` environment's secrets: the Claude token and the agent App's credentials,
   which the `provisioning` environment holds for that purpose.

**`planning`** then calls the Claude Code adapter, the reusable workflow `agent`, in the home
repository's own `agent` environment, and the Planning Agent opens the Plan pull request in the
new repository ([Agents and Runtimes](agents-and-runtimes.md)). Start-run runs it itself
because the first Work item of a Run follows no Gate: every later one is started by an
evaluation of the Run after a merge ([The Run and "next work"](run-and-next-work.md)).
**`evaluate`** ends start-run with one such evaluation, as every run that publishes does.

Both commits are pushed before the ruleset exists, because the ruleset has no bypass. The
values the baseline applies are on the [reference page](reference.md#baseline-per-kind-of-repository). If `create`
fails after creating the repository, the repository stays as it is: delete it and dispatch
again.

## Stubs

A stub is a workflow of a Run repository with no logic. It calls a reusable workflow of the
home repository at `@main` and passes `secrets: inherit`; without it the callee resolves the
caller's `agent` environment with empty secrets. A fixed product therefore reaches every Run at
its next event, and stubs are never migrated, so the events a stub listens to are the whole
contract between a Run repository and the Product. The Delivery repository has two:

- **`aidlc`** passes every event that can concern the Run to the reusable workflow `aidlc`: a
  push to `main` and a dispatch with no inputs, which wake an
  [evaluation of the Run](run-and-next-work.md), pull request events, reviews and comments.
- **`checks`** runs the Delivery repository's required checks from the reusable workflow
  `delivery-checks`: the index-freshness check, which fails when the specification changed
  without its index, and the [coverage check](artifact-checks.md#coverage) of the Plan. GitHub
  names a check of a called workflow `<stub job> / <check job>`, and that is the name the
  ruleset requires; the list is on the [reference page](reference.md#baseline-per-kind-of-repository).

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
| the agent App's "Work item stopped" comment on a pull request | `review` |
| code pull request of a Target repository merged | `jira-mirror`, naming its Delivery repository |

A dispatch only wakes its receiver. Its payload names a repository and, for `review`, a pull
request; the receiver reads everything again from protected `main` and trusts nothing else.
The `dispatch` job holds the agent App's key, so it carries an actor guard like every job in
the `agent` environment. It admits the operator, the Proxy reviewers and the agent App itself,
because the App's own events (a pull request opened, a Revision pushed, a stopped Work item)
are the ones the `review` workflow must hear about.

The receivers are built after start-run. Until they are, the reusable workflow sends
dispatches that nothing receives.

### Revisions

The reusable workflow `aidlc` also starts a Revision, in its own `revise` job rather than
through a dispatch: a "Request changes" review on a pull request whose branch is a Work item
branch calls the Claude Code adapter in the Run repository's context, with its `agent`
environment ([What happens at a Gate](gate.md#a-revision)). A review event runs on the pull
request's merge ref, which is why that environment admits merge refs
([baseline](reference.md#baseline-per-kind-of-repository)).

## Portability

In the corporate environment Run repositories are private and one organization ruleset,
targeted by a custom property, replaces the ruleset that start-run creates in each repository;
the visibility comes from the corporate environment file. A private caller needs the home
repository's Actions access setting opened to the organization before its stubs can call the
reusable workflows, and a private home repository must also be readable by the callers' tokens
for the reusable workflows to check out the product's scripts; `validate` must check out a
private Reference repository with a token that can read it. The organization of the corporate environment file must be the one the
Run repositories live in, because called workflows choose their environment file by it.
