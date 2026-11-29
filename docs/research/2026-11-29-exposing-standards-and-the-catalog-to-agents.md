# Research: exposing standards and the catalog to agents (2026-11-29)

A research agent gathered these findings on 2026-11-29 from GitHub Enterprise Cloud docs, the
GitHub REST reference, the github.blog changelog, Anthropic's Claude Code and Agent Skills docs,
and the `github/github-mcp-server`, `github/gh-aw`, `actions/checkout`,
`actions/create-github-app-token` and `anthropics/claude-code-action` repositories. Claims marked
**unverified** were not confirmed against a primary source and are collected at the end.
**Inference** marks a conclusion drawn from cited facts, not a fact stated by a source. Nothing
here was run: the Copilot runtimes cannot be exercised in the sandbox (see
`2026-11-29-copilot-as-the-corporate-runtime.md`, section 3.9).

This file builds on `2026-11-29-platform-and-tooling.md`,
`2026-11-29-sandbox-claude-subscription.md` (sections 5 and 6) and
`2026-11-29-copilot-as-the-corporate-runtime.md` (sections 2.6 and 3.6). It does not repeat what
they say about which instruction, skill and MCP files each runtime loads.

It makes no choice. Section 10 is a shortlist for a later decision ticket.

## Verdict

- **The three limits Northwind Lending observed in Copilot Spaces over MCP hold in substance.**
  - *Little space:* the docs confirm that a limit exists and give no figure.
  - *No indexing:* true over MCP. On github.com a space does search an attached repository, but
    that is the one source type the docs say is not available over MCP.
  - *No retrieval logic:* true over MCP. The toolset has two tools, list and get, and neither
    takes a query.
- **A space is the only mechanism with a native "collection drawn from several repositories".**
  Every other mechanism needs that grouping written down somewhere: in checkout paths, in an index
  file, in a skill, or in a search server's library names.
- **No mechanism has a native "area" selector that works in both runtimes**, except a file path.
  Area therefore ends up as a directory, a file name or a line in an index file.
- **Shortlist** (section 10): sparse checkout of the source repositories plus index files read on
  demand; Agent Skills as the carrier, one per collection; the GitHub MCP server's file-read tools
  driven by the same index files, where a checkout is not wanted.
- **Facts most likely to weigh on the decision:**
  - `GITHUB_TOKEN` reads only the workflow's own repository. Every cross-repository read of a
    private or internal repository needs a fine-grained PAT or a GitHub App installation token
    with `Contents: read`, in both runtimes.
  - In GitHub Agentic Workflows the agent gets credential-free checkouts and cannot fetch more at
    run time. What it needs must be checked out before it starts or read through GitHub tools
    with a separately configured token.
  - The "MCP servers in Copilot" policy is disabled by default for organizations and enterprises.
    Every MCP-based option depends on an administrator enabling it.
  - Code search through the GitHub MCP server is lexical, limited to 10 requests per minute, to the
    default branch and to files under 384 KB.
  - Copilot's semantic code search index is documented for Copilot Chat and the cloud agent only,
    not for Copilot CLI or GitHub Agentic Workflows.
  - External skills declared in a GitHub Agentic Workflow are pinned to a commit SHA at compile
    time, so a change in the source repository reaches the agent only after a recompile.

## 0. The shape of the material

### What must be served
- Northwind Lending sketched five collections (as five Copilot Spaces, which the company itself doubts):
  - `catalog`: the capabilities of all microservices.
  - `standards-backend`: coding, technology, integration, observability, delivery and similar
    areas.
  - `standards-frontend`: coding, technology, observability, delivery and similar areas.
  - `devkit-backend`: libraries and a Maven archetype.
  - `devkit-frontend`: libraries, design system components and an app scaffolder.
- Each collection is drawn from several repositories and is split into topic areas. One agent
  needs one or two areas of one or two collections.
- The **Catalog** holds two kinds of information per entry: capabilities (what the entry offers,
  when to use it and when not, the typical flow) and integration specifications (references to
  the capabilities, code snippets, OpenAPI).
  - The Architecture **Stage** needs capabilities only.
  - The Code **Stage** needs the integration specification of the chosen entries only.
  - Where the integration specifications live is not known. This file does not assume they are in
    the `catalog` collection.
- So a mechanism has to answer three selectors: **collection**, **area** within it, and, for the
  catalog, **entry** and **kind**.

### Runtimes compared
- **Sandbox:** Claude Code inside GitHub Actions through `anthropics/claude-code-action`, on a
  public repository on GitHub Free, with **Synthetic inputs** only.
- **Corporate environment:** GitHub Agentic Workflows (`gh-aw`) on the Copilot engine, with
  Copilot CLI (`copilot -p`) in GitHub Actions as fallback. Both run the same Copilot CLI.

## 1. Copilot Spaces

Primary sources:
- https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/prompting-and-context/spaces
- https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/customize-copilot/copilot-spaces/create-copilot-spaces
- https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-in-your-ide/customize-copilot/extend-copilot-with-tools-and-context/use-copilot-spaces
- https://docs.github.com/en/enterprise-cloud@latest/copilot/responsible-use/chat
- https://docs.github.com/en/enterprise-cloud@latest/rest/copilot-spaces/copilot-spaces
- https://docs.github.com/en/enterprise-cloud@latest/rest/copilot-spaces/resources
- https://github.com/github/github-mcp-server/blob/main/README.md
- https://github.com/github/github-mcp-server/blob/main/docs/remote-server.md

### 1.1 What a space holds
- "Spaces can include repositories, code, pull requests, issues, free-text content like
  transcripts or notes, images, and file uploads" (concept page).
- Sources are added as files, folders or entire repositories, as links to files, pull requests
  and issues, as uploads, or as pasted text (create page).
- The two source types behave differently (create page):
  - **Repository:** "Copilot doesn't load the entire project into memory. Instead, it searches the
    repository and retrieves only the most relevant content for your question."
  - **File:** "its full contents are loaded into Copilot's context window and considered for every
    query in that space."
- A space also carries free-text instructions (create page).
- The REST API names the resource types: `repository`, `github_file`, `free_text`,
  `github_issue`, `github_pull_request`, `media_content` and `uploaded_text_file` (resources
  reference).
- Copilot knowledge bases, the earlier feature for the same purpose, were retired on 2025-11-01
  and replaced by Spaces.
  https://github.blog/changelog/2025-08-20-sunset-notice-copilot-knowledge-bases/

### 1.2 Claim: "little space"
**The docs confirm a limit exists. They are silent on its size.**
- "Spaces have defined size limits, and GitHub Copilot Chat only processes a portion of the
  content you include. Not every file, document, or note in a space will be used in a response"
  (responsible-use page, "Context limits (Spaces)").
- No figure for size, number of sources or number of spaces appears on the concept, create,
  IDE or REST pages.
- The only quantitative statement found is relative and old: "Store twice as much context in
  Copilot Spaces" (2025-06-25).
  https://github.blog/changelog/2025-06-25-improved-attachments-and-larger-context-in-copilot-chat-in-public-preview/
- **Inference:** because a file source is loaded whole for every query, the practical ceiling for
  file sources is the model's context window.

### 1.3 Claim: "no indexing"
**Contradicted for a space used on github.com. Confirmed for a space read over MCP.**
- On github.com, an attached repository is searched, not loaded (quote in 1.1). The Spaces pages
  never use the word "index". Whether that search uses Copilot's semantic code search index is not
  stated (**unverified**).
- Over MCP: "When using Spaces in your IDE, repository context and uploaded files are not
  supported. You will have access to all other sources, including text content added via 'Add
  text content', GitHub files, issues, pull requests, and instructions from the space" (IDE page).
- So the one source type that is searched is the one that is dropped over MCP. What remains are
  sources that are delivered whole.

### 1.4 Claim: "no retrieval logic"
**Confirmed over MCP, as far as the tool definitions show.**
- The `copilot_spaces` toolset has two tools (github-mcp-server README):
  - `list_copilot_spaces`, with no parameters.
  - `get_copilot_space`, with `owner` and `name`, both required.
- Neither tool takes a query, a path or a source filter. No search tool exists in the toolset.
- The official docs do not describe what `get_copilot_space` returns (**unverified**). A
  community skill hosted in `github/awesome-copilot` says it "returns the space's full content"
  and that "space content can be large (20KB+)". That is not official documentation.
  https://github.com/github/awesome-copilot/blob/main/skills/copilot-spaces/SKILL.md
- **Inference:** over MCP the unit of selection is the whole space. An agent cannot ask for one
  area of a space.

### 1.5 Other documented facts
- **Where a space can be used.**
  - "Copilot Chat in GitHub", and in an IDE "using the GitHub MCP server" (concept page).
  - "Spaces can only be used in agent mode in your IDE, since spaces are accessed via the GitHub
    MCP server" (IDE page).
  - On the web, a chat session can start with a space attached.
    https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/copilot-surfaces/copilot-on-github
  - Copilot CLI: "The GitHub MCP server now includes Copilot Spaces tools for project-specific
    context" (2026-01-14).
    https://github.blog/changelog/2026-01-14-github-copilot-cli-enhanced-agents-context-management-and-new-ways-to-install/
- **The toolset is remote-only and off by default.**
  - It is listed under "Additional Toolsets in Remote GitHub MCP Server" (README).
  - "The Spaces toolset is not included in the default configuration". It is enabled with the
    header `X-MCP-Toolsets: default,copilot_spaces` or through the dedicated URL
    `https://api.githubcopilot.com/mcp/x/copilot_spaces` (IDE page).
- **Tokens.**
  - "For org-owned spaces, fine-grained PATs must be installed on the owning organization and
    include `organization_copilot_spaces: read`" (README).
  - "If an org-owned space contains repository-backed resources, the token must also have access
    to every referenced repository or the space may be treated as not found" (README).
  - The REST reference names classic PATs with `read:org`, fine-grained tokens and "GitHub App
    user access tokens". It does not mention GitHub App installation tokens (**unverified**
    whether they work).
- **Freshness.**
  - "GitHub files and other GitHub-based sources added to a space are automatically updated as
    they change" (concept page).
  - "Spaces will always refer to the latest version of the code on the `main` branch of the
    repository" (create page). No way to pin a branch, tag or commit is documented.
- **Several organizations.** "If your Spaces includes data from multiple organizations or mixes
  private and organization data, it may not work correctly in Copilot in the cloud" (concept
  page).
- **Management API.** The Spaces REST API has been generally available since 2026-05-18. It
  creates, updates and deletes spaces, collaborators and resources. A `github_file` resource is
  created from `repository_id`, `file_path` and `sha`.
  https://github.blog/changelog/2026-05-18-copilot-spaces-api-now-generally-available/
- **Plans and billing.** "Anyone with a Copilot license, including Copilot Free, can create and
  use Spaces." Questions asked in a space consume AI credits (concept page). Whether an MCP read
  of a space consumes credits is not stated (**unverified**).

### 1.6 Assessment against the ticket's points
- **Claude Code in GitHub Actions:** not documented as a use case. "Any host application that
  supports remote MCP servers should support the remote GitHub server with PAT authentication"
  (README), so the toolset should be reachable with `--mcp-config` and a PAT (**unverified**, not
  run). The PAT's owner needs a Copilot license.
- **GitHub Agentic Workflows:** `copilot_spaces` is not among the toolsets that `tools.github`
  accepts.
  https://github.github.com/gh-aw/reference/github-tools/
  **Inference:** it would have to be added as a custom HTTP server under `mcp-servers:`.
- **Copilot CLI:** the built-in GitHub MCP server exposes "the default CLI subset" of tools, and
  `--add-github-mcp-toolset` adds toolsets.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
  Whether the Spaces tools work when the CLI authenticates with `GITHUB_TOKEN` in a workflow is
  **unverified**.
- **Spanning repositories:** native. A space takes sources from any repository the token can
  read. This is the reason Northwind Lending looked at Spaces.
- **Collection plus area:** a space reproduces the collection directly, one space per collection.
  It has no area selector over MCP. **Inference:** selecting an area means one space per
  collection and area, with `list_copilot_spaces` as the index, or loading the whole collection.
- **Kind and catalog entry:** no selector. Same inference: one space per kind, or per entry.
- **Limits:** a size limit exists, with no documented figure (1.2).
- **Freshness:** automatic, from `main` (1.5).
- **Cost:** no infrastructure. Needs Copilot licenses and a PAT.
- **Maintained by hand:** the source list of each space. It can be scripted through the REST
  API.

## 2. Checking out several repositories in the workflow

Primary sources:
- https://github.com/actions/checkout/blob/main/README.md
- https://github.com/actions/create-github-app-token/blob/main/README.md
- https://github.github.com/gh-aw/reference/checkout/
- https://github.github.com/gh-aw/reference/cross-repository/
- https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md

### 2.1 The three forms
- **Full checkout.** `actions/checkout` takes `repository`, `ref` and `path`. The README shows
  several repositories checked out side by side or nested under the workspace. "Only a single
  commit is fetched by default."
- **Sparse checkout.** `sparse-checkout` takes newline-separated patterns. Cone mode is the
  default (`sparse-checkout-cone-mode: true`). The README's single-file example turns cone mode
  off.
- **Submodules.** `submodules: true` or `recursive` checks out the submodules recorded in the
  repository.

### 2.2 Tokens for cross-repository reads
- "`${{ github.token }}` is scoped to the current repository, so if you want to checkout a
  different repository that is private you will need to provide your own PAT" (checkout README).
- The gh-aw docs say the same: "The checkout token must have read access to the target
  repository, since `GITHUB_TOKEN` is scoped to the workflow's own repository."
  https://github.github.com/gh-aw/reference/github-tools/
- **Fine-grained PAT:** repository permission `Contents` (read) on the repositories to read.
  https://github.github.com/gh-aw/reference/github-tools/
- **GitHub App installation token** (`actions/create-github-app-token`):
  - `owner` and `repositories` scope the token. "If `owner` and `repositories` are empty, access
    will be scoped to only the current repository."
  - `permission-<name>` inputs narrow it, for example `permission-contents: read`. "By default,
    the token inherits all of the installation's permissions."
  - "An installation access token expires after 1 hour." It is revoked in the action's post step,
    "which means it cannot be passed to another job".
- **Inference for the sandbox:** if the synthetic standards and catalog repositories are public,
  the default token is enough, because the README requires a PAT only for a different repository
  "that is private".

### 2.3 In each runtime
- **Claude Code in GitHub Actions.**
  - The checkouts are ordinary workflow steps before the action. Files under the workspace are
    read with Claude Code's own file tools.
  - The action's own token does not help: "Claude's GitHub app token is sandboxed to the current
    repository only" (FAQ).
  - Directories outside the working directory need `--add-dir`.
    https://code.claude.com/docs/en/cli-reference
- **GitHub Agentic Workflows.**
  - The `checkout:` frontmatter lists several repositories, each with `repository`, `ref`,
    `path`, `sparse-checkout`, `submodules`, `fetch-depth`, and `github-token` or `github-app`.
  - "The generated checkout uses `persist-credentials: false`", and "the agent receives
    credential-free checkouts". In private repositories the agent cannot run `git fetch`, check
    out a branch that was not fetched, or deepen a shallow clone.
  - The docs recommend this route over API search: "To inspect code in another repository, prefer
    `checkout:` with `sparse-checkout` and then search locally with `grep` or `rg`."
    https://github.github.com/gh-aw/reference/github-tools/
  - A repository list resolved at run time (`multi: true`) needs `allowed-repos`, is capped at 10
    repositories by default (`max-repos`), and rejects submodules and LFS.
  - The reference lists no option for turning cone mode off (**unverified** whether non-cone
    patterns work).
  - Custom `steps:` can call `actions/checkout` directly for "full control over checkout timing
    and configuration" (cross-repository page).
- **Copilot CLI in GitHub Actions.**
  - Same as Claude Code: ordinary checkout steps, then local file tools.
  - `--add-dir=PATH` allows "file access to a directory" outside the working directory.
    https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference

### 2.4 Assessment
- **Spanning repositories:** one checkout entry per source repository, each at its own path.
- **Collection plus area:** not native. A repository is not a collection, and each collection is
  drawn from several repositories.
  - **Inference:** the grouping can be reproduced by checkout paths, for example
    `collections/standards-backend/<repository>/`, which puts the mapping from collection to
    repositories into each workflow.
  - **Inference:** an area can be selected by sparse checkout only where the source repositories
    keep each area in its own directory. Otherwise the area has to be resolved by an index file
    (section 3).
- **Kind and catalog entry:** by path. **Inference:** with cone mode, only whole directories can
  be selected, so a layout with one directory per kind lets the workflow give the Architecture
  stage a tree in which integration specifications are physically absent. Since the location of
  the integration specifications is unknown, this cannot be judged yet.
- **Limits:** none specific beyond the `multi` cap. Runner disk and clone time apply.
- **Freshness:**
  - Full and sparse checkout read the head of the default branch, or `ref`, at every run. A
    change reaches the agent at the next run. A branch, tag or SHA in `ref` pins it.
  - Submodules pin a commit. A change reaches the agent only when the pointer is moved in the
    workflow's repository. Dependabot supports the `gitsubmodule` ecosystem.
    https://docs.github.com/en/enterprise-cloud@latest/code-security/reference/supply-chain-security/supported-ecosystems-and-repositories
- **Cost:** Actions minutes for the clones. No AI credits beyond the tokens of the files the
  agent opens.
- **Maintained by hand:** the PAT or the App and its installation on the source repositories;
  the list of repositories and sparse patterns per workflow; for submodules, the pointer updates.
- **On its own it does not stop an agent from reading everything.** It puts files on disk. What
  the agent opens depends on what the prompt and an index tell it.

## 3. Index files with on-demand reads

This is a convention, not a product feature. The sources below describe the behaviour it relies
on.

- Anthropic describes the pattern as keeping "lightweight identifiers (file paths, stored
  queries, web links, etc.)" and loading data "into context at runtime using tools". It notes that
  Claude Code retrieves files "just-in-time" with glob and grep, "effectively bypassing the issues
  of stale indexing", and that "runtime exploration is slower than retrieving pre-computed data"
  (2025-09-29).
  https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- GitHub Agentic Workflows can inject a local file into the prompt at run time with
  `{{#runtime-import path}}`. "Runtime imports accept only local files under `.github` or
  explicit `.agents/` paths and never fetch from the network."
  https://github.github.com/gh-aw/reference/imports/

### Assessment
- **Claude Code in GitHub Actions:** works with the built-in file tools. One Read call "returns at
  most 25,000 tokens" and "refuses a whole file over 256 KB", so larger files are read in pages
  with `offset` and `limit`.
  https://code.claude.com/docs/en/tools-reference
- **GitHub Agentic Workflows and Copilot CLI:** works with the built-in file tools and with
  `grep` or `rg` when allowed (`tools: bash: ["grep", "rg"]`).
  https://github.github.com/gh-aw/reference/github-tools/
  No per-read size limit was found for Copilot CLI (**unverified**).
- **Spanning repositories:** the index file holds paths into checked-out repositories (section
  2) or `owner/repo/path` references read through the GitHub MCP server (section 5). It does not
  span repositories by itself.
- **Collection plus area:** reproduced exactly, and independently of how the source repositories
  are laid out. **Inference:** one index file per collection, grouped by area, each line giving a
  summary and a location. Because a collection is drawn from several repositories, the index file
  is the place where the collection is defined, and it has to live in one agreed repository.
- **Kind and catalog entry:** **inference:** one line per entry and kind. The Architecture stage
  is given the capabilities index only. The Code stage is given the entries named in the approved
  architecture decision and looks up their integration specifications, wherever those turn out to
  live.
- **Limits:** the index must stay small enough to be read whole. **Inference:** at one line per
  entry, a few hundred entries cost a few thousand to a few tens of thousands of tokens; beyond
  that the index needs a second level, for example one file per area.
- **Freshness:** the files are as fresh as the checkout or the API read. The index is as fresh as
  whoever, or whatever, regenerates it.
- **Cost:** none beyond the tokens of the index and of the files opened.
- **Maintained by hand:** the index, unless a script generates it from the source repositories
  and a check fails when it is stale. That script and check would have to be written.

## 4. Agent Skills with progressive disclosure

Primary sources:
- https://agentskills.io/specification
- https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- https://code.claude.com/docs/en/skills
- https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/customizations/agent-skills
- https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-cli/customize-copilot/add-skills
- https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
- https://github.github.com/gh-aw/reference/frontmatter/

### 4.1 How loading works
- Three levels (specification):
  - Metadata, about 100 tokens: "The `name` and `description` fields are loaded at startup for
    all skills."
  - Instructions, under 5,000 tokens recommended: "The full `SKILL.md` body is loaded when the
    skill is activated."
  - Resources: files in `scripts/`, `references/` or `assets/` "are loaded only when required".
- "Keep your main `SKILL.md` under 500 lines. Move detailed reference material to separate files"
  (specification).
- "A Skill can include dozens of reference files, but if your task only needs the sales schema,
  that's the one file Claude loads. The rest stay on the filesystem and cost zero tokens"
  (Anthropic overview).
- Copilot: "When Copilot chooses to use a skill, the `SKILL.md` file will be injected in the
  agent's context", and "Copilot automatically discovers all of the files in the skill's
  directory and makes them available alongside the skill's instructions" (CLI how-to).

### 4.2 Documented limits
- `name`: at most 64 characters, lowercase letters, numbers and hyphens. `description`: at most
  1,024 characters (specification; the Copilot CLI reference states the same two maxima).
- Claude Code lists every skill name and description in context. The listing's budget "scales at
  1% of the model's context window"; when it overflows, "Claude Code drops descriptions starting
  with the skills you invoke least". Each entry's description is cut at 1,536 characters.
- Claude Code keeps an invoked skill in context: "every line is a recurring token cost". After
  compaction it keeps "the first 5,000 tokens of each" within "a combined budget of 25,000
  tokens".
- No listing budget is documented for Copilot CLI (**unverified**).
- **Inference:** five skills, one per collection, are far inside these limits. One skill per
  microservice would add about 100 tokens per entry to every run and could overflow the Claude
  Code listing, which would drop the descriptions the agent needs to choose.

### 4.3 Where a skill can come from
- **Inside the working repository:** `.claude/skills/` is read by Claude Code and by Copilot CLI
  (earlier research).
- **From another checked-out repository.**
  - Claude Code: `--add-dir` loads "the skills in that directory's `.claude/skills/`". Skills in a
    `.claude/skills/` below the starting directory "load the first time Claude reads or edits a
    file in that subdirectory".
  - Copilot CLI: `--add-dir` loads `.github/skills/`, `.agents/skills/` and `.claude/skills/`
    under the added directory, and `COPILOT_SKILLS_DIRS` adds further directories.
- **Installed by the workflow.**
  - GitHub Agentic Workflows: the `skills:` frontmatter installs skills "in the activation job
    before the agent runs", from local paths or from `owner/repo@<ref>` or
    `owner/repo/skill/path@<ref>`, with a `github-token` or `github-app` per skill for private
    repositories.
  - "Non-SHA refs are rewritten to commit SHAs at compile time." An omitted ref "tracks the
    default branch on every run, so the compiler warns".
  - `gh skill` installs, pins and updates skills from GitHub repositories. It writes "the source
    repository, ref, and tree SHA" into the skill's frontmatter and takes `--agent claude-code`.
    It is in public preview and needs GitHub CLI 2.90.0 or later.
    https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills
  - `claude-code-action` installs Claude Code plugins, which can carry skills, through its
    `plugins` and `plugin_marketplaces` inputs. This path is Claude-only.
    https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md
- **Hosted by the organization (Copilot CLI):** "Skills hosted by your organization or
  enterprise, projected via the AHP relay. Content is fetched on demand when the skill is
  invoked." How such skills are published was not found (**unverified**).
- **Served by an MCP server (Claude Code only):** "a server can provide skills alongside its
  tools", in public beta, from Claude Code v2.1.331.
  https://code.claude.com/docs/en/mcp

### 4.4 Assessment
- **Claude Code in GitHub Actions:** yes.
- **GitHub Agentic Workflows and Copilot CLI:** yes. Skills are also listed for the cloud agent
  and Copilot code review.
- **Spanning repositories:** a skill is one directory in one repository. **Inference:** a
  collection drawn from several repositories fits a skill in two ways only: a build step that
  copies the files into the skill's `references/`, or a skill whose body is an index pointing at
  files checked out from the source repositories (sections 2 and 3).
- **Collection plus area:** reproduced. **Inference:** one skill per collection
  (`standards-backend` is a valid skill name), with the areas as reference files or as sections of
  the index in `SKILL.md`. The agent selects the collection by the skill's description, or the
  **Stage** prompt names the skill. The devkit collections also fit, since a skill can bundle
  scripts.
- **Kind and catalog entry:** **inference:** through reference files named by entry and kind, or
  through the index. The skill mechanism has no filter that hides one kind from one Stage; that
  would need two skills or two workflows that install different skills.
- **Freshness:**
  - A skill read from a checkout is as fresh as the checkout.
  - A skill installed through gh-aw `skills:` or `gh skill --pin` stays at its pinned commit
    until someone recompiles or updates.
- **Cost:** about 100 tokens per skill per run, plus the body when activated, plus the files
  opened.
- **Maintained by hand:** the `SKILL.md` descriptions and index; the build step, if content is
  copied in; the pins.
- **Portability caveats** (Claude Code skills page): the `paths` field, `` !`command` ``
  injection and `allowed-tools` semantics are Claude Code features. Only `name`, `description`
  and the body are safe in both runtimes (earlier research).

## 5. GitHub MCP server: search and file reads across repositories

Primary sources:
- https://github.com/github/github-mcp-server/blob/main/README.md
- https://github.com/github/github-mcp-server/blob/main/docs/github-app-auth.md
- https://github.github.com/gh-aw/reference/github-tools/
- https://github.github.com/gh-aw/reference/cross-repository/
- https://docs.github.com/en/enterprise-cloud@latest/rest/search/search
- https://docs.github.com/en/enterprise-cloud@latest/rest/repos/contents

### 5.1 The tools
- `get_file_contents`: "Get file or directory contents", with `owner`, `repo`, `path`, and `ref`
  or `sha`.
- `get_repository_tree`: with `path_filter`, `recursive` and `tree_sha`.
- `search_code`: GitHub code search over REST, with the qualifiers `repo:`, `org:`, `path:`,
  `filename:` and `extension:`. The query is at most 256 characters.
- `get_file_contents` and `search_code` are in the `repos` toolset, which is part of the default
  configuration. `get_repository_tree` is in the `git` toolset, which is not in the default and is
  not among the toolsets the gh-aw reference lists for `tools.github`.

### 5.2 Documented limits
- Code search: "Only the default branch is considered", "Only files smaller than 384 KB are
  searchable", and the endpoint "limits you to 10 requests per minute" (REST search).
- Code search is lexical. The REST reference offers `search_type: semantic` and `hybrid` only for
  issues: "Only applies to issue searches".
- Contents API: full support up to 1 MB per file, raw only from 1 to 100 MB, and "an upper limit
  of 1,000 files for a directory" (REST contents).
- Claude Code caps an MCP tool result at 25,000 tokens by default (`MAX_MCP_OUTPUT_TOKENS`) and
  saves text results longer than 50,000 characters to a file.
  https://code.claude.com/docs/en/mcp
- gh-aw can cap calls per tool with `max-calls` under `tools.github.allowed`.

### 5.3 In each runtime
- **Claude Code in GitHub Actions.**
  - "Claude Code Action automatically configures two MCP servers", one of them the GitHub MCP
    server, and its tools "still need to be explicitly allowed". The action's token is limited to
    the current repository and can read public repositories (FAQ).
  - For private repositories elsewhere, a second server is added with `--mcp-config`
    (`docs/configuration.md` in the action's repository).
  - The local server authenticates with a PAT or as a GitHub App installation: it "signs a
    short-lived JWT with the app's private key, exchanges it for an installation access token, and
    refreshes the token before it expires". "This authentication mode is not available for the
    `http` command."
- **GitHub Agentic Workflows.**
  - `tools.github` is built in and read-only. "By default, these tools can access the current
    repository and all public repositories."
  - "To read from other private repositories, you must configure additional authorization", a PAT
    or a GitHub App under `tools.github`, or the secret `GH_AW_GITHUB_MCP_SERVER_TOKEN`.
  - `tools.github.allowed-repos` restricts which repositories can be read, with patterns such as
    `owner/prefix*`.
  - The agent can read "files and searching code in external repositories dynamically, even if
    the repository is not checked out". The checkout page calls reading a branch this way
    reaching it "inefficiently, file by file".
- **Copilot CLI.**
  - "The CLI automatically configures `github-mcp-server` when authentication is available",
    described as "GitHub integration, including repository access and code search".
  - "If that policy disables MCP, the built-in GitHub MCP server does not start."
  - Which token the built-in server uses in a workflow, and how to widen it to other private
    repositories, was not found (**unverified**).
- **Policy.** "Enterprises and organizations can choose to enable or disable use of MCP for
  members of their organization or enterprise with the **MCP servers in Copilot** policy. The
  policy is disabled by default."
  https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/customizations/mcp

### 5.4 Assessment
- **Spanning repositories:** native, by `owner` and `repo` on every call, within what the token
  can read.
- **Collection plus area:** not reproduced. The selectors are owner, repository, path and ref.
  **Inference:** a collection has to be mapped to repositories and paths by an index file
  (section 3), or approximated by `search_code` with `repo:` and `path:` qualifiers when areas are
  directories.
- **Kind and catalog entry:** by path, through the same index.
- **Freshness:** immediate. Each call reads the default branch, or a `ref` or `sha`.
- **Cost:** no infrastructure. One tool call per file, and each result enters the context.
- **Maintained by hand:** the PAT or App; the allowed tools and repositories; the index file.

## 6. A documentation MCP server with search

### 6.1 What exists
- **Self-hosted, example:** `arabold/docs-mcp-server` (MIT).
  https://github.com/arabold/docs-mcp-server
  - It "fetches documentation from websites, GitHub repositories, npm, PyPI and local folders".
  - It "combines full-text search with optional vector search" through a configured embedding
    provider, and "keeps its index in a local SQLite database".
  - It "works with any MCP client, over stdio or Streamable HTTP", and has a CLI that "indexes and
    searches without a running server".
  - Tools include `search_docs` (`library`, `query`, `version`, `limit`), `read_page`,
    `list_pages` (with a `contains` filter) and `refresh_version`.
    https://github.com/arabold/docs-mcp-server/blob/main/docs/guides/mcp-clients.md
  - "Usage telemetry is on by default."
- **Third-party hosted, example:** Context7. Its repository holds the MCP server only; "the API
  backend, parsing engine, and crawling engine are private". Whether it can serve private
  repositories was not checked (**unverified**).
  https://github.com/upstash/context7

### 6.2 In each runtime
- **Claude Code in GitHub Actions:** added with `--mcp-config`, either as a stdio process in the
  job or as an HTTP endpoint.
  https://github.com/anthropics/claude-code-action/blob/main/docs/configuration.md
- **GitHub Agentic Workflows:** declared under `mcp-servers:` as `command`, `container` or `url`.
  - "Custom MCP servers should be **read-only**."
  - HTTP servers can authenticate with static headers or with `auth.type: github-oidc`, where the
    gateway "acquires a short-lived JWT from the GitHub Actions OIDC endpoint".
  - Outbound access follows the `network:` allowlist, which by default allows "basic
    infrastructure only".
  - https://github.github.com/gh-aw/guides/mcps/
  - https://github.github.com/gh-aw/reference/network/
- **Copilot CLI:** repository `.mcp.json` or `--additional-mcp-config`, subject to the MCP policy
  and the enterprise allowlist (earlier research, section 2.6).

### 6.3 Assessment
- **Spanning repositories:** done by the indexer, which has to be given every source repository
  and a token for it.
- **Collection plus area:** depends on the server. For `docs-mcp-server` the selectors are
  `library` and `version`. **Inference:** a collection maps to a library; an area maps to a
  separate library per collection and area, or to a path filter. Whether one library can be
  indexed from several repositories was not checked (**unverified**).
- **Kind and catalog entry:** by query, which is probabilistic, or by the same naming convention.
  **Inference:** a search result cannot guarantee that the Architecture stage never receives an
  integration specification, unless the kinds are indexed as separate libraries.
- **Limits:** set by the server. `docs-mcp-server` returns 5 results by default and reads pages
  in parts of 30,000 characters.
- **Freshness:** only after a re-index. **Inference:** a job has to run `refresh` when a source
  repository changes, or the index has to be rebuilt inside each run from a checkout.
- **Cost:** hosting, or build time per run; an embedding provider if vector search is wanted; a
  third party's terms and price if hosted elsewhere.
- **Maintained by hand:** the service, its index jobs, its credentials and, in the corporate
  environment, its approval under the MCP policy.
- **Inference:** a third-party hosted index would receive Northwind Lending's standards and queries. That
  is a data-handling decision outside this research.

## 7. Copilot-native siblings of Spaces

### 7.1 Knowledge bases
- Retired on 2025-11-01 in favour of Spaces (section 1.1). Not an option.

### 7.2 Repository indexing (semantic code search)
https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/prompting-and-context/repository-indexing
- "Copilot cloud agent uses semantic code search to find relevant code based on meaning."
- Once created, an index "can be used by: Copilot Chat in GitHub and Visual Studio Code" and
  "Copilot cloud agent". Copilot CLI and GitHub Agentic Workflows are not listed.
- "There is no limit to how many repositories you can index."
- The index is "automatically updated to include the latest changes within seconds of you
  starting a new conversation".
- **Assessment:** not available in Claude Code. Not documented for the expected corporate
  runtime. An index belongs to one repository, so it reproduces neither collection nor area.

### 7.3 Custom instructions scoped by path
- https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/custom-instructions-support
- https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions
- https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
- https://code.claude.com/docs/en/memory
- Copilot: `.github/instructions/**/*.instructions.md` with an `applyTo` glob. Supported by the
  cloud agent, Copilot code review and Copilot CLI.
- Copilot CLI also "reads Claude Code rule files from `.claude/rules/**/*.md`", scoped "with a
  `paths` (or `applyTo`) frontmatter key", and takes more directories through
  `COPILOT_CUSTOM_INSTRUCTIONS_DIRS`.
- Claude Code: `.claude/rules/*.md` with `paths` "only load into context when Claude works with
  matching files". Rules with a `paths` field in a directory added with `--add-dir` are not
  loaded.
- **Organization custom instructions** "are currently supported for sessions running on the
  GitHub website (in cloud sandboxes or on GitHub Actions) and for Copilot code review. They are
  not supported in local client sessions."
  https://docs.github.com/en/enterprise-cloud@latest/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-organization-instructions
- **Assessment:**
  - `.claude/rules/*.md` with `paths` is the one path-scoped format both runtimes read.
  - The files must be in the working repository. **Inference:** standards kept in other
    repositories would have to be copied in by a workflow step.
  - The selector is the path of the file the agent is working on, not a collection, an area or a
    Stage. It forces a different grouping: a coding standard can follow `**/*.java`, but an
    architecture standard or a catalog entry has no file glob to follow.
  - **Inference:** it suits the part of `standards-backend` and `standards-frontend` that applies
    to the code being written in the Code stage, and nothing else.

### 7.4 Copilot Memory
https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/prompting-and-context/copilot-memory
- Memories are facts Copilot stores by itself. They expire after 90 days by default, and
  "repository facts are not pooled across an organization's repositories".
- **Assessment:** not a carrier for curated standards.

## 8. Other native mechanisms

- **Compile-time imports in GitHub Agentic Workflows.** Paths of the form `owner/repo/path@ref`
  "are fetched from GitHub at compile time" and "cached by commit SHA in `.github/aw/imports/`".
  They import workflow components and agent files, not reference material chosen at run time.
  https://github.github.com/gh-aw/reference/imports/
- **APM packages in GitHub Agentic Workflows.** APM "manages AI agent primitives such as skills,
  prompts, instructions, agents, hooks, and plugins" and installs them in a dedicated job before
  the agent runs. It is a packaging route for section 4, from Microsoft, not a selector.
  https://github.github.com/gh-aw/reference/dependencies/
- **`@path` imports in instruction files.** Claude Code and Copilot CLI both resolve them, but
  "imported files load together with the CLAUDE.md that imports them", so they do not reduce
  context.
  https://code.claude.com/docs/en/memory
- **Subagents for exploration.** Copilot CLI has a built-in `explore` agent that "returns focused
  answers under 300 words". Claude Code has subagents with their own context. **Inference:** a
  subagent can read a collection and return a digest, at the price of a second model's judgement
  between the standard and the agent that applies it.
  https://docs.github.com/en/enterprise-cloud@latest/copilot/reference/copilot-cli-reference/cli-command-reference
- **MCP resources.** Claude Code can read resources a server exposes. Copilot's cloud agent
  supports MCP tools only (earlier research), so resources are not a portable carrier.
  https://code.claude.com/docs/en/mcp

## 9. Comparison

| Mechanism | Claude Code in Actions | gh-aw and Copilot CLI | Spans repositories | Collection plus area | Kind and entry | Documented limits | Freshness | Cost | Maintained by hand |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Copilot Spaces over MCP | Remote MCP with a PAT (**unverified**) | Custom `mcp-servers:` entry (inference); CLI toolset (auth **unverified**) | Native | Collection native (one space); no area selector | None; whole space | A size limit exists, no figure; repository and upload sources absent over MCP | Automatic, from `main`; no pinning | Copilot licenses, PAT | Source lists (scriptable by REST) |
| Full or sparse checkout | Yes | Yes (`checkout:`; credential-free for the agent) | One entry per repository | By checkout path; area only if it is a directory | By path; cone mode selects directories | `multi` capped at 10 repositories | Next run; pin with `ref` | Actions minutes | PAT or App, repository list, sparse patterns |
| Submodules | Yes | Yes (static checkouts only) | One submodule per repository | As above | As above | None found | Only when the pointer moves | Actions minutes | Pointer updates, token |
| Index files, on-demand reads | Yes | Yes | Through checkout or MCP reads | Exact, by convention | Exact, by convention | Read: 25,000 tokens per call in Claude Code; CLI **unverified** | As fresh as the index | Tokens of the index | The index, or its generator |
| Agent Skills | Yes | Yes | One directory; needs a copy step or pointers | One skill per collection; areas as reference files | By reference file or index; no per-Stage filter | Name 64, description 1,024; Claude Code listing 1% of context | Checkout: next run; gh-aw `skills:`: pinned at compile | About 100 tokens per skill per run | Descriptions, index, pins |
| GitHub MCP server | Yes (extra server and token for private repositories) | Yes (`tools.github` with PAT or App; CLI token **unverified**) | Native, per call | No; owner, repository, path | By path | Code search 10 per minute, lexical, default branch, under 384 KB; 1 MB per file | Immediate | One call per file | Token, allowlists, index |
| Documentation MCP server | Yes | Yes (`mcp-servers:`, network allowlist, MCP policy) | By the indexer | Library and version; area by convention | By query or by convention | Server-specific | After re-index | Hosting or build time, embeddings | Service, index jobs, credentials |
| Repository indexing | No | Not documented (cloud agent and Chat only) | No, per repository | No | No | No repository limit | Seconds | None | Nothing |
| Path-scoped instructions | Yes (`.claude/rules`) | Yes (`.claude/rules`, `.github/instructions`) | No; files must be local | No; selector is a file glob | No | None found | Next run | Tokens when matched | Copies of the standards |

## 10. Shortlist

Three options look most promising. They are layers of one approach more than rivals, and the
decision ticket may well combine them.

1. **Sparse checkout of the source repositories, with index files read on demand** (sections 2
   and 3).
   - It behaves the same in Claude Code, GitHub Agentic Workflows and Copilot CLI, using only file
     tools. It does not depend on the MCP policy.
   - It is the route the gh-aw docs recommend over API search.
   - It reproduces collection plus area exactly, whatever the layout of the source repositories,
     and takes the integration specifications from wherever they turn out to live.
   - The workflow, not the agent, decides what is on disk, and every run can record the commit of
     each source it read.
   - Its price is a token or App with `Contents: read` on every source repository, and an index
     that someone or something must keep true.
2. **Agent Skills as the carrier, one skill per collection** (section 4).
   - `SKILL.md` is the one agent file both runtimes load unchanged, and progressive disclosure is
     the documented purpose of the format.
   - Five collections map onto five skills, with areas as reference files or as an index in the
     body. **Inference:** at about 100 tokens each, five descriptions cost about 500 tokens per
     run.
   - gh-aw can install skills from other repositories with their own credentials, and `gh skill`
     does the same for Claude Code.
   - Its price is that a skill is a single directory: content from several repositories has to be
     copied in by a build step, or the skill only points at checked-out files, which makes it
     option 1 with a better entry point. Pinned skills also add a recompile to every change.
3. **GitHub MCP server file reads, driven by the same index files** (sections 3 and 5).
   - No clone is needed, reads are always current, and `allowed-repos` and tool allowlists bound
     what an agent can reach.
   - It is built into GitHub Agentic Workflows and Copilot CLI, and configurable in
     `claude-code-action`.
   - Its price is one tool call per file, the MCP policy being off by default, a separate token
     for private repositories, and a search tool too rate-limited and too literal to stand in for
     the index.

Not shortlisted, and why:
- **Copilot Spaces:** it matches the five collections better than anything else, but over MCP it
  loses repository sources, has no selector below the space, has an undocumented size limit, and
  is not documented for either runtime's headless use.
- **A documentation MCP server:** the only option with real search, but it adds a service to run
  and an index to refresh, and search is not needed while the selectors are known names. It is the
  option to revisit if a collection outgrows what an index file can list.
- **Repository indexing, path-scoped instructions, Copilot Memory:** each fails on runtime
  coverage or on the grouping (section 7).

## Unverified

- What `get_copilot_space` returns. The only description found is in a community skill, not in
  official documentation.
- The numeric size limit of a space, and any limit on the number of sources or spaces.
- Whether a space's search of an attached repository uses the semantic code search index.
- Whether a space can follow a branch other than `main`, or a repository whose default branch has
  another name.
- Whether GitHub App installation tokens can read spaces, through MCP or REST.
- Whether an MCP read of a space consumes AI credits.
- Whether the Spaces toolset works from Claude Code in GitHub Actions with a PAT, from a gh-aw
  `mcp-servers:` entry, or from Copilot CLI authenticated with `GITHUB_TOKEN`. None was run.
- Whether the remote GitHub MCP server accepts GitHub App installation tokens, and whether it
  needs a Copilot license for the non-Copilot toolsets.
- Which token Copilot CLI's built-in GitHub MCP server uses in a workflow, and how to give it
  read access to other private repositories.
- Whether gh-aw `checkout.sparse-checkout` supports non-cone patterns, and whether it accepts
  expressions computed by an earlier job.
- Whether sparse checkout applies inside submodules.
- Any per-read size limit in Copilot CLI, and any budget for its skill listing.
- How organization- or enterprise-hosted skills are published for Copilot CLI.
- Whether `docs-mcp-server` can build one library from several repositories, and whether Context7
  can serve private repositories.
- Whether Copilot CLI or GitHub Agentic Workflows can use the semantic code search index. The
  docs list only Copilot Chat and the cloud agent.
- Whether organization custom instructions reach Copilot CLI when it runs inside GitHub Actions.
  The docs say they are not supported in "local client sessions" and do not classify that case.
- Where the integration specifications of the microservices live, and how the source
  repositories lay out areas. Both are Northwind Lending facts this research could not obtain; several
  assessments above depend on them.
