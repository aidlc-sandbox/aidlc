# An MCP server under the two Runtimes' guardrails

Researched on 2026-12-15 for ticket 02 of the Company inputs map. Question: if an Agent were given
one read-only MCP server (GitHub's), what would each Runtime need, what could each still
guarantee, and what would be recorded? The decision that waits is "How an Agent gets the Reference
material". Nothing was run: no workflow, no dispatch, no write on GitHub. The pins read are the
Claude Code CLI 2.1.337 and `gh-aw` v1.2.2 (`product/config/environments/sandbox.yaml`). The
`gh-aw` source was read at the tag `v1.2.2`; the Claude Code, GitHub MCP server and Copilot CLI
pages are unversioned, so a claim from them holds for "the page as read on 2026-12-15", and the
CLI's own minimum versions they quote (2.1.221, 2.1.246, 2.1.251) are all below the pin.

## Summary

What decides, per Runtime. "Fallback" is `copilot -p`.

| | Claude Code CLI | `gh-aw`, Claude engine | `gh-aw`, Copilot engine | Fallback `copilot -p` |
| --- | --- | --- | --- | --- |
| Can one read-only GitHub MCP server limited to named tools be given? | Yes, in documentation: `--mcp-config` with `--strict-mcp-config`, an allow rule `mcp__github__<tool>`, and the server's own tool and read-only limits as headers. Needs a change to the fixed denial. | Yes: `tools.github` with `allowed:`; the server is read-only always (hard-coded). | Same front matter; the compiler emits `--allow-tool github(<tool>)` per name. | Documented pieces exist (`--allow-tool 'github(tool)'`, `--available-tools`); the built-in server's own limits are not documented. |
| Where would the credential sit? | In the environment of the `Run the Agent` step, expanded by the CLI into a header: the first time a GitHub credential would be live while the Agent runs. | In the gateway container's environment, minted by a step of the agent job; the Agent gets a gateway URL and a gateway identifier, no GitHub credential. | The same, plus the engine step's environment; the sandbox hides the variable from the agent container. | In `~/.copilot/mcp-config.json` or the environment, by `${VAR}`; not documented further. |
| Could the Agent's own commands read it? | Not by the repository's own account of the scrub (a scrubbed shell has its own process list), but that was proven for the subscription token only. Unverified for a new variable. | Source says no: the variable is excluded from the agent container (`--exclude-env`). Unverified by a run. | Same source claim; unverified by a run. | Not documented. |
| Does anything but the credential limit repositories, paths, refs? | Repositories and tools: only the token. No allow rule can match a parameter. Parameter deny rules exist, as exact-value denials. | Repositories: yes, the gateway's `allowed-repos` guard policy. Paths and refs: no. | Same as the Claude engine (the gateway is the same). | Not documented. |
| What record of the calls is kept? | `stream-json` transcript, 30 days: the tool calls are expected in it, arguments and results unverified. The Agent record keeps no call today. | Gateway logs `gateway.jsonl` (tool, sizes, duration, status) and `rpc-messages.jsonl` (full JSON-RPC payloads) in the `agent` artifact, retention the repository's default. | Same gateway logs; the engine's own log is separate. | `--share` writes a markdown transcript; what the log directory holds of an MCP call is not documented. |

Three findings carry the decision.

1. **Neither Runtime can keep an Agent from one file of a repository its credential reads.**
   The Claude Code CLI has no parameter allow rule for MCP tools. `gh-aw`'s gateway scopes by
   repository (`allowed-repos`), by integrity and by role, and has no field for a path or a ref.
   GitHub's own server documents none either. Today's mechanism (a sparse checkout at a pinned
   tag, ADR-0009) is stronger than any MCP route, and `gh-aw`'s own documentation recommends a
   sparse `checkout:` for reading another repository.
2. **On the Claude Code adapter the server needs a GitHub credential alive during the Agent**, which
   today's workflow forbids on purpose (`agent.yml` lines 454-459: the read token is revoked before
   the Agent). On `gh-aw` the credential sits in a container beside the Agent, not in it.
3. **The record exists on `gh-aw` and is a conversation to design on the CLI.** `gh-aw` keeps every
   call's tool and, in `rpc-messages.jsonl`, its payload; the Product's Agent record keeps none of
   it today on either Runtime.

## What is mounted and denied today

| Runtime | What the repository does | Where |
| --- | --- | --- |
| Claude Code CLI | `claude -p` gets `--disallowedTools mcp__* WebFetch WebSearch Task` and `--strict-mcp-config`, and never `--mcp-config`: with the flag alone the CLI loads no server. | `product/scripts/core/claude-code-flags.ts` lines 77 (`FIXED_DENIALS`), 116, 117 |
| Claude Code CLI | A checkout that holds `.mcp.json` at any depth is refused before the Agent, and `**/.mcp.json` is a protected path. | `product/scripts/core/agent-configuration.ts` line 10; `product/config/product.yaml` line 125 |
| Claude Code CLI | The Agent's step holds one secret, the subscription token; no GitHub token is valid then (revoked in a step of its own). | `.github/workflows/agent.yml` lines 454-459, 583-584 |
| `gh-aw` | Every Agent's source sets `tools.github: false`, `network.allowed: [defaults]`, `tools.edit`, `tools.bash` with its prefixes. | generator `product/scripts/core/gh-aw-workflow.ts` lines 524-531; e.g. `.github/workflows/aidlc-agent-stories.md` lines 161-168 |
| `gh-aw` | The compiled gateway configuration holds one server, `safeoutputs`; the engine gets `--strict-mcp-config` and `--allowed-tools ...,mcp__safeoutputs`; the firewall's allow-list is the 29 `defaults` entries, none of them GitHub's. | `.github/workflows/aidlc-agent-stories.lock.yml` lines 1590-1646, 1744, 1774 |
| both | "MCP ... denied" is a row of the mapping table, an accepted difference for `gh-aw`. | `product/runtime-mapping.md` line 28; ADR-0006 line 39; ADR-0012 line 44; `docs/how-it-works/guardrails-and-audit.md` lines 66-70 |

## 1. Declaring the server

| | Claude Code CLI | `gh-aw`, Claude engine | `gh-aw`, Copilot engine | `copilot -p` |
| --- | --- | --- | --- | --- |
| Where declared | A JSON file or string given to `--mcp-config`; with `--strict-mcp-config` only these load, and `.mcp.json`, `~/.claude.json` and plugins are skipped (S1, S2). Bare mode loads only servers given by flag (S3). | Front matter `tools.github` (built-in) and `mcp-servers:` (custom) (S5, S6). The compiler writes the gateway configuration; a converter writes the engine's file `mcp-servers.json` with `type: http` pointing at the gateway (S20). | Same front matter. The converter writes `~/.copilot/mcp-config.json`; the engine runs with `--disable-builtin-mcps` (S20, S21). | `~/.copilot/mcp-config.json`, `.mcp.json` or `.github/mcp.json` after folder trust; the GitHub server is built in "without any additional configuration" (S15). `--additional-mcp-config` and `--disable-builtin-mcps` are not on the pages read. |
| Remote or local | Remote: `type: http`, `url`, `headers`. Local: stdio `command`, `args`, `env`. Both documented (S1). | `tools.github.mode`: `local` (default, Docker image `github-mcp-server`), `remote` (`https://api.githubcopilot.com/mcp/`), `gh-proxy` (pre-authenticated `gh`, no MCP server) (S5 lines 117-142). | Same. | Not documented which of the two the built-in server is. |
| What `gh-aw` mounts by default | | With no `tools.github` line: toolsets `context`, `repos`, `issues`, `pull_requests`, `users` (S5). Our generator writes `github: false`, so none (see above). | Same. | n/a |
| Limited to named toolsets | Server side: header `X-MCP-Toolsets`, or `GITHUB_TOOLSETS` for the local server (S7, S8). | `tools.github.toolsets: [repos]` becomes `GITHUB_TOOLSETS` or `X-MCP-Toolsets` (S17 `mcp_renderer_section_helpers.go` lines 119-172). | Same. | Not documented. |
| Limited to named tools | Server side: header `X-MCP-Tools` (an unknown name stops startup) or `--tools`/`GITHUB_TOOLS` (S7, S8). Client side: allow rule `mcp__github__get_file_contents`; `mcp__github__*` for all; deny wins over allow (S4). | `tools.github.allowed: [get_file_contents]` becomes `--allowed-tools mcp__github__get_file_contents` (S17 `claude_tools.go` lines 343-364). `{name, max-calls}` caps calls, enforced by the gateway (S5). **If `allowed` is omitted the whole read-only default list is allowed.** | `--allow-tool github(get_file_contents)` per name; with no `allowed`, `--allow-tool github` for the whole server (S17 `copilot_engine_tools.go` lines 196-240). | `--allow-tool 'github(create_issue)'`-style rules, `--available-tools`, `--excluded-tools` (S16). Whether they bind the built-in server: not documented. |
| Read-only | Server side only: header `X-MCP-Readonly: true`, or URL suffix `/readonly` (S7); the local server's `--read-only` (S8). | Always on: `getGitHubReadOnly()` returns `true`; it sets `GITHUB_READ_ONLY=1` or `X-MCP-Readonly: true` and cannot be switched off from front matter (S17 `mcp_github_config.go` lines 325-327; `mcp_renderer_section_helpers.go` lines 119-172). | Same. | Not documented for the built-in server. |

Confidence: high that the front matter, flags and headers behave as the source says; medium that
the server honours them as the page says (the headers and flags are those of GitHub's server, not
checked against its code).

## 2. The credential

| | Claude Code CLI | `gh-aw`, Claude engine | `gh-aw`, Copilot engine | `copilot -p` |
| --- | --- | --- | --- | --- |
| Which token | Whatever the declaration names: a header `Authorization: Bearer ${VAR}` (S1). GitHub's page uses a personal access token. | `tools.github.github-token`; else a minted App token if `github-app:` is set; else the magic secret `GH_AW_GITHUB_MCP_SERVER_TOKEN`, then `GH_AW_GITHUB_TOKEN`, then `GITHUB_TOKEN` (S5; S17 `github_token.go` lines 25-35, `mcp_environment.go` lines 84-107). | Same. | `${VAR}` of the environment, or a header; `GITHUB_TOKEN` and `COPILOT_GITHUB_TOKEN` values are redacted from output by default (S16). |
| Can it be an App installation token narrowed to named repositories | The token can be minted as `agent.yml` mints today (`repositories:` and `permission-contents: read`, lines 405-414). That GitHub's remote server accepts an installation token is **not stated** on the pages read (S7, S8). | Yes, documented: `tools.github.github-app` with `client-id`, `private-key`, `owner`, `repositories: [...]`; the token carries the job's `permissions:` and is revoked at the end of the run (S11 lines 556-584). Whether the remote server accepts it is the same open point; local mode is the documented path. | Same. | Not documented. |
| Where it sits while the Agent runs | In the `Run the Agent` step's environment, read by the CLI process when it expands `${VAR}`; the CLI "keeps the credentials for its own API calls" (S10). It would be the first GitHub credential live during an Agent run on this adapter. | Minted by a step of the agent job (`github-mcp-app-token`), handed as `GITHUB_MCP_SERVER_TOKEN` to the step that starts the gateway, then into the server's container environment (S17 `compiler_github_mcp_steps.go` lines 177-242, `mcp_environment.go` lines 84-107). The Agent's configuration file holds the gateway URL and `agentId` (the gateway's own identifier), not the GitHub token (S20). | Same, and `GITHUB_MCP_SERVER_TOKEN` is also in the engine step's environment (`copilot_engine_execution.go` lines 660-673); the sandbox is told to hide it (`ComputeAWFExcludeEnvVarNames` adds it when the GitHub tool is present; `--exclude-env`, `awf_env.go` lines 87-145, `awf_command_builder.go` lines 616-631). | Not documented. |
| Can the Agent's commands read it | The repository's own account: the scrubbed shell "has its own process list, so it cannot read the token from the CLI's process" (`docs/how-it-works/agents-and-runtimes.md` lines 224-228). The scrub removes a credential "by its variable name or by the shape of its value" and **leaves `GITHUB_TOKEN`, `GH_TOKEN` in place**; on Linux the Bash subprocesses get their own PID namespace (S10). So the variable must not be named `GITHUB_TOKEN` or `GH_TOKEN`. Proven for the subscription token only. | Not by the source: the credential lives in another container. The Agent can read the gateway's `agentId` from the mounted configuration (`${RUNNER_TEMP}/gh-aw` is mounted read-only into the agent container, lock line 1773), and an `agentId` is an authorization to the gateway, whose tools the Agent already has. Not run. | As the Claude engine, plus the `--exclude-env` layer. | Not documented. |
| Does `${VAR}` expansion apply to `--mcp-config` | The page states it for `.mcp.json` (in `command`, `args`, `env`, `url`, `headers`); "not stated" for `--mcp-config`. Names such as `ANTHROPIC_API_KEY`, `NPM_TOKEN` are read as empty in `url` and `headers`; "a name outside this set expands as written" (S1). | n/a | n/a | n/a |

Confidence: high for the `gh-aw` code paths (read at the tag); medium for the CLI's header
expansion and the scrub applying to a new variable; both settled by one run (see the last section).

## 3. The network

| | Claude Code CLI | `gh-aw`, Claude engine | `gh-aw`, Copilot engine | `copilot -p` |
| --- | --- | --- | --- | --- |
| What the server needs | Remote: egress to `api.githubcopilot.com` (S1). Local Docker: egress to `api.github.com` and a pull of the image from `ghcr.io`. | Remote: `api.githubcopilot.com` from the gateway. Local: the image `ghcr.io/github/github-mcp-server` and `api.github.com`. | Same; the Copilot CLI's own model traffic also goes to `api.githubcopilot.com` (S18 lines 165-190). | Not documented. |
| What the Runtime's filter must admit | Nothing: the CLI adapter does not filter the network (`product/runtime-mapping.md`, row "Network"). So the opening is none, and equally nothing limits where the Agent's own commands reach. | Not documented for the GitHub server. `network.md` says "containerized `npx`/`uvx` MCP servers are launched by the MCP gateway outside the agent firewall" (S18 line 256), which suggests the server's own egress is not listed in `network.allowed`; the page does not say it for the GitHub image. The engine domain sets `claude` and `copilot` name `api.github.com`, `github.com`, `host.docker.internal` and are "not added automatically" (S18 lines 165-186). | Same. | Not documented. |
| Does it open anything else | If someone did add `github.com` to `network.allowed`: "this suffix also permits GitHub Packages" (S18 line 186). | Same. | Same. | n/a |

Confidence: medium; the source and docs do not state the case. One run with `tools.github` on and
the firewall's `audit.jsonl` read afterwards settles it.

## 4. What can still be guaranteed

| | Claude Code CLI | `gh-aw`, Claude engine | `gh-aw`, Copilot engine | `copilot -p` |
| --- | --- | --- | --- | --- |
| Named tools | Yes, twice: server header `X-MCP-Tools`, and `--allowedTools mcp__github__<tool>` under `dontAsk` (a call no rule allows is denied) (S4, S7). | Yes: `allowed:` makes the engine's allow list, and the gateway enforces `max-calls` (S5). | Yes, by `--allow-tool github(<tool>)`. | Documented flags; binding on the built-in server not documented. |
| Named repositories | Only the credential's reach. Settings cannot match an MCP parameter: "a rule with parentheses is skipped" in a settings file; a parameter deny rule is possible by `--disallowedTools`, "a parameter rule matches when Claude calls the tool with that parameter set to that exact value" (S4): a list of what to refuse, never of what to admit. An allow rule with a specifier "doesn't match any call". | Yes: `tools.github.allowed-repos: ["owner/repo", "owner/*"]` or `current`, a guard policy of the gateway; a call outside answers JSON-RPC error `-32002` and the log keeps the repository (S9 lines 63-102, S12 lines 109-125, S17 `gateway_logs_types.go` lines 60-83). A guard, not a boundary: "a guardrail to prevent unintended access". The token's own scope is the second layer. | Same. | Not documented. |
| Named paths | No. | No: no field of the guard policy names a path; the specification's field list is repositories, roles, private repositories, integrity (S13). Not documented as a feature. | No. | Not documented. |
| Named refs | No. | No. | No. | Not documented. |
| Other limits | `X-MCP-Lockdown` hides public issue details of users without push access; "a best-effort content filter, not a security boundary" (S7). | `min-integrity` (`merged`, `approved`, `unapproved`, `none`) filters objects by author association; **on a public repository `approved` is applied automatically** (S5 line 87, S12). The sandbox's new repositories are public (`sandbox.yaml`), so a read of content by a non-member may be filtered. | Same. | n/a |
| Keeping an Agent from a file its Stage is not entitled to, in a repository its credential reads | Not by the Runtime. Possible only by credential (a token for another repository), or by not giving the file (today's view). | Not by the gateway. Possible by the sparse `checkout:` that `gh-aw` recommends for exactly this ("recommended alternative", S5 lines 45-62), which is today's mechanism. | Same. | Not documented. |

Confidence: high that no path or ref control exists in what was read; "not documented" is not "does
not exist": a guard policy beyond the fields read could be added by GitHub later.

## 5. The record

| | Claude Code CLI | `gh-aw`, Claude engine | `gh-aw`, Copilot engine | `copilot -p` |
| --- | --- | --- | --- | --- |
| What is kept of each call | The adapter writes `--output-format stream-json --verbose` (`claude-code-flags.ts` lines 119-120). `system/init` lists `mcp_servers` with status and `mcp_server_errors` for skipped entries; the result lists `permission_denials` (S3). That the main conversation's MCP calls appear as `tool_use` and `tool_result` events with arguments and result is the expected shape but **not stated** on the page read (it states it for subagent runs). A result over 25,000 tokens is cut, and one over 50,000 characters is saved to a file (S1, S10). | The gateway writes `gateway.jsonl` (server, tool, duration, input and output sizes, status, error) and `rpc-messages.jsonl` (each request and response as JSON-RPC, with `payload`, and guard refusals and `DIFC_FILTERED` events) (S17 `gateway_logs_types.go` lines 18-57, 170-186, S12 lines 355-385). The engine's own session is `agent-session.jsonl`/`agent-stdio.log`. | Same gateway files; the engine's log is the Copilot CLI's. | `--share` exports the session as markdown (S16); the log directory's content for an MCP call is not documented. |
| Where | The Actions artifact of the transcript. | `/tmp/gh-aw/mcp-logs/` is a path of the `<prefix>agent` artifact (lock line 2032). `gh aw logs --artifacts mcp` and `gh aw audit` read them (S14 lines 59-70; S19). The `usage` artifact holds "quantitative metadata only": no content (S14 line 264). | Same. | The file named by `--share`. |
| How long | 30 days (ADR-0012 line 64). | `retention-days: GH_AW_DEFAULT_ARTIFACT_RETENTION_DAYS || '0'` (lock line 2051); what `0` means on the Product's repositories is the repository's default, which the Product's own `actions_retention_days: 90` sets (`docs/how-it-works/reference.md` line 64); not checked on a run. | Same. | Not documented. |
| Can it enter the Agent record as "which inputs it was given and where each came from" | The record's `permissionDenials` are the only tool facts it reads (`agent-record.ts` lines 44, 106-107). A new row would be read from `tool_use` events of the transcript: possible, not built. | `gh-aw-record.ts` reads `<prefix>agent`; the same new row would be read from `rpc-messages.jsonl`. A guard refusal already has the code and the repository. | Same. | Not built. |

Confidence: high on the `gh-aw` files (source); medium on the CLI's transcript until one transcript
is read.

## 6. The smallest opening, Claude Code adapter

The least change to today's denial that admits one server's named tools and nothing else, all in
the pure core and the workflow, none run:

1. `claude-code-flags.ts`: take `mcp__*` out of `FIXED_DENIALS`, since a deny rule beats an allow
   rule ("deny, then ask, then allow", S4) and `--strict-mcp-config` already leaves no other server.
   Keep `--strict-mcp-config`; add `--mcp-config <file>` naming one `http` server `github`; add the
   named tools to `--allowedTools` as `mcp__github__<tool>`. Under `dontAsk` every other MCP tool is
   denied by omission. The file lives outside the working tree and holds `${VAR}`, never the secret,
   so `Read` cannot show it.
2. The server's own limits as headers in that file: `X-MCP-Readonly: true`, `X-MCP-Tools:
   get_file_contents` (plus `X-MCP-Toolsets` if the tool needs it), so a second layer sits on the
   server's side whatever the CLI does.
3. `agent.yml`: a mint step as the existing one (`repositories:` narrowed, `permission-contents:
   read`), its token in the environment of the `Run the Agent` step alone, under a name the scrub
   removes and that is not `GITHUB_TOKEN` or `GH_TOKEN`, and a revoking step with `if: always()`
   right after. This lifts the invariant of lines 454-459 for the length of the Agent.
4. `agent-configuration.ts` and the protected path for `.mcp.json` stay as they are: they guard the
   checkout, and the CLI reads the one file the adapter writes.
5. The mapping table gets a row (ADR-0006 asks for it): the `gh-aw` translation is `tools.github`
   with `allowed`, `allowed-repos`, `github-app.repositories`, `min-integrity` set on purpose.

What stays unsaid by the CLI: no allow rule limits repositories, paths or refs, so only the token's
repositories do; and the Agent record gets nothing new until a row is built.

## 7. Unverified on Copilot, and what the sandbox can run

| What | Where it can be settled |
| --- | --- |
| That `tools.github` with `allowed`, `allowed-repos`, `github-app.repositories` compiles and behaves as the source says, and that a refused repository answers `-32002` and is logged | Sandbox, `gh-aw` on `engine: claude`: the gateway is the same code under both engines. |
| That the gateway files appear in the `agent` artifact and `gh aw audit` shows the calls | Sandbox, same run. |
| Whether the firewall must list `api.github.com` for the GitHub server | Sandbox, same run, firewall `audit.jsonl`. |
| Whether an installation token works against the remote server and the local one | Sandbox, one `claude -p` run with a canary call, and one `gh-aw` run per mode. |
| Whether `--mcp-config` expands `${VAR}` in `headers`, and whether a differently named variable stays readable to the Agent's Bash | Sandbox, one `claude -p` run with a canary variable and a prompt asking for `env`. |
| That the main conversation's MCP calls appear with arguments and results in the CLI's `stream-json` | Sandbox, same run. |
| Everything the Copilot engine does: the `--allow-tool github(...)` form, the `--exclude-env` of the Copilot CLI's own step, `~/.copilot/mcp-config.json`, the Copilot CLI's log of an MCP call | Waits for the Corporate environment, or a `copilot -p` run with a Copilot Free token (ADR-0013 line 167 names that and its limit: it proves the fallback, not the target). |
| Corporate hosts: the server's URL (an enterprise host instead of `api.githubcopilot.com`), `GITHUB_HOST`, a mirror for the image (`container_pins`) | Corporate environment. |

## Open points

- That GitHub's remote server accepts an App installation token: not stated on the pages read
  (S7, S8); `gh-aw` documents the App path for tool authentication (S11) without naming the mode.
- Whether `--mcp-config` expands `${VAR}` and how the subprocess scrub treats a variable chosen
  for the purpose: not documented.
- Whether a main-conversation MCP call is written with its arguments and result in `stream-json`:
  not documented on the headless page.
- Whether the gateway-launched GitHub image is outside the firewall's allow-list: stated only for
  `npx`/`uvx` servers.
- Whether `copilot -p` can restrict the built-in GitHub server (read-only, toolsets, deny): the
  pages read (S15, S16) do not say; `--additional-mcp-config`,
  `--disable-builtin-mcps`, `--disable-mcp-server`, `--add-github-mcp-tool` are not on them.
- What the artifact's `retention-days: ... || '0'` yields on the Product's repositories.
- Whether the automatic `min-integrity: approved` of public repositories filters the Reference or
  a Delivery repository's content in the sandbox (both public); set the field on purpose.
- Whether the gateway's guard has path or ref fields in a later `gh-aw`: none at v1.2.2.
- The `mcp-servers:` route (a custom read-only server of the company's own, not GitHub's) was not
  examined beyond its existence (S6); it has the same gateway, logging and `allowed` machinery.

## Portability

The two Runtimes differ in who holds the credential: the CLI's process on the Claude Code adapter,
a container beside the Agent on `gh-aw`. The `gh-aw` form is the same front matter on both engines;
the Copilot engine changes only the allow flags and the engine's own configuration file, and its
behaviour is unverified until the Corporate environment exists (ADR-0013).

## Sources

Claude Code (unversioned pages, read 2026-12-15):

- S1. https://code.claude.com/docs/en/mcp
- S2. https://code.claude.com/docs/en/cli-reference (`--mcp-config`, `--strict-mcp-config`,
  `--tools`, `--disallowedTools`, `--allowedTools`)
- S3. https://code.claude.com/docs/en/headless (bare mode, `system/init`, `permission_denials`)
- S4. https://code.claude.com/docs/en/permissions (rule order, MCP rules, parameter rules)
- S10. https://code.claude.com/docs/en/env-vars (`CLAUDE_CODE_SUBPROCESS_ENV_SCRUB`,
  `MAX_MCP_OUTPUT_TOKENS`)

GitHub's MCP server:

- S7. https://github.com/github/github-mcp-server/blob/main/docs/remote-server.md
- S8. https://github.com/github/github-mcp-server/blob/main/README.md

`gh-aw` at the tag `v1.2.2` (https://github.com/github/gh-aw/blob/v1.2.2/...):

- S5. `docs/src/content/docs/reference/github-tools.md`
- S6. `docs/src/content/docs/guides/mcps.md`
- S9. `docs/src/content/docs/reference/cross-repository.md`
- S11. `docs/src/content/docs/reference/auth.mdx`
- S12. `docs/src/content/docs/reference/integrity.md`
- S13. `scratchpad/github-mcp-access-control-specification.md`
- S14. `docs/src/content/docs/reference/artifacts.md`
- S17. `pkg/workflow/` files `mcp_renderer_github.go`, `mcp_renderer_section_helpers.go`,
  `mcp_github_config.go`, `mcp_environment.go`, `github_token.go`, `claude_tools.go`,
  `copilot_engine_tools.go`, `copilot_engine_execution.go`, `compiler_github_mcp_steps.go`,
  `awf_env.go`, `awf_command_builder.go`; `pkg/cli/gateway_logs_types.go`,
  `gateway_logs_parsing.go`
- S18. `docs/src/content/docs/reference/network.md`
- S19. `docs/src/content/docs/reference/audit.md`
- S20. `actions/setup/js/convert_gateway_config_claude.cjs`, `convert_gateway_config_copilot.cjs`
- S21. `pkg/workflow/copilot_engine_execution.go` (`--disable-builtin-mcps`)

Copilot CLI:

- S15. https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers
- S16. https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-programmatic-reference
