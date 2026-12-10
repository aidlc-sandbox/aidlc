# Runtime mapping

How each field of an Agent definition, and each behaviour of the adapter around it, takes form on
each Runtime: the Claude Code adapter (`.github/workflows/agent.yml`, ADR-0007) and the `gh-aw`
adapter (the generated `.github/workflows/aidlc-agent-<agent>.md` and their lock files,
ADR-0013). The `runtime` key of the environment file picks one; nothing else changes.

The state says what is known of the `gh-aw` form, the Claude Code form being proven on the CLI
by the sandbox's runs:

- **proven on the CLI**: the Claude Code form ran in the sandbox; the `gh-aw` form is the same
  product script;
- **proven on `gh-aw` with `engine: claude`**: ran in the sandbox's `gh-aw` gate loop;
- **compiled only**: `gh aw compile` accepts it, and it has not run yet;
- **unverified on Copilot**: it depends on `engine: copilot`, which the sandbox never runs;
- **accepted difference**: the two forms differ, by decision.

A change that adds a field or a behaviour adds its row.

## Abstract tools

| Abstract tool | Claude Code | `gh-aw` | State |
| --- | --- | --- | --- |
| `read` | `Read` | always on: `gh-aw` gives every engine its read tools | accepted difference: a definition without `read` has no `gh-aw` form, and generation refuses it |
| `search` | `Glob`, `Grep` | always on, as `read`; the proof run's session offered `Read`, `Edit` and `Bash` only, and the Agent searched with the shell's `grep` and `ls` | accepted difference, as `read` |
| `edit` | `Edit`, `Write` | `tools.edit` | proven on `gh-aw` with `engine: claude` |
| `execute` | `Bash`, with only the `commands` prefixes | `tools.bash` with each prefix as `<prefix>:*` | proven on `gh-aw` with `engine: claude`: the definition's commands ran, and a command outside them was denied. `gh-aw` adds its own read-only commands (`ls`, `cat`, `grep`, ...) and, with the pull request outputs, `git add`, `git commit`, `git checkout` and their like, so only the prompt keeps the Agent from git: accepted difference |
| (none) | `Task`, MCP and web tools denied, slash commands disabled | the Claude engine allows `Task` and `Skill`, and the proof run's session offered neither; no web tool is configured | accepted difference |

## Fields of an Agent definition

| Field | Claude Code | `gh-aw` | State |
| --- | --- | --- | --- |
| `model` | `--model <alias>` | `engine.model: <alias>` on `engine: claude`; the same alias, resolved against the Copilot catalog, on `engine: copilot` | proven on `gh-aw` with `engine: claude`: `opus` ran as `claude-opus-5-5`; unverified on Copilot |
| `effort` | `--effort <effort>` | `CLAUDE_CODE_EFFORT_LEVEL` in `engine.env` on `engine: claude`; `<alias>?effort=<effort>` on `engine: copilot` | proven on `gh-aw` with `engine: claude`: the variable reaches the engine's step; unverified on Copilot |
| `skills` | copied into the view, named in the prompt | inlined into the prompt with every file of the Skill; also copied into the view, where its links resolve | proven on `gh-aw` with `engine: claude` |
| `tools`, `commands` | see "Abstract tools" | see "Abstract tools" | as above |
| `reads` | the Reference material copied into the view | the same view, built by the agent job's own steps before the Agent | proven on `gh-aw` with `engine: claude` |
| `writes` | the path check in `publish`, before anything is pushed | the same path check in a step of the `safe_outputs` job, before any safe output, on `gh-aw`'s bundle: a change carried as a patch alone, or a bundle that starts anywhere but where the Agent was put, is refused; `allowed-files` and `protected-files` as `gh-aw`'s coarser layer on top | proven on `gh-aw` with `engine: claude` for a change inside `writes`, and for the refusal of an empty one; the other refusals are proven on real bundles by hand |
| `timeout` | the Agent step's `timeout-minutes`, and the job's with 15 minutes more | `timeout-minutes`, and `jobs.agent.timeout-minutes` with 15 minutes more | compiled only |
| `max_turns` | `--max-turns <max_turns>` | `max-turns` | proven on `gh-aw` with `engine: claude`: `--max-turns` on the engine's command; unverified on Copilot |
| the body | the prompt, after `work.json` and the Skills | the prompt, inlined with the Product instruction file | proven on `gh-aw` with `engine: claude` |

## Behaviours of the adapter

| Behaviour | Claude Code | `gh-aw` | State |
| --- | --- | --- | --- |
| Which adapter runs | `runtime: claude-code`: the jobs `agent` and `publish` | `runtime: gh-aw`: the job `gh-aw-<agent>`, which calls the Agent's lock file; `guard`, `read` and `notify` are shared | proven on `gh-aw` with `engine: claude`: at start-run, on a "Request changes", and for the next Work item after a merge |
| Engine and its version | the pinned Claude Code CLI | `engine.id` from the environment file; on `engine: claude`, `engine.version` is the pinned CLI; the lock files are compiled by the pinned `gh-aw` | proven on `gh-aw` with `engine: claude`; unverified on Copilot |
| Generation | none | one source per definition, compiled with `inlined-imports: true`; `test` regenerates for the home repository's environment with the pinned `gh-aw` and fails on any difference or compile error | proven by `test`, with no secret |
| What the Agent reads at start | the prompt names `work.json` and the Skills | the compiled prompt names `work.json` and `input/execution.md`, which says whether it proposes, revises or amends | proven on `gh-aw` with `engine: claude` |
| HTML comments in the prompt | as written | outside code fences, written with entities (`&lt;!--`), because `gh-aw` removes comments from a prompt, inline code included | accepted difference |
| A long prompt | one argument of the CLI | `gh-aw` cuts it into chunks of about 20,900 characters and writes invalid YAML when one starts indented: the generator cuts the same way and moves such a cut with blank lines | proven by `test` |
| Agent configuration in the checkout | refused before the Agent; the Product instruction file appended to the system prompt | refused before the Agent by the same script; `engine.bare: true` | proven on `gh-aw` with `engine: claude` for a checkout that holds none; a refusal has not run |
| Pull request checkout | the working tree at `main`, or at the pull request's head for a Revision | `checkout` at the same ref with `pull-request: false` | proven on `gh-aw` with `engine: claude`, at `main` and at a pull request's head |
| Network | not filtered | `gh-aw`'s firewall: its defaults, plus `java` or `node` when the definition's commands build with them | accepted difference |
| Opening the pull request | the App's token in `publish` | `create-pull-request` with the App's credentials (`github-app`), on the Work item's branch (`preserve-branch-name`, `recreate-ref` over the claim), from the commit the product script made | proven on `gh-aw` with `engine: claude`; `recreate-ref` over a claim is unverified, since start-run's Planning has none |
| Who commits the Agent's change | `publish`, on a fresh runner, from the patch the agent job carried out | the Agent runs `product/scripts/gh-aw-publish.ts commit` before any safe output: `gh-aw`'s tools build the bundle from the commits of a local branch and refuse a change that is not committed (seen on 2026-12-09: the first proof run published nothing). The script puts the change on the Work item's branch as one commit, which a second run after more changes amends; the Agent still never runs git itself. The prompt tells the Agent to correct and call again a tool that answers with an error | proven on `gh-aw` with `engine: claude` |
| Which branch is written | `publish` pushes the Work item's branch, which the Agent never names | the Agent names the branch, and `recreate-ref` replaces one that exists: `allowed-branches` is the Work item's branch alone, and since `gh-aw` checks it in the Agent's job only, the `safe_outputs` step refuses a request for any other branch, and a new pull request on a Revision | proven on `gh-aw` with `engine: claude` for the Work item's branch; the step's refusals are proven by `test` |
| The App's token | minted for the working repository | `github-app.repositories` names the working repository: without it `gh-aw` mints the token for the repository of the event, the Delivery repository when Code runs on a Target | proven on `gh-aw` with `engine: claude`: start-run ran in the home repository and published in the Delivery repository. Code on a Target is compiled only |
| What the runtime writes by itself | nothing | no issue, comment or footer: `gh-aw`'s own issues for a failure, a missing tool, missing data, an incomplete run and a no-op are off, its footers too; a run that stops is the Work item's status. Threat detection's tracking issue is off as well (`report-as-issue: false`): it opened "[aw] Detection Runs" in the caller's repository when the first proof run's detection warned (seen on 2026-12-09). What it does add is hidden: HTML comments that name its workflow and run, at the end of what it publishes | proven on `gh-aw` with `engine: claude`: the proposal and the Revision wrote nothing else; the tracking issue's switch is compiled only |
| Drafts | Code opens drafts, the document Stages ready pull requests | `draft: true` for Code, `draft: false` for the document Stages | proven on `gh-aw` with `engine: claude` for a document Stage; Code's draft is compiled only |
| An empty proposal | refused by `check`, except for an Amendment and Code for a changed Contract | refused by the script, which tells the Agent to report the run incomplete, and by the `safe_outputs` step. No `allow-empty`: once it is set `gh-aw` builds no patch at all, and every proposal is published empty (seen on 2026-12-09, when the step refused the first proof run). Code for a changed Contract still opens, on the commit of its Contract copies | accepted difference: an Amendment that changes nothing opens no pull request. That `report_incomplete` ends the run as failed, so that `notify` writes "Work item stopped", is unverified |
| An Amendment that changes nothing | the pull request opens on an empty commit, and the App asks its Artifact's owning teams for review, since no file names them | no pull request: see "An empty proposal" | accepted difference |
| A Revision | push, body rewritten, reply posted | the script commits on a local branch of the Work item's name, made at the head commit the working tree holds; then `push-to-pull-request-branch` (`base-branch: main`), `update-pull-request` and `add-comment`, each on the Revision's pull request, with the App's credentials. A Revision that changes nothing skips the push | proven on `gh-aw` with `engine: claude`; a Revision that changes nothing is compiled only |
| A Revision's commit date | when its reviews were read, so the next Revision reads what came after | the script dates its commit the same way, but `gh-aw` writes the commit again when it pushes, and the date is the push's (seen on 2026-12-10: six minutes after the reviews were read): a review submitted while the Agent ran is answered by no Revision until the next request | accepted difference |
| Commits | the App as author, messages with `Refs:` trailers; Code commits the Contract copies first | the script's commit, with the same message, after the adapter's local commit of the Contract copies for Code, which keeps its local message. `gh-aw` writes each commit again through GitHub's API when it pushes: the message stays, the author becomes the App under GitHub's own address, and GitHub signs it | proven on `gh-aw` with `engine: claude` for a document Stage; Code's two commits are compiled only |
| The body and the reply | written by `publish` with the commit | printed by `product/scripts/gh-aw-publish.ts`, which the Agent runs and passes to the safe outputs; links point at the Work item's branch, and no commit is named, since `gh-aw` writes the commit again when it pushes. `gh-aw` keeps a new pull request's body as passed, and writes a rewritten body and a comment again from what it parsed: blank lines move, and `<details>` and `<summary>` land on two lines, which the reader of a body's Agent part allows for | proven on `gh-aw` with `engine: claude` |
| Who holds the adapter's part of the body | `publish`: the Agent's text cannot change the head line, the record or a marker | the Agent passes the printed text, and nothing checks that it is unchanged: a misled Agent could alter the head line, its record or a marker. The path check and the Gate do not depend on it | accepted difference |
| The title of a revised pull request | rewritten with the body | kept: `update-pull-request` changes the body only | accepted difference |
| Markers (`<!-- aidlc:revision n -->`, `<!-- aidlc:answers ... -->`) | HTML comments | inline code, because `gh-aw` removes HTML comments from what it publishes; every reader still finds them | accepted difference; the Revision's marker is proven on `gh-aw` with `engine: claude` |
| Mentions and HTML | as written | `gh-aw` neutralizes `@` mentions and tags outside its allowed list. In a comment and a rewritten body it reads `<code>` inside `<sub>` as text, so the footers carry code spans there (seen on 2026-12-10) | accepted difference |
| Design images | rendered in `publish` with the Devkit's static kit | not rendered: the proposal carries the mocks only | accepted difference, until the render runs before the safe outputs |
| Agent record | from the transcript: model, duration, turns, tokens, denials | what is known before the run, and a link to the run; `gh aw audit` reads the rest | accepted difference (ADR-0013) |
| Transcript | an artifact of the run, kept 30 days | `gh-aw`'s own artifacts of the run | accepted difference |
| Threat detection | none | `gh-aw`'s default, without its tracking issue; `threat_detection: false` turns it off. It runs the engine once more per execution, with the Agent's model, and at `gh-aw`'s default a detector that fails warns and does not stop the safe outputs: the path check does | proven on `gh-aw` with `engine: claude`: it ran on the proposal and on the Revision, and warned on the first run, which carried no patch |
| Who may start an Agent | the login guard of `agent` and `publish` | the login guard of the job that calls the lock file; `on.roles: all` inside it | proven on `gh-aw` with `engine: claude` for a login the guard allows; a refusal has not run |
| Size of the workflow tree | small: `agent` is about 40,000 characters | a lock file is about 200,000 characters, and GitHub reads a workflow with all it calls, each as often as it is called, up to a size: 22 lock files in one tree start, 24 do not ("Maximum object size exceeded" at startup). `aidlc` reaches `agent` three times, and the workflow invariants hold every tree under a budget | seen on 2026-12-09; proven by `test` |
| Grants | every job reads, the App's token writes | the lock files' `safe_outputs` and `conclusion` jobs ask for write; every caller up to the stub grants it, since a called workflow may not ask for more than its caller grants, even in a job it skips (seen on 2026-12-09); the workflow invariants refuse write on the run's token anywhere else | proven on `gh-aw` with `engine: claude`: a run of the stub starts with these grants, and the jobs that write published |
| A failed or cancelled run | "Work item stopped" by `notify`, with the failed step's cause | "Work item stopped" by `notify`, naming the `gh-aw` workflow and `gh aw audit`; `gh-aw`'s failure issue is off | proven on `gh-aw` with `engine: claude` for a proposal refused in `safe_outputs` and for an Agent that fails: `notify` wrote "Work item stopped" in the run's summary, the claim stayed, and the next evaluation started nothing. A Revision's comment is compiled only |
| "Commit pushed" comments | none | `gh-aw` may comment on a push, and posted none in the proof run; `revision_limit` counts only the replies' markers | accepted difference |
| Nesting | stub, `aidlc`, `evaluate`, `agent` | one level more: the lock file | proven on `gh-aw` with `engine: claude`: start-run and a run of the stub ran with the lock files in their tree |
| The view read-only | `chmod` before the Agent | the same `chmod`, under `gh-aw`'s sandbox | unverified |
| The canary run | `canary: true` on start-run | none | accepted difference |
