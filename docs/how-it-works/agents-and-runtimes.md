# Agents and Runtimes

An [Agent](../../GLOSSARY.md#language) is written once, independently of the
[Runtime](../../GLOSSARY.md#environments) that runs it, and a
[Runtime adapter](../../GLOSSARY.md#language) turns it into what that Runtime needs
([ADR-0006](../adr/0006-agents-are-defined-once-only-the-claude-code-adapter-is-built.md)). The
sandbox runs the Claude Code adapter, which runs the Claude Code CLI itself, in the shape of
`gh-aw` ([ADR-0007](../adr/0007-the-claude-code-adapter-runs-the-cli-in-the-shape-of-gh-aw.md)).
This page starts with what an Agent is made of and how the Claude Code adapter runs one; the
`gh-aw` adapter is added when it is built.

## What an Agent is made of

- **The Agent definition**, one Markdown file per Agent under
  [`product/agents/`](../../product/agents/). Its front matter says how the Agent runs: model,
  effort, Skills, tools, commands, what it reads of the Reference repository, what it may write,
  and its limits. Every field and every definition's values are on the
  [reference page](reference.md#agent-definitions). Its body is the job: the inputs, what to
  deliver, and when it is done.
- **Its Skills**, under [`product/skills/`](../../product/skills/), one per kind of
  [Artifact](../../GLOSSARY.md#workflow): numbered steps, templates of the Artifact and of the
  pull request body, and a self-check that runs the product's own scripts for whatever a script
  can check. Skills hold method and never a Standard, so they name no library, version or
  convention. Where each was read from is in
  [`product/skills/PROVENANCE.md`](../../product/skills/PROVENANCE.md).
- **The [Product instruction file](../../GLOSSARY.md#workflow)**,
  [`product/AGENTS.md`](../../product/AGENTS.md): the rules every Agent follows, whatever its
  Stage. Its folders and tools, identifiers and front matter, marked assumptions and
  [Open questions](../../GLOSSARY.md#workflow), [Gaps](../../GLOSSARY.md#workflow), and the
  shape of the pull request body file. It also tells the Agent to leave git to the adapter.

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
| `catalog.integration.approved` | computed: the `integration.md` of the entries the approved decisions reuse for the Agent's Target |
| `devkit`, `devkit.<id>` | every Devkit entry (library, scaffolder or static kit), or one |
| `standards.index`, `catalog.index`, `devkit.index` | only the family's index file: the list, readable even before it has an entry |

Each definition's `reads` is on the [reference page](reference.md#agent-definitions).

## How the Claude Code adapter runs an Agent

The reusable workflow `agent` of the home repository runs one Agent on one
[Work item](../../GLOSSARY.md#workflow) and opens its pull request, or revises it. Start-run
calls it for Planning ([The repositories of a Run](repositories.md#starting-a-run)), the
reusable workflow `evaluate` for each Work item an evaluation claims
([The Run and "next work"](run-and-next-work.md#the-evaluations-jobs)), and the reusable
workflow `aidlc` for a [Revision](#a-revision). The adapter runs the Planning, Architecture,
Stories and Design Agents so far: Code fails in `guard`. The subject of Planning and
Architecture is the Run, named by its Bounded context code; the subject of Stories and Design is
an epic, `aidlc/stories/<epic>` and `aidlc/design/<epic>`, which also fills `<epic>` in the
definition's `writes`. It has four jobs:

1. **`guard`** holds no secret. It reads the Agent definition and the environment file, and
   names the logins it admits, the limits, the pinned CLI version and the Reference
   repository. It admits the operator, and for a review also the Proxy reviewers.
2. **`read`** decides whether an Agent runs. For a proposal it reads nothing; for a Revision
   see [below](#a-revision).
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
  guard --> read[read job: for a Revision, the reviews and whether an Agent runs]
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

### A Revision

A "Request changes" review on a product pull request reaches the reusable workflow `aidlc`
through the Run repository's stub. Its `guard` names the Work item from the branch, and its
`revise` job calls `agent` with the pull request's number, in one queue per pull request. What
the reviewer sees is on [What happens at a Gate](gate.md#a-revision). In the adapter:

- **`read`** runs on its own runner in the `agent` environment. It mints the agent App's token
  for the repository, with organization Members read, and reads the pull request, its
  commits, reviews, line comments, comments and files, and the teams of the people who wrote
  them. [`revision.ts`](../../product/scripts/core/revision.ts) then decides: no Agent when no
  "Request changes" is newer than the Agent's last commit; the limit comment, and no Agent, at
  `revision_limit`; otherwise the Revision's number, `review.md` and the Agent's part of the
  current body, handed to the next jobs as an artifact. No token is ever on the runner where
  the Agent runs.
- **`agent`** checks out the pull request's head where the reviews were read, puts `review.md`
  in the view's input folder and the current body in its output folder, and adds a
  `revision` entry to `work.json`. The prompt says which Revision it is before the
  definition's body. The Agent writes the reply file next to the body file.
- **`publish`** commits even an empty change, dated when the reviews were read, as the App;
  pushes it onto the branch, which fails if anyone pushed in between; posts the reply; and
  rewrites the body.

### The canary run

Start-run's `canary` input proves the Agent's clean view on a real run. After the refusal of
agent configuration, the adapter plants a `CLAUDE.md`, an `AGENTS.md` and a
`.claude/skills/canary/` in the working tree, each asking the Agent to start its messages with
a marker. After the run it removes them and fails unless the CLI listed no Skill and no slash
command and no message of the Agent carries a marker. It is run again whenever the pinned CLI
version changes.

## Portability

On `gh-aw` ([ADR-0013](../adr/0013-release-1-builds-both-runtime-adapters.md)) the same
definition, Skills and Product instruction file are compiled into one workflow per Agent, with
the Skills and the instruction file inlined into the prompt and `safe-outputs` in place of the
`publish` job. The reusable workflow `agent`, its view and its patch are the sandbox's
Claude Code adapter and are not ported. Definitions, Skills and the instruction file move
unchanged, and the real Standards replace the synthetic ones without touching a Skill.

The Design images need a headless Chrome on the runner that renders them: GitHub's hosted
Ubuntu runners have one, and a corporate self-hosted runner needs it installed, or `CHROME`
naming it. The renderer and its checks are product scripts, so `gh-aw` runs the same
`design.ts render` before its `safe-outputs` push; the static kit comes from the Devkit at the
pinned tag on both runtimes.
