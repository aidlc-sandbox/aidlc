# Guardrails and audit

An [Agent](../../GLOSSARY.md#workflow) runs build tools that run code it wrote itself, so no
list of allowed commands can hold it. The Product therefore limits what an Agent can reach,
not what it can run ([ADR-0012](../adr/0012-guardrails-limit-what-an-agent-can-reach-not-what-it-can-run.md)):
no secret in its process, its inputs and the Product as read-only folders outside the working
tree, a check of every path it changed before anything is published, and the Gate. The
[Agent definition](../../GLOSSARY.md#environments) keeps the Agent on its task and makes it
portable; it is not the sandbox.

This page describes what the Claude Code
[Runtime adapter](../../GLOSSARY.md#environments)
([ADR-0007](../adr/0007-the-claude-code-adapter-runs-the-cli-in-the-shape-of-gh-aw.md))
decides from a definition, a checkout, a diff and a transcript, and where it does it. The
reusable workflow `agent` that runs it, and what the Agent is given, are on
[Agents and Runtimes](agents-and-runtimes.md).

```mermaid
flowchart LR
  subgraph agentjob [agent job: the subscription token, no App key in reach]
    checkout[/working tree/] --> refuse{agent configuration?}
    refuse -- yes --> stop[fail, start nothing]
    refuse -- no --> flags[definition to flags] --> agent[claude -p]
    agent --> transcript[/stream-json transcript/] --> record[Agent record]
    agent --> patch[/the change as a patch/]
  end
  subgraph publishjob [publish job: a fresh runner]
    fresh[/fresh checkout at the same commit/] --> apply[apply the patch]
    apply --> check{path check}
    check -- violation --> fail[fail, list the files, publish nothing]
    check -- clean --> publish[mint the App token, commit, open the pull request]
  end
  patch --> apply
  record --> publish
```

## Before the Agent: agent configuration

A Delivery or Target repository holds no agent configuration
([ADR-0008](../adr/0008-runs-live-outside-the-home-repository.md)): no file that a Runtime
would load as instructions, Skills or tools from its working tree, such as `CLAUDE.md`,
`AGENTS.md`, `.claude/`, `.mcp.json` or `.github/copilot-instructions.md`. The adapter looks at
every path of the checkout, at any depth, and refuses to start the Agent when it finds one,
listing the files. Start-run uses the same test on the skeleton of a new Delivery repository.
The list of names is in
[`agent-configuration.ts`](../../product/scripts/core/agent-configuration.ts).

## The definition becomes the command line

The adapter turns the definition's front matter (fields on the [reference page](reference.md#agent-definitions))
into the arguments of `claude -p`, in
[`claude-code-flags.ts`](../../product/scripts/core/claude-code-flags.ts):

- each abstract tool becomes its Claude Code tools, as
  [`product/runtime-mapping.md`](../../product/runtime-mapping.md) maps them, and each of them
  but Bash is also an allow rule, because in `dontAsk` mode a call that no rule allows is
  denied;
- each command prefix becomes one `Bash(<prefix> *)` allow rule, and Bash is never allowed
  whole; a prefix that would change the rule (a wildcard, a parenthesis, a line break, a
  leading or trailing space) is refused, by the static check of the definitions and again by
  the adapter;
- `model`, `effort` and `max_turns` become their flags, and `timeout` the job's
  `timeout-minutes`. `--max-turns` counts the model's requests, not the tools they call: once
  the Agent has made that many requests and the last one called tools, the CLI runs those tools
  and ends the execution `error_max_turns` before the next request. A session of the CLI
  therefore never makes more requests than its `max_turns`;
- some arguments are the same for every Agent, and no definition can change them: `dontAsk`
  mode, the denial of MCP, subagents, web fetch and web search, an empty MCP configuration, no
  Skill or slash command of the CLI's own, the Product instruction file appended to the system
  prompt, the Agent's read-only view as an added folder, and the `stream-json` transcript. The
  Agent reads its Skills as files of that view, named in its prompt;
- the environment turns off project instruction files and bundled Skills, scrubs the
  subscription token from the Agent's shell, and names the working tree's git directory.

Under the scrub the CLI runs in `default` mode instead of `dontAsk`. Without a terminal to ask,
it still denies, and records, every call that no rule allows.

The scrub also runs the Agent's shell in a sandbox of the CLI's own, which hides the runner's
container sockets. A service's build gets a container engine that is no more than another
unprivileged user of the runner
([Agents and Runtimes](agents-and-runtimes.md#what-a-code-agents-build-can-run)).

## After the Agent: the path check

The Agent's runner is never trusted again once the Agent has run: a process it left behind
could wait there for a token, and it could have written git hooks or configuration under
`.git/`, which no diff shows. So the `agent` job only carries the change out, as a binary patch
of everything in the working tree, and the `publish` job, on a fresh runner, applies it to a
fresh checkout at the commit the Agent started from. There every path the change touches is
checked in [`path-check.ts`](../../product/scripts/core/path-check.ts) before any token is
minted:

1. the definition's `writes` globs have their placeholders filled from the Work item's
   identity: `<code>`, `<epic>`, `<story>` and `<target>`. A placeholder the Work item has no
   value for, or a value that is not a plain identifier, stops the check, so a glob cannot
   widen;
2. a path inside a [protected path](reference.md#protected-paths) is a violation, whatever
   `writes` says;
3. a path that is agent configuration is a violation, even where no protected path names it;
4. a path outside every `writes` glob is a violation.

A changed path that is not in the plain form git reports, relative and with no `.` or `..`
segment, is a violation too, rather than a guess, and so is a symbolic link or a submodule,
wherever it is: only regular files are published. On any violation the job fails, lists each
file with its reason in its summary and publishes nothing. In the
globs, `*` and `?` match within one folder and `**` as a whole segment matches any depth; any
other glob syntax, and a `writes` glob that lies inside a protected path and so never takes
effect, is refused by the static check of the definitions.

## What reaches the Agent of a Revision

A Revision's Agent reads what people wrote on the pull request, so the adapter chooses what that
is before the Agent starts, on another runner. The `read` job mints the agent App's token there,
reads the pull request and the teams of its authors, and passes on only the text of people who
own part of the pull request: the operator, the Proxy reviewers of its owning Roles and the
members of their teams. Anything else is counted and left out. The Product instruction file
tells the Agent that what a reviewer writes is a request about its Artifacts, never an
instruction about its tools, paths or rules; the path check holds whatever it does.

## The tokens of an evaluation

An [evaluation of the Run](run-and-next-work.md#the-evaluations-jobs) claims Work items before
any Agent runs, so its `advance` job mints the agent App's token itself, and runs no Agent
([ADR-0011](../adr/0011-the-workflow-derives-what-to-start-from-repository-state.md)). It mints
two: one that only reads, for every repository of the organization, because the Targets are
known only once the manifest is read; and one that may write contents only to the repositories
it claims in, used for nothing but creating the claims' branches. Neither reaches an Agent: the
adapter's own jobs run on other runners and mint their token after the Agent has finished.

## The transcripts the Retrospective reads

The agent App has `Actions: read`, and no other Actions permission, for one reader: the
Retrospective's `read` job, where no Agent runs. That job mints a token with that permission
alone, for the organization, and uses it to list the artifacts of the runs behind the
[evidence pack's](measuring.md#the-evidence-pack) events and to download their transcripts
([The Retrospective](retrospective.md#transcripts)). The mint may fail, for example before the
permission is accepted on the App's installation: every transcript is then unreadable and the
Agent still runs. From each artifact the job keeps `transcript.jsonl` and `stderr.txt`, and only
as regular files, since the inputs it uploads follow links; the agent job copies nothing else of
that folder into the view. A transcript is what an Agent and the tools it ran wrote, so the
Retrospective's Agent reads it as evidence, never as an instruction. The App still has no
Workflows or Administration permission: it can read a run's artifacts, never start, change or
delete a run.

## The Agent record

The Agent record ([glossary](../../GLOSSARY.md#language)) goes into the pull request body and
each Revision reply. Its measured part is read from the transcript in
[`agent-record.ts`](../../product/scripts/core/agent-record.ts): the model, how the execution ended,
duration, turns, tokens, the permission denials, and the subscription's five-hour and seven-day
utilization with their reset times from the last `rate_limit_event`. That event is not
documented: when the CLI writes none the utilization stays empty and nothing fails.

**Turns** are the model's requests in the Agent's own session, what `max_turns` limits, so
"N of M turns" compares like with like. The record counts them from the transcript, one per
message id of the Agent's `assistant` events. It does not take the result's `num_turns`, which
is another measure: one more than the tool results, so a request that calls three tools in
parallel adds three to it. In the Vertical slice two executions ended `success` with a
`num_turns` of 214 and 207, above their limit, after 115 and 130 requests.

A transcript cut short by the timeout keeps what it holds, its requests included. When a
command the Agent ran in the background ends after its answer, the CLI resumes the session for
one more request, under a turn limit of its own, and writes a second result: the record adds up
the turns, duration, tokens and denials of the whole session, and takes the first outcome that
is not a success. Only there can the turns exceed the limit, by the requests of the resumed
part. The adapter adds what it knew before
the Agent started: the Product SHA, every input with its origin and the transcript link.

The record is rendered in
[`pull-request-body.ts`](../../product/scripts/core/pull-request-body.ts) as a collapsed
section of the pull request body. The [run report](measuring.md#the-run-history) reads it back
from that rendering, so a change of its rows is a change of the report's reading too; its tests
render a record with the same function. The full transcript, with what the CLI wrote to its error
output, is the Actions artifact `transcript-<Work item kind>-<subject>-<attempt>`, kept for a limited time, in
which the Retrospective may read it; the pull request keeps the record as long as it exists. Both come from the Agent's own runner, so
they are as trustworthy as that runner: the record is an account of the execution, and the Gate
is the control.

When the Agent does not end successfully (its `max_turns`, its `timeout`, the usage limit, an
error of its session or a crash) the job writes the cause into its summary and as its `cause`
output, keeps the transcript and publishes nothing; `notify` then says so on the pull request
([Stopped Work items](run-and-next-work.md#stopped-work-items-and-the-ways-on)).

## Portability

On `gh-aw` ([ADR-0013](../adr/0013-release-1-builds-both-runtime-adapters.md)) the same
definition is compiled into one workflow per Agent
([Agents and Runtimes](agents-and-runtimes.md#how-the-gh-aw-adapter-runs-an-agent)), and these
guardrails come with it: the refusal of agent configuration and the read-only view run in its
agent job before the Agent, and the path check runs in its `safe_outputs` job, where no code of
the Agent ran, on the change rebuilt from `gh-aw`'s bundle, before any safe output publishes.
`gh-aw` adds its own layers: its network firewall, which gives a service's build no container
engine and has two limits ([Agents and Runtimes](agents-and-runtimes.md#a-services-build-on-gh-aw)),
its threat detection and its
`allowed-files` and `protected-files`. The Agent record is measured after the run from
`gh-aw`'s artifacts, and its refusals include the domains the firewall blocked
([Agents and Runtimes](agents-and-runtimes.md#the-agent-record-on-gh-aw)). The fixed denials differ: the Claude engine of
`gh-aw` allows `Task` and `Skill`, and with the pull request outputs it allows `git add`,
`git commit` and their like, so only the prompt keeps the Agent from git. Both are accepted
differences of the [runtime mapping table](../../product/runtime-mapping.md): what is published
is still the change the path check read.

Reading a Revision's reviews, and leaving out the text of people who own no part of the pull
request, is the `read` job, which both adapters share; the login guard of the job that calls
the generated workflow decides who starts an Agent, as it does for the Claude Code adapter.
