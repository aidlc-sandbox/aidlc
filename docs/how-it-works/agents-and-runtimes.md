# Agents and Runtimes

An [Agent](../../GLOSSARY.md#workflow) is written once, independently of the
[Runtime](../../GLOSSARY.md#environments) that runs it, and a
[Runtime adapter](../../GLOSSARY.md#environments) turns it into what that Runtime needs
([ADR-0006](../adr/0006-agents-are-defined-once-only-the-claude-code-adapter-is-built.md)). The
sandbox runs the Claude Code adapter, which runs the Claude Code CLI itself, in the shape of
`gh-aw` ([ADR-0007](../adr/0007-the-claude-code-adapter-runs-the-cli-in-the-shape-of-gh-aw.md)).
Release 1 also builds the `gh-aw` adapter, generated from the same definitions, for the
corporate environment on GitHub Copilot
([ADR-0013](../adr/0013-release-1-builds-both-runtime-adapters.md)). The environment file's
`runtime` picks one ([reference](reference.md#environments)). This page starts with what an
Agent is made of, then how each adapter runs one.

## What an Agent is made of

- **The Agent definition**, one Markdown file per Agent under
  [`product/agents/`](../../product/agents/). Its front matter says how the Agent runs: model,
  effort, Skills, tools, commands, what it reads of the Reference repository, what it may write,
  and its limits. Every field and every definition's values are on the
  [reference page](reference.md#agent-definitions). Its body is the job: the inputs, what to
  deliver, and when it is done.
- **Its Skills**, under [`product/skills/`](../../product/skills/), one per kind of
  [Artifact](../../GLOSSARY.md#workflow), plus `test-first`, the method both Code Agents share:
  numbered steps, templates of the Artifact and of the
  pull request body, and a self-check that runs the product's own scripts for whatever a script
  can check. Skills hold method and never a Standard, so they name no library, version or
  convention. Where each was read from is in
  [`product/skills/PROVENANCE.md`](../../product/skills/PROVENANCE.md).
- **The [Product instruction file](../../GLOSSARY.md#workflow)**,
  [`product/AGENTS.md`](../../product/AGENTS.md): the rules every Agent follows, whatever its
  Stage. Its folders and tools, identifiers and front matter, marked assumptions and
  [Open questions](../../GLOSSARY.md#workflow), [Gaps](../../GLOSSARY.md#workflow), and the
  shape of the pull request body file. It also tells the Agent to leave git to the adapter.
  Its tools name the shell forms the CLI refuses and what to use instead: the file tools for
  reading, searching and writing, one allowed command with no chaining, redirection, loop or
  variable, and Grep on the file of a long output rather than a filter.

The static checks of the `test` workflow refuse a definition that its schema refuses, that
names a Skill that does not exist, a command prefix that cannot become an allow rule, a
`writes` glob the path check cannot read, or a kind of Reference material that no index file of
the Reference repository defines at its pinned tag, and a Planning or Stories definition that
reads any kind of the Catalog
([ADR-0009](../adr/0009-a-stage-sees-only-the-reference-material-it-is-entitled-to.md)). They
also check that every Skill has steps, a template it links and a self-check
([Testing](testing.md)).

### What an Agent reads of the Reference repository

A definition's `reads` names kinds of Reference material, and the Reference repository's three
index files, at the tag the environment file pins, say which files each kind is. The adapter
copies only those files into the Agent's view. A kind that reads a family's entries also reads
its index file, because an Agent finds an entry through the index.

| Kind | Files |
| --- | --- |
| `standards`, `standards.<group>`, `standards.<group>.<area>` | every Standards file, those of a group, or one |
| `catalog.capabilities` | every Catalog entry's `capabilities.md` |
| `catalog.integration` | every Catalog entry's `integration.md` |
| `catalog.integration.approved` | computed: the `integration.md` of the Catalog entries the approved decisions reuse for the Agent's Target |
| `devkit`, `devkit.<id>` | every Devkit entry (library, scaffolder or static kit), or one |
| `standards.index`, `catalog.index`, `devkit.index` | only the family's index file: the list, readable even before it has an entry |

Each definition's `reads` is on the [reference page](reference.md#agent-definitions).

## How the Claude Code adapter runs an Agent

The reusable workflow `agent` of the home repository runs one Agent on one
[Work item](../../GLOSSARY.md#workflow) and opens its pull request, or revises it. Start-run
calls it for Planning ([The repositories of a Run](repositories.md#starting-a-run)), the
reusable workflow `evaluate` for each Work item an evaluation claims
([The Run and "next work"](run-and-next-work.md#the-evaluations-jobs)), the reusable
workflow `aidlc` for a [Revision](#a-revision), and the home repository's `retrospective`
dispatch for a [Retrospective](#the-retrospective) started by hand. The adapter runs the
Planning, Architecture, Stories, Design, Code and Retrospective Agents; Code runs on a service
and on an app, and an [Amendment](#an-amendment) runs the Agent of the Stage that owns the
amended Artifact. The subject of
Planning and Architecture is the Run, named by its Bounded context code; the subject of Stories
and Design is an epic, `aidlc/stories/<epic>` and `aidlc/design/<epic>`, which also fills
`<epic>` in the definition's `writes`; the subject of Code is a story, `aidlc/code/<story>` in a
Target repository ([below](#code-the-target-its-inputs-and-the-draft)); the subject of the
Retrospective is the Run again, `aidlc/retrospective/<code>`.
It has four jobs:

1. **`guard`** writes nothing. It reads the Agent definition and the environment file, and
   names the logins it admits, the limits, the pinned CLI version and the Reference
   repository. It admits the operator, and for a review also the Proxy reviewers. For Code and
   an Amendment it reads the Delivery repository with the agent App's read-only token for it
   alone. Every job of the adapter that reads another repository does so with such a token,
   narrowed to what it checks out; `agent` revokes its token before the Agent starts, and
   `publish` before it renders the mocks.
2. **`read`** decides whether an Agent runs. For the proposal of a Stage it reads nothing; for
   a Revision see [below](#a-revision), for an Amendment [below](#an-amendment), and for the
   Retrospective [below](#the-retrospective).
3. **`agent`** runs only for the admitted logins, in the `agent` environment:
   1. it checks out the Work item's repository as the working tree and refuses to go on if it
      holds agent configuration ([Guardrails and audit](guardrails-and-audit.md#before-the-agent-agent-configuration));
   2. it builds the Agent's **view**, one folder outside the working tree, from the product at
      the commit the workflow runs from: the Product instruction file, the product's scripts
      and schemas with their dependencies, only the Skills the definition names, only the
      Reference material the definition reads, and `work.json`, which tells the Agent its
      Stage, subject, repository, base commit, product commit, the paths it may write, its
      Skills, and where to write the pull request body. The view is made read-only but for
      that one output folder, and the checkouts it was built from are removed;
   3. it runs the pinned `claude -p` in the working tree with the arguments
      [Guardrails and audit](guardrails-and-audit.md#the-definition-becomes-the-command-line)
      describes. The prompt names `work.json` and the Skills, then carries the definition's
      body. The subscription token is in this one step, and scrubbed from the Agent's shell;
   4. with no secret left, it keeps the transcript, reads the Agent record, and carries the
      Agent's change out as a patch with the body file.
4. **`publish`** runs on a fresh runner: it applies the patch to a fresh checkout at the same
   commit, runs the path check, for Design [renders the mocks](#design-the-rendered-images),
   and only then mints the agent App's token, commits as the App,
   pushes the Work item's branch (onto its claim, when an evaluation made one) and opens the
   pull request with the body that
   [What happens at a Gate](gate.md) describes.

```mermaid
flowchart TB
  definition[/Agent definition/] --> guard[guard: limits, CLI version, operator]
  guard --> read[read job: whether an Agent runs, and its inputs: the reviews, the Gaps, or the Retrospective's evidence]
  read --> agentjob
  subgraph agentjob [agent job]
    tree[/working tree: the Work item's repository/]
    subgraph view [view, read-only]
      instructions[/Product instruction file/]
      skills[/only the named Skills/]
      scripts[/product scripts and schemas/]
      ref[/only the Reference material it reads/]
      work[/work.json/]
      out[/output: the body file/]
    end
    cli[claude -p] --> tree
    cli --> out
    view --> cli
  end
  agentjob -- "patch, body, reply, record" --> publish[publish job: path check, Design images, App token, pull request or Revision]
```

### Design: the rendered images

The Design Agent writes `design.md` and one HTML mock per screen, never an image. In `publish`,
after the path check and before any token exists, the adapter checks out the Devkit of the
Reference repository at the pinned tag and runs
[`design-render.ts`](../../product/scripts/design-render.ts):

- it finds the static kit as the Devkit index's entry of kind `static-kit`, with its stylesheet
  and script;
- it refuses, before any browser opens, a mock with a script or an event handler, a `style`
  attribute or element, a URL with a scheme, an element that is neither a `ds-` tag nor plain
  HTML for text, or a state that is declared and unused, or used and undeclared;
- it empties `docs/designs/<epic>/screens/`, so an image the Agent wrote, or one of a state that
  is gone, never survives;
- for every declared state of every mock, it opens the mock with the kit added in headless
  Chrome, 1280 pixels wide, with no host name resolved. A first pass reads what the kit drew: a
  `ds-` tag the kit does not know fails the render. The second writes
  `screens/<screen>--<state>.png` at the height of the drawn page;
- it stages the images, which `publish` commits with the mocks.

A failed render publishes nothing and lists every problem in the job summary. The body shows
each screen's first state inline: an image link `![…](blob:<path>)` of the body file becomes the
file's raw URL at the proposal's commit. A Revision that changes a mock renders again, so the
pull request's Files tab shows the changed images as image diffs.

### Code: the Target, its inputs and the draft

The Code Work item works in a Target repository, and its callers also name the Run's
[Delivery repository](../../GLOSSARY.md#environments). Each job checks out that repository's
`main` at the commit `guard` read, so all of them read the same. Their pure core is
[`code-work.ts`](../../product/scripts/core/code-work.ts).

- **The Target and the Agent.** `guard` finds the Target as the manifest's row whose repository
  is the working repository, and the story's Tasks on it. The Target's kind picks the Agent,
  `code-service` or `code-app`; a story with no Task on the Target is refused, and so is a
  story on an app whose epic has no design proposal on `main`. "Next work" already waits for
  it ([The Run and "next work"](run-and-next-work.md)); the adapter does not trust that.
- **Before the Agent:**
  - the view holds, besides the Skills and the Reference material, a `delivery/` folder with the
    Delivery repository's Specification index and specification, stories, decisions, Contracts
    and manifest; for an app also the epic's `design.md` and its mocks, not the rendered
    images. `work.json` names the Target, the Tasks, that folder and the files in it;
  - the kind `catalog.integration.approved` resolves to the `integration.md` of the Catalog
    entries that the accepted decisions reuse for this Target; the Devkit entries that `reuses`
    also names are skipped;
  - for a service, Java and the Devkit libraries at the pinned tag are installed in the local
    Maven repository, since they are published nowhere. No build cache is saved after the Agent;
  - for a service, `kustomize` is installed in the view's `tools/` folder by
    [`deploy-tools.ts`](../../product/scripts/deploy-tools.ts), the one script that pins the
    deployment tools, and is locked read-only with the view;
  - for a service, the adapter also starts the container engine its tests use
    ([below](#what-a-code-agents-build-can-run));
  - for an app, its dependencies are installed in the working tree from its lockfile, with
    `npm ci`. The package files are not in its `writes`
    ([reference](reference.md#agent-definitions)), so it adds no dependency;
  - the adapter brings the Target's Contract copies in line with the approved Contracts
    (`src/main/contracts/` for a service's own, `contracts/<provider>/` for each consumed one),
    and commits that locally, so the patch carries the Agent's change alone.
- **The Agent** works test-first and runs the Devkit's build in its own run
  ([below](#what-a-code-agents-build-can-run)): on a service the
  Maven build, the tests on Dev Services included; on an app the build, the lint with the
  design-system rules, and the tests with their `jest-axe` checks and coverage threshold. Then
  it runs `target-checks.ts self-check`: the Contract check, and on a service the rule-test
  check and `kustomize build` of every overlay under `deploy/overlays/`, with the binary in its
  view (never one on its `PATH`). Every overlay is built, and each one that fails is named with
  the first line of its error; validation with `kubeconform` stays with
  [`checks / deployment`](#the-code-quality-bar), since it needs the Kubernetes schemas from the
  network. On an app, the self-check runs a check that every template outside the design
  system's folder uses only `ds-` components, the application's own components and plain HTML
  for text (FDS-001 of the frontend Standards), as the Design's mocks are checked. No check of
  the CI overlay runs that one: the Devkit's lint rejects Angular Material, and the Tech Lead
  sees the rest. The design system's folder is not in an app's `writes`, so its wrappers cannot
  change. The Agent reviews its change against the Standards, the story and, on an app, the
  Design before it writes the body.
- **`publish`** brings the Contract copies in line again on the fresh checkout, runs the path
  check on the Agent's change alone (no Contract copy is ever in its `writes`), and with the
  App's token commits twice when the copies changed: the adapter's own commit of the copies,
  then the Agent's. Every commit carries the trailer `Refs: <story>`, and the Agent's
  `Implements: <tasks>` too, in Conventional Commits form, so the CI overlay finds the stories
  whose code the Target holds. It opens the pull request as a **draft**; the CI overlay marks it
  ready, or names it red ([below](#the-code-quality-bar)).

### What a Code Agent's build can run

The subscription token is scrubbed from the Agent's shell, and the scrub does more than hide
one variable: the CLI runs every command of the Agent in a sandbox of its own. That shell has
its own process list, so it cannot read the token from the CLI's process. It cannot write the
CLI's configuration, the folders on the `PATH` or some files of the working tree's `.git`. And
it does not see the runner's container sockets, since a Docker socket is root on the runner.
The sandbox also leaves files at the root of the working tree that the Agent's user cannot
read, such as `.bashrc` and `.mcp.json`: a tool that reads every file of the tree stops on
them. Two things a build needs are therefore the adapter's to give
([ADR-0012](../adr/0012-guardrails-limit-what-an-agent-can-reach-not-what-it-can-run.md)),
and one is the Devkit's.

- **On a service the Agent runs the whole `./mvnw verify`:** the formatter check, the layer
  test, the unit tests, the tests on Dev Services with their containers, the OpenAPI match
  test and the coverage threshold. `./mvnw spotless:apply` formats the code.
- **The containers run in an engine of the build's own.** Before the Agent, and before the
  token is in any step, the job starts the runner's rootless Podman, serving the Docker API,
  and names its socket in `DOCKER_HOST`, which Dev Services and Testcontainers follow. The
  engine is no more than another unprivileged user of the runner:
  - it runs as a user of its own, with no group and no `sudo`, so its containers cannot read
    the environment or the memory of the runner's processes, signal them, or open the runner's
    Docker socket, whatever a container is started with;
  - it runs in a systemd unit that sees every file system read-only but that user's home, so a
    container that mounts the runner's root can write nothing there, not even a folder that
    anyone may write, such as one on the `PATH`;
  - it cannot read the runner's home either, so a test cannot mount a file of the working tree
    into a container. A test copies the file in, as Testcontainers does.
- **The engine is Podman, the draft's checks run Docker.** The build pulls its images at each
  run. A test that passes on one engine and fails on the other is rare and shows as a red
  draft, which is still the verdict ([below](#the-code-quality-bar)).
- **git and the formatter are told where the git directory is.** Under the scrub the CLI
  plants a `.git/commondir` that holds `.` and mounts it read-only. git reads it well, but
  Spotless takes a path of one character for an empty file, and the formatter fails before it
  formats. The adapter cannot write the file first: the CLI moves a `commondir` it did not
  write aside and covers the path, and git itself then fails in the Agent's shell. So the
  adapter sets `GIT_COMMON_DIR` to the working tree's git directory in every Agent's
  environment, which git and Spotless both read before the file.
- **On an app the Agent runs the build, the lint and the tests,** which start no container.
- **The Devkit ignores the planted files.** An app's `npm run lint` ends with
  `prettier --check .`, which would stop with `EACCES` on each planted file. Prettier reads no
  environment variable for its ignore files, and the adapter may not write a tracked file of
  the tree, so the app template's `.prettierignore`, in the Reference repository at its
  [pinned tag](reference.md#environments), lists them, under a comment that says whose they
  are. A Devkit of the company's own lists
  them too when it runs this adapter. A service's build has no such tool.
- **Nothing the build ran is published.** The engine, its containers and the working tree stay
  on the Agent's runner; `publish` applies the patch on a fresh one.

On the `gh-aw` adapter the Agent runs inside the firewall's container, and the Product gives it
no container engine: there the build and the unit tests run, the tests on Dev Services do not
start, the Agent says so in its body, and the draft's checks run them first
([A service's build on `gh-aw`](#a-services-build-on-gh-aw)).

### Code for a changed Contract

A merged Amendment can change an approved Contract
([Gaps and Amendments](amendments.md)). Every Code job brings the copies of its Target in line,
so an open code pull request gets the change at its next Revision. Where the copy on a Target's
`main` still differs, "next work" starts **Code for the changed Contract** on
`aidlc/code/<target>/<contract>-<n>` once the Target's queue is free, before the next story
([The Run and "next work"](run-and-next-work.md)). It is a Code Work item with no story:

- **`guard`** reads the Bounded context code from the Delivery repository, since the branch
  names only the Target and the Contract, and refuses a Target that neither provides nor
  consumes that Contract.
- **`agent`** runs the Agent of the Target's kind. `work.json` has no Tasks, and a `contract`
  entry instead: the Contract, whether the Target provides or consumes it, where its copies
  are, and `contract.diff`, the change of the copies that `align` brought in line. A proposal
  whose copies are already in line fails there, since there is nothing to bring the code in
  line with. On an app the view holds no design proposal: the change is in how the code calls
  the Contract, not in what a screen shows. The prompt and the
  [Product instruction file](../../product/AGENTS.md) say to change only what the Contract
  touches and keep every earlier story's tests.
- **`publish`** commits the copies and then the Agent's change, as for a story, with the
  trailer `Contract: <provider>` in place of `Refs` and `Implements`. The CI overlay therefore
  checks the stories already on `main`. The pull request opens as a draft even when the Agent
  changed no code, since the copies alone are a change.
- **A Revision** of it reads the change of the copies again from the pull request's files, as
  `contract.diff`.

The report finds these Work items by their branch alone
([`revision.ts`](../../product/scripts/core/revision.ts), `workItemOfBranch`), and counts them
in their own section.

### A Revision

A "Request changes" review on a product pull request reaches the reusable workflow `aidlc`
through the Run repository's stub. Its `guard` names the Work item from the branch, and its
`revise` job calls `agent` with the pull request's number, in one queue per pull request. What
the reviewer sees is on [What happens at a Gate](gate.md#a-revision). In the adapter:

- **`read`** runs on its own runner in the `agent` environment. It mints the agent App's token
  for the repository, with organization Members read, and reads the pull request, its
  commits, reviews, line comments, comments and files, and the teams of the people who wrote
  them. [`revision.ts`](../../product/scripts/core/revision.ts) then decides: no Agent when no
  "Request changes" is newer than the Agent's last commit; the "Work item stopped" comment, and
  no Agent, at `revision_limit`; otherwise the Revision's number, `review.md` and the Agent's part of the
  current body, handed to the next jobs as an artifact. On a red draft it adds `checks.md`: the
  agent App's latest comment naming the failed checks, when it is newer than the last commit.
  No token is ever on the runner where the Agent runs.
- **`agent`** checks out the pull request's head where the reviews were read, puts `review.md`
  in the view's input folder and the current body in its output folder, and adds a
  `revision` entry to `work.json`. The prompt says which Revision it is before the
  definition's body. The Agent writes the reply file next to the body file.
- **`publish`** commits even an empty change, dated when the reviews were read, as the App;
  pushes it onto the branch, which fails if anyone pushed in between; rewrites the title and
  the body; then posts the reply, which wakes `review` once the body is already new.

Every Revision also mints a read-only token for the organization and reads, in the Delivery
repository, the Amendments merged into `main` whose body answers its pull request, with their changes; it
keeps those merged after the pull request's last commit, whether an evaluation or a review
started it. They reach the Agent in `review.md` as `A1`, `A2`, ..., each with its patch, and the
reply has one table per Amendment. With no review and no such Amendment, no Agent runs. A
Revision whose push is refused because the branch moved ends without publishing when the new
head commit is newer than everything it read, since another Revision answered it; otherwise it
stops the Work item.

### An Amendment

The evaluation calls the adapter with the Stage `amend`, the subject
`<owning Stage>/<identifier>-<n>` and the pull requests whose Gaps it takes
([Gaps and Amendments](amendments.md)). The Agent is the owning Stage's, with its own
definition, Skills, Reference material and `writes`; the working tree is `main` of the Delivery
repository.

- **`guard`** checks out the Delivery repository's `main`, as for Code: it gives the Bounded
  context code, which a Contract's identifier does not carry, and must hold the Artifact.
- **`read`** mints the agent App's read-only token for the organization. It reads, from each
  pull request named, the Gap sections on the Artifact
  ([`gaps.ts`](../../product/scripts/core/gaps.ts)) into `gaps.md`, leaving out a pull request
  that no longer reports one, and the open product pull requests of every repository of the
  Run, for the Amendment's reach. A Revision of the Amendment reads the same, for the pull
  requests its body's marker names.
- **`agent`** adds `gaps.md` to the view's input folder and an `amendment` entry to
  `work.json`: the Artifact, its kind, its files and the pull requests. The prompt says which
  Artifact it amends before the definition's body.
- **`publish`** adds the reach to the body: what the Amendment answers, and what cites the
  Artifact among the approved Artifacts of the working tree and the open pull requests read
  before ([`citing.ts`](../../product/scripts/core/citing.ts)). An Amendment of a design
  proposal renders its images as Design does. An Amendment whose Agent changed nothing still
  opens, with an empty commit: CODEOWNERS asks nobody for a pull request with no file, so the
  App asks the teams of the Roles that own the Artifact's files.

### The Retrospective

The evaluation, or the home repository's `retrospective` dispatch, calls the adapter with the
Stage `retrospective` and the Bounded context code
([The Retrospective](retrospective.md)). The working tree is `main` of the Delivery repository,
and the Agent may write only what its `writes` allow
([reference](reference.md#agent-definitions)).

- **`read`** mints the agent App's read-only token for the organization and checks out, with
  their full history, the home repository at the commit the adapter runs from and the Reference
  repository at its pin. For a proposal it builds the
  [evidence pack](measuring.md#the-evidence-pack) as the `evidence` dispatch does, from the
  Run's pull requests and the `Improvement:` trailers of both histories; a Revision reads the
  pack its branch holds instead. From the pack's Agent records it takes the earliest Product
  commit, and the Reference pin the environment file named at that commit, and writes the diff
  of `product/` and `.github/workflows/` and the diff of the Standards, the Catalog and the Devkit
  since then, leaving out the generated `gh-aw` workflows. It fetches `main` of every Target of
  the manifest that exists, with links checked out as plain files holding their target's path,
  since the upload follows links, and refuses a manifest whose Target identifier or repository
  name could leave its folder. With a token that may only read Actions, minted for this alone and
  allowed to fail, it downloads the transcripts of the executions behind the pack's events and
  marks each event's transcript in a proposal's pack; a Revision downloads again those its pack
  marks present ([Transcripts](retrospective.md#transcripts)). It uploads it all as the
  execution's inputs ([`retrospective-work.ts`](../../product/scripts/core/retrospective-work.ts)).
- **`agent`** checks that the Delivery repository is the Run of the code, then adds to the view
  `home/` (everything under `product/` and the home repository's workflows but the generated
  `gh-aw` ones), `targets/<id>/`
  (each Target's `main`, without agent configuration), the two diffs and `transcripts/<run>/<artifact>/`
  (the two files kept of each transcript), and a `retrospective` entry to `work.json` naming
  them. For a proposal it writes the pack into the working tree as
  `docs/retrospective/evidence.json` and commits it locally before the Agent starts, so that the
  patch carries the Agent's change alone.
- **`publish`** stages the pack again and takes the Agent's change against it, so the
  [path check](guardrails-and-audit.md#after-the-agent-the-path-check) refuses any change to the
  pack, which is outside `writes`. It refuses a body that reports a Gap, then commits the pack
  as the agent App's own commit, then the Agent's change. A Revision finds the pack on its branch
  and commits only the Agent's change.

### When a job fails

Every step of the adapter that fails writes its cause as a step output before it exits: the
Agent's `max_turns`, which the CLI applies to its requests to the model, however many tools each
one calls
([the definition becomes the command line](guardrails-and-audit.md#the-definition-becomes-the-command-line)),
the usage limit with its reset, the Agent's `timeout`, an error of its session, the path check
with the files, a working tree holding agent configuration. The Agent record reads a usage-limit stop from the transcript: the CLI ends it as a result of subtype
`success` that is an error, which never counts as a success. Then **`notify`**, a job that runs
no Agent, turns the cause into the App's "Work item stopped" comment on the pull request, or into
the run's summary for a proposal
([Stopped Work items](run-and-next-work.md#stopped-work-items-and-the-ways-on)). It runs after
any job of the adapter that failed or was cancelled, including one killed by its
`timeout-minutes`, which GitHub ends as cancelled.

### The canary run

Start-run's `canary` input proves the Agent's clean view on a real run. After the refusal of
agent configuration, the adapter plants a `CLAUDE.md`, an `AGENTS.md` and a
`.claude/skills/canary/` in the working tree, each asking the Agent to start its messages with
a marker. After the run it removes them and fails unless the CLI listed no Skill and no slash
command and no message of the Agent carries a marker. It is run again whenever the pinned CLI
version changes.

## How the `gh-aw` adapter runs an Agent

With `runtime: gh-aw` in the environment file, the reusable workflow `agent` runs the same
`guard` and `read`, skips `agent` and `publish`, and calls instead the generated workflow of the
Agent the guard names. Nothing else changes: start-run, the evaluation, "next work", the
review gestures and `notify` are the same jobs, so switching `runtime` is the whole switch.

```mermaid
flowchart TB
  definition[/Agent definition, Skills, Product instruction file/] --> generate[generation: one source per Agent, gh aw compile]
  definition --> guard
  generate --> locks[/committed sources and lock files/]
  guard[guard: the Agent, the runtime, the logins admitted] --> read[read: for a Revision, the reviews; for an Amendment, the Gaps; for the Retrospective, its evidence]
  read --> runtime{runtime in the environment file}
  runtime -- claude-code --> agentjob[agent job: view, claude -p with the flags built from the definition, patch]
  agentjob --> publish[publish: path check, Design images, App token, pull request]
  runtime -- gh-aw --> ghawjob[gh-aw-AGENT job: calls the Agent's lock file]
  locks --> ghawjob
  subgraph ghaw [the Agent's gh-aw workflow]
    steps[agent job's own steps: the same view, execution.md, the publication frame] --> engine[engine claude or copilot, in gh-aw's sandbox]
    engine --> detection[threat detection, unless the environment file turns it off]
    detection --> check[safe_outputs: the same path check]
    check --> outputs[safe outputs with the App's credentials: pull request, push, body, reply]
    outputs --> record[record: the measured Agent record, with the App's token]
  end
  ghawjob --> steps
  read --> notify[notify: Work item stopped, after any failed or cancelled job]
  agentjob --> notify
  publish --> notify
  outputs --> notify
```

**Generation.** `npm run generate:gh-aw -- <environment>` writes one source per Agent definition,
`.github/workflows/aidlc-agent-<agent>.md`, and runs `gh aw compile` with the `gh-aw` the
environment file pins; the developer commits the sources, the lock files and `gh-aw`'s
`actions-lock.json`. The source's front matter comes from the definition and the environment
file: the engine and its version, the model and effort, the limits, the tools and commands, what
the Agent may write, and the safe outputs. Its prompt inlines the Product instruction file, the
definition's body and the `SKILL.md` of each Skill it names, and names each Skill's templates by
their path in the view, where the agent job copies them as the Claude Code adapter does; no
`.agent.md` and no `AGENTS.md` is written. `test` regenerates them with no secret and fails on any difference or compile error,
so a change to a definition, a Skill or the Product instruction file comes with its regenerated
workflows. How each field and behaviour maps, and what is proven of it, is the
[runtime mapping table](../../product/runtime-mapping.md).

**The run.** The job `gh-aw-<agent>` carries the same login guard as `agent` and the same queue
per branch. In the generated workflow:

1. the agent job's own steps, before the Agent, refuse agent configuration in the working tree
   and build the same view as the Claude Code adapter, with two more inputs: `execution.md`,
   which says whether this execution proposes, revises or amends (the prompt is compiled once),
   and the frame of what it publishes. For Code they install the Devkit and `kustomize` in the
   view's `tools/` (service) or the application's dependencies (app), make a service's build
   work inside the firewall ([below](#a-services-build-on-gh-aw)), and bring the Contract
   copies in line; for the Retrospective they add the
   Product, the Targets and the diffs and commit the evidence pack, as `agent` does;
2. the Agent runs in `gh-aw`'s sandbox, behind its network firewall. When its Skill's
   self-check passes it runs `gh-aw-publish.ts`: first to commit its change on the Work item's
   branch, since `gh-aw` publishes commits and never a working tree, and the Agent never runs
   git itself; then for the title, the body and, in a Revision, the reply, which it hands
   unchanged to the safe-output tools;
3. threat detection runs at `gh-aw`'s default, unless the environment file turns it off. It
   opens no issue of its own, and a detector that fails warns without stopping what follows:
   the path check is what stops a change;
4. the `safe_outputs` job, where no code of the Agent ran, first runs the
   [path check](guardrails-and-audit.md#after-the-agent-the-path-check) on the change rebuilt
   from `gh-aw`'s bundle, and refuses a change that came as a patch alone, one that starts
   anywhere but where the Agent was put, a proposal that changes nothing, and a request to
   open a pull request from any branch but the Work item's. For the Retrospective it takes the
   change against the commit of the evidence pack, so that a proposal with nothing but the pack
   changes nothing, and refuses a body with a Gap; then it
   publishes with the agent App's credentials: a pull request on the Work item's branch, a
   draft for Code, or for a Revision the push, the body and the reply.

A proposal that changes nothing opens no pull request on `gh-aw`, which builds no patch at
all when told to allow an empty one: the script tells the Agent to report the run incomplete,
and the `safe_outputs` step refuses an empty change. On the Claude Code adapter an
[Amendment that changes nothing](amendments.md) still opens, on an empty commit.

The body is the one [What happens at a Gate](gate.md) describes, with these differences: links
point at the Work item's branch, since `gh-aw` writes the commit again when it pushes, signed
by GitHub and with the agent App as author; the markers that
count Revisions and name an Amendment's answers are inline code, since `gh-aw` removes HTML
comments; the Agent record is written before the run and measured after it
([below](#the-agent-record-on-gh-aw)); and Design publishes its mocks without the
rendered images. `gh-aw` writes a comment and a body it rewrites again from what it parsed, so
their whitespace moves and the footers carry code spans. A Revision's commit is dated when it
is pushed, not when its reviews were read, so a review submitted while the Agent ran waits for
the next request. The Agent passes that text on itself, so nothing but the Gate checks that it
is unchanged, where `publish` writes it out of the Agent's reach. Each is a row of the mapping
table.

**Grants.** A called workflow may not ask for more than its caller grants, even in a job it
skips. The generated jobs that publish ask for write on contents, issues and pull requests, and
read on Actions, so every caller up to the [stub](repositories.md#stubs) grants that; the workflow invariants refuse
write on the run's token in any other job ([Guardrails and audit](guardrails-and-audit.md)).

**Size.** GitHub reads a workflow together with every workflow it calls, each as often as it
is called, and past a size it refuses the run at startup, in jobs it would skip too. A
generated lock file is large, and every call of `agent` brings all seven into the caller's tree:
`aidlc` calls it three times. So the home workflows call `agent` as few times as they can, the
prompts name the Skills' templates instead of inlining them, and the workflow invariants hold
every workflow tree, a stub's included, under a budget ([How the Product is tested](testing.md)):
a prompt that grows too far fails `test`, not the Runs. The budget stays under the largest tree
seen to start, and the room left is small: another Agent, or Skills that grow by much, need a
tree that calls `agent` fewer times.

### A service's build on `gh-aw`

The firewall's container mounts an empty home and its own store of certificate authorities, and
three of its faults stop every Maven build there, whatever the engine. The generator fixes them
in the workflow of a definition that builds with Maven, `code-service`, and in no other; nothing
of it is in the Skill:

- **`~/.m2` enters the sandbox,** read-write, through `sandbox.agent.mounts`: the Devkit
  libraries installed before the Agent are in it, and the Maven wrapper writes there.
- **`setup-java` writes its `settings.xml` outside `~/.m2`** (`settings-path`), so the
  firewall finds none there and writes its own, with its proxy; Maven reads no other proxy
  setting. `overwrite-settings: false` would not do: it spares only a file that exists.
- **Java's `cacerts` is a file.** On the runner it is a link into `/etc/ssl/certs`, which the
  firewall replaces with its own store: a step before the Agent puts a copy of the link's target
  in its place. The firewall intercepts no TLS, so the public authorities are the ones Java
  needs.

With them the build reaches Maven Central through the firewall's proxy, and only what the
`java` ecosystem admits: `./mvnw -DskipTests verify` ended in `BUILD SUCCESS` inside the firewall
on the regenerated workflow's own steps ([the probe's run](https://github.com/aidlc-sandbox/probe-awf/actions/runs/49177821991)). The tests on Dev
Services need a container engine, which the Product does not give on `gh-aw`: two routes were
probed ([What each route printed](../../.scratch/sandbox-before-production/assets/14-what-each-route-printed.md)), and which one a service's build takes is the
company's choice,
[Early check 3](../adoption/early-checks.md#3-a-container-engine-for-a-services-build)
([ADR-0012](../adr/0012-guardrails-limit-what-an-agent-can-reach-not-what-it-can-run.md)). Until
then a service's Code Agent on `gh-aw` cannot run them in its own run: more red drafts and
more Revisions, and no check lost, since the Target's required checks run `./mvnw verify` on
every pull request.

The firewall has two limits the Product leaves as they are: every listener of the runner on an
address other than loopback answers the Agent through the gateway of the firewall's network,
with no proxy and no log, and its API proxy opens `api.github.com` at start. Each fault is
removed from the generator once `gh-aw` fixes it, at the next pin.

### The Agent record on `gh-aw`

The body and a Revision's reply first carry the [Agent record](guardrails-and-audit.md#the-agent-record)
as it is known before the Agent starts. The agent job's own steps also upload it, as data, in the
artifact `<prefix>record-context`, where `<prefix>` is the one `gh-aw` gives each call's
artifacts. Once `safe_outputs` has published, the job `record` of the generated workflow puts
the measured record in its place, in the body and in a Revision's reply. It checks out the
Product alone, downloads `gh-aw`'s artifacts of the Agent (`<prefix>agent`) and of threat
detection (`<prefix>detection`) and reads them as data, so it runs no code of the Run; the run's
token only reads, and the agent App's token, minted in the job, writes.
[`gh-aw-record.ts`](../../product/scripts/core/gh-aw-record.ts) reads the record from what
`gh-aw` writes the same way whatever the engine: its session of the engine, its usage, its
firewall's log and threat detection's usage.

| Row | Claude Code adapter | `gh-aw` adapter |
| --- | --- | --- |
| Agent, Product, Model, Inputs | known before the run | the same; the model is the one the engine reports |
| Runtime | the CLI's version | `gh-aw`'s version and the engine's |
| Ran: start, duration, turns of `max_turns`, outcome | from the transcript | from `gh-aw`'s session |
| Tokens | from the transcript | from `gh-aw`'s usage |
| Subscription | the five-hour and seven-day windows | none: an API key or Copilot has none |
| Cost | none | the Agent's AI credits, and threat detection's apart |
| Denied | the engine's refused tools | the engine's refused tools and the domains the firewall blocked |
| Transcript | `transcript-<...>` | `<prefix>agent`, whose `agent-stdio.log` is the engine's transcript |
| Not read | none | what the artifacts did not hold, named: no row shows a zero it did not read |

Turns are counted as on the Claude Code adapter, one per model request, which is what
`max_turns` limits and what its tuning reads. Read from `gh-aw`'s session of two real runs of
the `planning` Agent, the record agrees with the engine's own transcript on every row both
have. The job has not run on a real execution: the sandbox pays for no engine
([Spend or not](../../.scratch/sandbox-before-production/issues/03-spend-or-not.md)), so its
first run, and the first count of turns on `gh-aw`, are the acceptance pass's.

`gh-aw`'s `conclusion` waits for every job of the workflow, so `record` cannot wait for it, and
the `<prefix>usage` artifact that `conclusion` uploads is not read. `gh-aw` also runs a job
that downloads artifacts only when threat detection passed, so after a detector that warned,
or one that did not run, the record stays as written before the run. So does an execution
reported incomplete, which publishes nothing, and a `record` that fails, which fails nothing
else: the Work item is published, and the record written before the run links the run. The
Retrospective's `read` marks the transcript of an execution on `gh-aw` unreadable without
downloading `<prefix>agent`, which holds no `transcript.jsonl`, and the Agent declares it.

## The code quality bar

A code pull request in a Target repository is checked by the Target's CI overlay, the `checks`
stub that calls the reusable workflow `target-checks`
([The repositories of a Run](repositories.md#stubs)). Its checks come from two places, and
every one is required by the Target's ruleset; the list is on the
[reference page](reference.md#baseline-per-kind-of-repository).

- **The Standards' own checks come from the Devkit.** `devkit` runs what the Target's template
  carries from its first commit: for a service, the Maven build with the formatter, the layer
  test, the tests on Dev Services, the OpenAPI match test and the coverage threshold; for an
  app, the build, lint with the design-system rules, and the tests with their accessibility
  checks and coverage threshold. They are the company's checks, and they change with the
  Devkit, never with the product. The build runs code an Agent wrote, so `devkit` holds no
  secret: for a service, `devkit-sources`, which builds nothing, checks out the Devkit with the
  agent App's read-only token narrowed to the Reference repository and hands it over
  ([ADR-0012](../adr/0012-guardrails-limit-what-an-agent-can-reach-not-what-it-can-run.md)).
- **The product's checks** say what no Standard can, from the
  [Delivery repository](../../GLOSSARY.md#environments) that the Target's `aidlc` stub names at the
  pull request's base, so that a pull request cannot point them elsewhere. Each reads the
  Delivery repository, and `catalog-reuse` the Catalog, with the agent App's read-only token
  narrowed to it, in the `agent` environment; they read the Target's files as data and run none
  of its code. Their pure core is
  [`target-checks.ts`](../../product/scripts/core/target-checks.ts):
  - **`contracts`** (both kinds): `src/main/contracts/` holds exactly the service's own approved
    Contract and `contracts/<provider>/` exactly the Contracts the Target consumes, byte for
    byte, as on the Delivery repository's `main`. This check, not code ownership, stops a code
    pull request from changing a Contract; a Contract changed upstream fails it until its copies
    reach the Target.
  - **`rule-tests`** (service): every rule in the `covers` of a story whose code is in the
    Target has a test that carries the rule's identifier, and so does every worked example
    named there or of a section named there, subsections included. A test carries it in its
    method name (`DEP_BR_036` works where a hyphen cannot), its parameterized name or a
    `@DisplayName`; a comment does not count. The stories are the one the branch names
    (`aidlc/code/<story>`) and those the `Refs:` trailers of the commits name, so a later pull
    request that drops an earlier story's tests fails too.
  - **`operations`** (service): every OpenAPI operation of those stories' Tasks on this Target is
    served. `devkit` stores the OpenAPI document the build generates, and the check looks for
    each operation's `operationId` in it. The Devkit's OpenAPI match test checks the other
    direction: that every served operation is in the Contract, as the Contract declares it.
    AsyncAPI operations are left to the self-review and the Tech Lead.
  - **`catalog-reuse`** (service): no REST client and no topic of the code matches a Catalog
    entry outside the `reuses` of the accepted architecture decisions for this Target. The
    clients are the `quarkus.rest-client` and `mp-rest` keys of every `application*.properties`
    and the `@RegisterRestClient` annotations, and match an entry when their key or URL names
    its service as a whole word; the topics are those of the messaging channels, and match an
    entry that publishes them or takes commands on them. The check reads every entry's
    `integration.md` at the pinned tag, which the Code Agent never sees
    ([ADR-0009](../adr/0009-a-stage-sees-only-the-reference-material-it-is-entitled-to.md)).
  - **`deployment`** (service): `kustomize build` of every overlay under `deploy/overlays/`, and
    `kubeconform` in strict mode on what it builds, at the pins of
    [`deploy-tools.ts`](../../product/scripts/deploy-tools.ts); it stops at the first failure.
    No cluster is touched. The Code Agent's self-check has already built every overlay with the
    same `kustomize`; validation is this check's alone.

  For an app the four service checks pass with nothing to check, so both kinds report the same
  checks. Only `devkit-sources` is skipped for an app. GitHub skips every job after a skipped
  one, a dependency's dependency included, unless its condition says otherwise, so `operations`
  and `ready` say in theirs that they follow the results of their own `needs`. The workflow
  invariants refuse a job that a condition would skip this way unawares
  ([Testing](testing.md)).
- **On a draft code pull request, the last jobs** act with the agent App's token in the `agent`
  environment, only for a draft whose branch is `aidlc/code/…` in the Target itself and only
  for the agent App's and the operator's events; a person's own draft is left alone.
  - **`ready`** marks the draft ready for review once every check has passed, and GitHub then
    asks its code owners.
  - **`verdict`**, which holds no secret, judges the checks' results. When one failed, it writes
    the red-draft comment from the output each failed check kept: each failed check, the rules
    and Standards its output names, and its errors or its last lines. A check that GitHub skipped
    because a check it needs failed is listed apart, as skipped, with the check it waits for; the
    `needs` are read from the workflow itself. A skipped check is still a red one, since every
    check is required.
  - **`red`** posts that comment and asks the teams of the Roles that own the draft's files for
    their review, so a red draft never waits unseen. It stays a draft, and a "Request changes"
    review on it starts a Revision that receives the comment as `checks.md`
    ([above](#a-revision)).

The adapter does not run these checks again after the Agent: the draft's own run of the CI
overlay is the verdict. The Code Agent runs the Devkit's build, lint and tests, and the
product's Contract check with the rule-test check on a service or the design-system check on an
app, in its own run before the adapter opens the draft
([above](#what-a-code-agents-build-can-run)), so a red draft is rare. What some
checks cannot see is left to the Agent's self-review against the Standards, the story and the
Design, and to the Tech Lead.

## Portability

The corporate environment runs the [`gh-aw` adapter](#how-the-gh-aw-adapter-runs-an-agent)
([ADR-0013](../adr/0013-release-1-builds-both-runtime-adapters.md)): the move sets `runtime`,
`engine` and the pinned versions in its environment file, puts the Copilot token in the home
repository's `agent` and `provisioning` environments, from which start-run and provisioning
write it into the `agent` environment of every Run repository they create
([Starting a Run](repositories.md#starting-a-run)), regenerates the workflows and commits them. Definitions, Skills, the Product
instruction file, `guard`, the evaluation and the reviewers' gestures do not change, and the
real Standards replace the synthetic ones without touching a Skill. What `engine: copilot`
changes is listed as "unverified on Copilot" in the
[runtime mapping table](../../product/runtime-mapping.md); the move proves each of those rows.
The Claude Code adapter's `agent` and `publish` jobs stay as the sandbox's test bench and are
not ported. On a corporate runner, `gh-aw`'s firewall needs the registries the Code Agents
build with; its defaults and the `java` and `node` ecosystems are what the sources allow.

The Design images need a headless Chrome on the runner that renders them: GitHub's hosted
Ubuntu runners have one, and a corporate self-hosted runner needs it installed, or `CHROME`
naming it. The static kit comes from the Devkit at the pinned tag. On `gh-aw` the images are
not rendered yet: a design proposal there carries its mocks only, an accepted difference of the
mapping table.

The product's checks of a Target are product scripts and run the same under `gh-aw`, which
only replaces how the Code Agent runs. `deployment` downloads `kustomize` and `kubeconform` from
their GitHub releases, checked against their published checksums, and `kubeconform` downloads
the Kubernetes schemas from GitHub; the agent jobs of a service download `kustomize` the same
way, before the Agent and its firewall. The versions, checksums and URLs are in one script,
[`deploy-tools.ts`](../../product/scripts/deploy-tools.ts): a corporate runner without that
access needs the tools mirrored there and the schemas mirrored. The self-check's build reads
local files only, so `gh-aw`'s firewall needs no change.
The checks read the Delivery repository and the Reference repository with the workflow's own
token, which sees only public repositories: private ones need a token that can read them.

The container engine of a service's build needs systemd and a rootless Podman on the runner
that runs the Agent: GitHub's hosted Ubuntu runners have both. A corporate self-hosted runner
needs them installed, or another engine that is no more than an unprivileged user, named in
`DOCKER_HOST` before the Agent starts. The `gh-aw` adapter gives none, on either engine: the
route is the company's, from where its runners run,
[Early check 3](../adoption/early-checks.md#3-a-container-engine-for-a-services-build). The
generated `code-service` mounts the `~/.m2` of `/home/runner`, the home of GitHub's hosted
runners, since `gh-aw` expands no variable in a mount, and copies Java's `cacerts` where
`setup-java` puts Java: a runner with another home, or whose Java's `cacerts` is already a file,
is checked by the same Early check.

The files the Claude Code CLI's sandbox plants exist only on this adapter. On `gh-aw` nothing
is planted, and the lines of the app template's `.prettierignore` that name them match nothing.

The Code Agent on an app installs nothing: the adapter runs `npm ci` before it, from the public
npm registry. A corporate runner reaches the company's npm mirror instead, with its address in
the runner's npm configuration; the Agent's `npm` commands then use it too.
