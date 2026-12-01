# gh-aw spike

Map: [Release 1 map](../map.md)
Type: prototype
Status: resolved
Blocked by: 21

## Question

Can the sandbox run the gate loop as a real GitHub Agentic Workflows (`gh-aw`) workflow, so
that the sandbox adapter and the corporate one differ only in the engine line?

Build a throwaway `gh-aw` version of the walking skeleton's loop: a dispatch starts a dummy
stage, a "Request changes" review starts a revision, and a merge starts the next stage. Pull
requests and pushes go through `safe-outputs` as the App `aidlc-sandbox-agent`. Use it to
answer:

- Does `gh-aw` compile and run under the sandbox's Actions allow-list and SHA pinning?
- Can its secrets live in the `agent` environment?
- Do the actor guard (`on.roles`, `on.bots`) and the protected-files rules fit the loop?
- What does a run cost and how long does it take, compared with the CLI adapter?
- What does it change in ADR-0007?

**Engine.** Choose it from the answer of "Copilot in the sandbox at no cost": `copilot` if it
runs at no cost, otherwise `claude` on the developer's Anthropic API credit. For `claude`:

- use a dedicated key in a Console workspace with a monthly spend limit, with auto-reload
  off;
- the developer stores it as the `ANTHROPIC_API_KEY` secret of the `agent` environment;
- run at most about ten dummy runs.

## Comments

**2026-11-30, from "Gate loop walking skeleton".**

- The CLI adapter's loop and its findings are on `prototype/gate-loop-walking-skeleton`, and
  ADR-0007 records them. `gh-aw` does not accept `CLAUDE_CODE_OAUTH_TOKEN`, only
  `ANTHROPIC_API_KEY` or Anthropic workload identity federation.

**2026-11-30, from "Copilot in the sandbox at no cost".**

- The engine is `claude` on the developer's Anthropic API credit. `gh-aw` on the Copilot
  engine does not work on Copilot Free, and organization Copilot plans are paid.

**2026-11-30, Console check.**

- The developer's Anthropic organization has 4.97 USD of purchased credit and 100 USD of
  promotional API credit, which applies to the API and expires on 2026-12-08. Run the spike
  before then.
- Auto-reload is off, so API requests stop when the balance runs out and nothing is charged.
  A card is on file but is used only by auto-reload or an explicit purchase.
- The organization spend limit is the tier default (200,000 USD a month) and no workspace has a
  limit. Before the spike, the developer creates a workspace for the sandbox with a small
  monthly limit and a key in it.

## Answer

Yes. The sandbox runs the whole gate loop as real `gh-aw` workflows on the `claude` engine,
using only native gestures:

- a dispatch starts stage 1;
- an ordinary "Request changes" review starts a revision;
- the merge starts stage 2.

The two workflow files carry nothing specific to Claude except the `engine:` block. So for the
flow, the sandbox and corporate adapters can differ only in the engine line. Three `gh-aw`
defaults have to be overridden, and one `gh-aw` behaviour conflicts with ADR-0006 (see "The
agent's view").

The spike ran five times on 2026-11-30 and 2026-12-01 (pull requests #7, #9 and #10). It is
archived, never merged, on the branch `prototype/gh-aw-spike`:

    git show prototype/gh-aw-spike:.github/workflows/proto-aw-stage.md
    git show prototype/gh-aw-spike:.github/workflows/proto-aw-revise.md

**What the loop looks like**

- `proto-aw-stage.md` handles `workflow_dispatch` and `pull_request: closed`. A frontmatter
  `if:` lets through only a dispatch, or the merge of a `[proto-aw] Stage 1` pull request.
  Its only safe output is `create-pull-request`.
- `proto-aw-revise.md` handles `pull_request_review`. Its `if:` lets through only a
  `changes_requested` review on a `[proto-aw]` pull request. Its safe outputs are
  `push-to-pull-request-branch` and `add-comment`.
- Both run in the `agent` environment with `on.roles: [admin]` and
  `allowed-files: prototype-gh-aw/artifacts/**`. The App credentials are set on each safe
  output.
- Nothing is written by hand:
  - The revising agent reads the reviews and line comments itself, through `gh-aw`'s
    read-only GitHub tools.
  - `gh-aw` takes the prompt from the base commit.
  - It refuses changes outside `allowed-files`.
  - It commits, pushes and comments as `aidlc-sandbox-agent[bot]`.
  - It adds a run footer with the model and the cost.

**The questions**

- **Allow-list and SHA pinning.** Compiles and runs unchanged.
  - Every action in the compiled lock file is pinned by SHA.
  - Every action is owned by GitHub (`actions/*`, `github/gh-aw-actions/setup`), except
    `actions/create-github-app-token`, which the allow-list already admits.
  - The firewall, MCP gateway and MCP server containers are pinned by digest. The actions
    allow-list does not apply to them.
  - The compiler asks for approval (`--approve`) the first time a workflow uses new secrets.
- **Secrets in the `agent` environment.** Yes.
  - A top-level `environment: agent` is applied to all six compiled jobs: `pre_activation`,
    `activation`, `agent`, `detection`, `safe_outputs` and `conclusion`.
  - `ANTHROPIC_API_KEY` is kept out of the agent's container and reaches the model through an
    API proxy.
  - The agent reported `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `GH_TOKEN` and
    `ACTIONS_RUNTIME_TOKEN` absent.
- **Actor guard.** It fits, with one difference: it checks a role, not a login.
  - `on.roles: [admin]` is checked in `pre_activation`. That admits any admin, where the CLI
    adapter admits only the developer's login. The two are equivalent while the developer is
    the only admin.
  - `on.bots` is not needed. The App never submits reviews or merges, so its own events never
    match the `if:`.
  - A review that only comments starts a run that is skipped at no cost.
- **Protected files.** They fit the loop: `allowed-files` replaces the adapter's
  stage-folder check.
  - The default protected set does not fit the Code stage, though. It covers `pom.xml`,
    `package.json`, `package-lock.json`, the Gradle and Maven files, `README.md`,
    `CODEOWNERS`, `CLAUDE.md`, `AGENTS.md` and top-level dot folders.
  - The default policy in this version (v1.2.2) is `request-review`. A Code stage must set
    `protected-files` with an `exclude` list for its build files.
- **Cost and time.** About 0.23 to 0.26 USD and 5 to 5.7 minutes per run. The CLI adapter takes
  0.09 to 0.10 USD and about 1 minute.

  | Run | Agent (USD) | Threat detection (USD) | Wall time |
  |---|---|---|---|
  | Stage 1 | 0.092 | 0.135 | 5.5 min |
  | Revision | 0.126 | 0.136 | 4.9 min |
  | Stage 2, failed | 0.097 | 0.152 | 5.7 min |
  | Stage 1 | 0.096 | 0.136 | 5.2 min |
  | Stage 2 | 0.099 | 0.134 | 5.2 min |

  - Total spent: about 1.20 USD of API credit.
  - The agent itself costs as much as with the CLI.
  - Threat detection is a second Claude run on every output and costs more than the agent:
    about 50k tokens written to the cache each time.
  - The time goes to six jobs, Docker image pulls and the MCP gateway. The agent step takes
    about 1.7 to 1.8 minutes.
- **What changes in ADR-0007.** Its decision stands: `gh-aw` on the `claude` engine works, but
  it bills an API key at about 2.5 times the CLI's cost. The sandbox must cost nothing, and the
  promotional credit expires on 2026-12-08. The rejected option now records the measured
  facts. What `gh-aw` gives natively, compared with what the CLI adapter writes by hand:

  | ADR-0007 consequence | `gh-aw` |
  |---|---|
  | Collecting the reviewer's comments | native, through the GitHub tools |
  | Refusing changes outside the stage's folder | `allowed-files` |
  | Opening or updating the pull request as the App | `safe-outputs` with `github-app` |
  | Keeping the run metrics | run footer and `gh aw audit` |
  | Prompts read from `main` | prompt loaded from the base commit |
  | No GitHub token reaches the agent | yes; GitHub reads go through an MCP gateway |
  | Developer-login guard | role guard (`on.roles`) |

**`gh-aw` defaults the loop must override**

- **Draft pull requests.** `create-pull-request` opens drafts, and a draft needs a "Ready for
  review" click before it can be merged. Set `draft: false`.
- **Pull request branch checkout on merge.** On any `pull_request` event, including `closed`,
  the agent works on the pull request's branch.
  - Stage 2 then started from the stale stage 1 branch. Its patch, a 1.1 MB object pack, did
    not apply to `main`, and the run failed.
  - Set `checkout: pull-request: false` and `ref: main` on the stage workflow.
- **`conclusion` permissions.** With a global `safe-outputs.github-app`, the `conclusion` job
  asks the App for `actions: read` and `checks: read`, which it does not have. Setting the App
  per safe output leaves `conclusion` on `GITHUB_TOKEN`, and the App needs no new permission.

**Other behaviour to know**

- A failed run opens an issue by itself ("[aw] ... failed", issue #8).
- A revision posts two comments: `gh-aw`'s "Commit pushed" and the agent's reply.
- The revision of PR #7 ran the workflow version pushed after that pull request was opened. A
  pull request's merge ref is not always stale, as the walking skeleton had found.
- `gh aw audit <run-url>` gives cost, turns, tokens, jobs and a pre-agent audit of the
  workspace.

**The agent's view: conflict with ADR-0006.** ADR-0006 says agents never load the dev tooling.
In this repository, `gh-aw` breaks that:

- On pull request events, `gh-aw` deliberately restores `.claude/`, `.github/`, `.agents/`,
  `CLAUDE.md` and `AGENTS.md` from the base branch into the agent's workspace, so that a pull
  request cannot change the agent's configuration.
  - The revising agent therefore had every Pocock skill (`grilling`, `wayfinder`, `tdd`,
    ...) and the project `CLAUDE.md` in its context. The pre-agent audit confirms it.
  - `checkout: pull-request: false` suppresses the restore, but the revision needs the pull
    request's branch.
- `gh-aw`'s sparse checkout always runs in cone mode, so files at the root, `CLAUDE.md`
  among them, are always checked out. The stage 1 and 2 agents read the root `CLAUDE.md`.
  Without a pull request checkout, `.claude/` stayed out.
- The Claude engine allows `Bash`, `Task` and `Skill` and talks to two MCP servers (`github`
  and `safeoutputs`). ADR-0006's "no MCP or subagents" describes the agent definitions, not
  what the `gh-aw` runtime itself uses.

Where the dev tooling lives, once `gh-aw` treats these paths as agent configuration, is a
question for "Copilot adapter in release 1".

**Settings changed**

- `ANTHROPIC_API_KEY` is a secret of the `agent` environment. It belongs to the Console
  workspace `aidlc-sandbox`, which has a 10 USD monthly limit, and the key expires on
  2026-12-14. Kept until "Copilot adapter in release 1" decides whether `gh-aw` runs again.
- No change to the App, the rulesets or the actions allow-list.
- The workflows were removed from `main` and archived on `prototype/gh-aw-spike`. PR #10 and
  issue #8 are closed.

**Portability:**

- On Copilot the two workflow files change only in `engine:` (`id: copilot` and a model).
  - The Copilot engine also reads `.github/agents`, `.github/skills` and `AGENTS.md`.
  - The `gh-aw` overrides above carry over unchanged.
- In a private repository a private-repository runner may lack the Docker images' registry
  access. Untested.
- On GitHub Enterprise Cloud, `gh-aw` meters usage as AI credits.
  - The default daily guardrail is 5,000 credits per workflow, and each run may use at most
    1,000.
  - Threat detection roughly doubles each run's credits, so its model and whether it runs
    are a cost decision for the corporate environment.
