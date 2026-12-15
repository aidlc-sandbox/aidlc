# What GitHub's MCP server and Copilot Spaces allow

Researched on 2026-12-15 for the Company inputs map (the decision "How an Agent gets the Reference
material"). Question: what can a workflow, and what can an Agent, read of a Copilot Space and of the
private repositories behind it, with which credential, and how exactly?

It builds on, and does not repeat, the research of 2026-11-29 on the branch
`research/exposing-standards-and-the-catalog-to-agents` (section 1 on Spaces, section 5 on the file
tools). Where this file confirms or corrects a line of that one, it says so.

## Summary

What decides the waiting decision:

1. **The Space is a list of references plus instructions, not a store of content, and not a grant of
   access.** The REST API returns, for a Space, its name, `general_instructions` (at most 4000
   characters) and `resources_attributes`: for a file, a repository id, a path and (in the documented
   examples) a `sha`; no file content (S3, S5). Whoever reads the Space needs, by their own credential,
   access to every repository it references, or the Space is omitted (list) or "treated as not found"
   (MCP) (S3, S9). A Space therefore gathers; the repositories keep deciding who may read.
2. **A script without a model can read a Space's list of sources and instructions, but only through
   the REST API, and only with a credential that is a user's** (classic token or OAuth with
   `read:org`; fine-grained token with the organization permission "Copilot Spaces" read, installed on
   the owning organization and on every referenced repository; a GitHub App user access token). A
   GitHub App installation token is listed by GitHub's permission data (S6, S7) but the REST page and
   the endpoint descriptions name only user tokens and say "the authenticated user must have read
   access"; whether an installation token or a workflow's `GITHUB_TOKEN` can read a Space is not
   documented (open point 1). `GITHUB_TOKEN` cannot be given an organization permission: its keys are
   a fixed list without one (S17).
3. **Over MCP, a Space is reachable only on the remote server** (`api.githubcopilot.com`, toolset
   `copilot_spaces`, off by default). The local server does not have the toolset, and the tools'
   source is not in the open repository (S1, S2). The docs say repository-type sources and uploaded
   files are not served over MCP; whether `get_copilot_space` returns file contents is not documented,
   and two reports disagree (3.4).
4. **The Spaces fix nothing but `main`.** The create page says a Space "will always refer to the latest
   version of the code on the `main` branch" (S11); the REST API has a `sha` in its `github_file`
   examples whose effect is not documented. The file tool of the MCP server, in contrast, reads any
   branch, tag, `refs/pull/N/head` or commit SHA (S1, S12). A pinned read must go through the file
   tool, not through a Space.
5. **The cheapest independent proof is available in the sandbox only partly.** An organization on GitHub
   Free answers `GET /orgs/{org}/copilot-spaces` with 200 (verified live, 9.1); whether a Space can be
   created in it, and by whom, is not documented and needs one write that this research did not make.
6. **What the Space adds over reading the files directly is the list and the instructions in one place.**
   Everything it points to can be read with `get_file_contents` at a chosen ref, by a script, with
   the same credential that the Space needs for the repositories behind it.

Confidence: high for 1, 3 (tool names, toolset, remote-only), 4 (file tool refs) and the credential
lists as quoted; medium for 2 (App tokens) and 3.4 (what get returns); low-to-none for plans on a
free organization, data residency, EMU and the audit log of Spaces reads (all "not documented").

## How to read this file

- "S" numbers are in the Sources list at the end. For source code and data files the path and the
  commit are given there.
- "Not documented" means the page, description or source named was opened and says nothing on the
  point. "Needs a call" names the single call that would settle it, and whether it is a read.
- The page texts of docs.github.com were read on 2026-12-15 through their source Markdown in
  `github/docs` at the commit in S10 (for exact wording) and through the rendered pages (for the
  current state). The MCP server was read at its `main` commit in S1 (the latest release tag is
  v2.3.0, published 2026-11-24).
- No call that writes was made. Live reads are listed in 9.1.

## 1. A Space

### 1.1 What it can hold

- "Spaces can include repositories, code, pull requests, issues, free-text content like transcripts
  or notes, images, and file uploads" (S10, `spaces.md`).
- Sources are added as files, folders or entire repositories; as pasted links to files, pull
  requests and issues; as uploads (images, text files, rich documents, spreadsheets); or as pasted
  text (S10, `create-copilot-spaces.md`).
- The two attachment kinds behave differently (same page): "When you attach a repository, Copilot
  doesn't load the entire project into memory. Instead, it searches the repository and retrieves only
  the most relevant content"; "When you attach a file, its full contents are loaded into Copilot's
  context window and considered for every query in that space."
- The REST API names the resource types: `repository`, `github_file`, `free_text`, `github_issue`,
  `github_pull_request`, `media_content`, `uploaded_text_file`. The create endpoint accepts the first
  five; the last two "are not supported via this endpoint" (S3, S5). There is no resource type named
  "folder": whether a folder is a `github_file` whose path is a directory, or a `repository` with a
  path, is **not documented** (needs a read: `GET /orgs/{org}/copilot-spaces/{n}/resources` on a Space
  that has a folder).
- Resource metadata keys in the description: `repository_id`, `file_path`, `text`, `name`, `number`;
  responses add `copilot_chat_attachment_id`, `media_type`, `url`, `height`, `width` (S5). A `ref` or
  `branch` key is not in the schema; `metadata` allows additional properties.

### 1.2 Its instructions

- "Instructions: Free text that describes what Copilot should focus on within this space" (S10). The
  Space also has a separate description that "does not affect Copilot's responses".
- In the API the instructions are `general_instructions`, a string with `maxLength: 4000` (S5, the
  schema `copilot-space`). So the instructions of a Space are **at most 4000 characters** (this figure
  is in the REST description only; the Spaces pages give no figure).
- Over MCP the docs list "instructions from the space" among what is available (S10,
  `use-copilot-spaces.md`); whether they are returned whole is not documented (see 3.4).

### 1.3 Who owns and who may read

- "Spaces can belong to a personal account or to an organization" (S10).
- Organization-owned: "can be shared with other organization members" at admin, editor or viewer, or
  "No access" to keep it hidden. Viewers "can use the space to ask questions and view the included
  attachments and instructions"; editors change attachments, description, name and instructions;
  admins change sharing and delete (S10, `collaborate-with-others.md`).
- In the API, `base_role` is `no_access` (default), `reader`, `writer` or `admin` for an organization
  Space (user Spaces: `reader` or `no_access`). Collaborators are `User` or `Team`; a collaborator
  must already be a member of the organization (S3, S5). **An App or a bot is not an `actor_type`.**
- The organization list "includes public Spaces and internal Spaces if the user is a member of the
  organization" (S5): the words "public" and "internal" for an organization Space are used there and
  nowhere on the Spaces pages (**not documented** what makes an organization Space public).
- Individual-owned: public, shared with named users, or private (S10). Public ones are view-only and
  "viewers can only see sources that they have access to".
- **The reader's own access governs the sources.** "Viewers can only see sources that they have
  access to" (S10); the REST endpoints require the token to have access "to every repository
  referenced by resources in the space; spaces with inaccessible resources are omitted from the
  response" (S5); the MCP README says the same for the tools (S1).
- Mixed ownership: "If your Spaces includes data from multiple organizations or mixes private and
  organization data, it may not work correctly in Copilot in the cloud" and to restore chat use
  "include only public repositories and private repositories owned by the space owner" (S10). This
  is about chat in the cloud; the pages say nothing on MCP.

### 1.4 What it shows of a repository: which ref

- "Spaces will always refer to the latest version of the code on the `main` branch of the repository"
  (S10, create page). "GitHub files and other GitHub-based sources added to a space are
  automatically updated as they change" (S10, `spaces.md`).
- No way to choose another branch, a tag or a commit is documented in the UI pages. The API examples
  put a `sha` in a `github_file` resource, and say that "if a resource with the same repository, file
  path, and SHA already exists, the existing resource is returned with a 200" (S3, S5). Whether that
  `sha` pins the content that is served is **not documented** (needs a read after a write, so it is
  a call for the developer: create a throwaway `github_file` with an old blob SHA in a sandbox Space
  and read it back through the MCP tool).
- A default branch named other than `main` is not addressed by the pages.

### 1.5 Limits of size

- "Spaces have defined size limits, and GitHub Copilot Chat only processes a portion of the content
  you include" (responsible-use page, quoted by the earlier research; the figure is absent there too).
- Known figures: the instructions at most 4000 characters (1.2). For the number of sources, the
  size of a file, the size of a Space and the number of Spaces: **not documented** on the Spaces
  pages, in the REST description or in the MCP README. Nothing in the MCP source can be read for the
  response cap, because the tool is not in it (3.1).

## 2. Plans

### 2.1 Which Copilot plans include Spaces

- "Anyone with a Copilot license, including Copilot Free, can create and use Spaces" (S10).
- "Eligibility to create or use Spaces is user-based and depends on the organization that grants the
  user a Copilot seat. Currently, the system does not block the creation of a space under an
  organization that has not configured Spaces, or has Spaces disabled. This means users can create
  spaces in such organizations if their Copilot seat comes from another organization where Spaces
  are enabled" (S10, `spaces.md`).
- The plans comparison page (S13) was read in full and has no row for Spaces. It has a row
  "Model Context Protocol (MCP)", included for every plan.
- Cost of use: "Questions you submit in a space count as Copilot Chat requests and consume AI credits";
  Copilot Free users count it against their monthly chat limit; Business and Enterprise draw from the
  enterprise's shared AI credits pool (S10). Whether a read through the MCP tools, or through the REST
  API, consumes credits or chat requests is **not documented**.

### 2.2 An organization on GitHub Free with Copilot Free

- Copilot Free is for individuals: "Copilot Free plans are only available to individual developers"
  who have no Copilot access through an organization or enterprise (S14). So an organization does not
  hold a Copilot Free plan; a person with Copilot Free is the one who is licensed.
- The create page says the owner is chosen as "you or an organization you belong to" (S10), with no
  condition on the organization's plan. The sentence quoted in 2.1 says the system does not block it.
- **Whether a person on Copilot Free can create, and later read through the API or MCP, a Space owned
  by an organization on GitHub Free is not documented.** The single call that settles it is a write
  (`POST /orgs/{org}/copilot-spaces`, with `name` only) by the developer in the sandbox organization,
  then the three reads: the REST `GET`, `list_copilot_spaces` and `get_copilot_space` on the remote
  server. This research made no write.
- What was verified live: `GET /orgs/aidlc-sandbox/copilot-spaces` answers 200 with `{"spaces":[]}`
  for the owner's OAuth token (9.1), so the endpoint exists for a GitHub Free organization and the
  token scopes `admin:org` suffice to call it.
- Fine-grained token and App data list the permission "Copilot Spaces" among organization permissions
  (S6, S7); nothing ties it to a paid plan.

### 2.3 GitHub Enterprise Cloud, Enterprise Managed Users, data residency

- **Policy.** Copilot's policy page (S15) and the default-availability page (S16) do not mention
  Spaces: **no enterprise or organization policy that forbids Spaces is documented.** What is
  documented is the policy "MCP servers in Copilot": "The policy is disabled by default" and "only
  applies to users who have a Copilot Business or Copilot Enterprise subscription"; Free, Pro, Pro+ and
  Max users are not governed by it (S18, confirmed on 2026-12-15; the earlier research said the same).
  The MCP governance document says the policy, when disabled, "completely blocks all GitHub MCP Server
  access (both remote and local) for affected Copilot editors", for VS Code and the Copilot coding
  agent, and does not affect third-party hosts such as Claude (S2, `policies-and-governance.md`, which
  states it reflects July 2025).
- **Controls that do apply to a script.** Personal access token policies (organization may block
  classic tokens, require approval of fine-grained ones), OAuth app access policies, GitHub App
  installation and permissions, and SSO enforcement, which "does NOT apply to GitHub App installation
  tokens" (S2).
- **Enterprise Managed Users.** The EMU page lists: managed accounts "cannot sign up for GitHub Copilot
  Pro or GitHub Copilot Free", cannot create gists, can own only private repositories, and "cannot be
  invited to organizations or repositories outside of the enterprise" (S19). It does not mention
  Spaces. So a managed user can hold Spaces only through a Business or Enterprise seat; whether a
  managed user may create a personal or a public Space is **not documented**.
- **Data residency (GHE.com).** The MCP docs say "GitHub Enterprise Cloud with data residency can use
  the remote MCP server", at `https://copilot-api.SUBDOMAIN.ghe.com/mcp`, with a PAT in an
  `Authorization: Bearer` header or OAuth; "GitHub Enterprise Server does not support remote MCP server
  hosting" (S20, S2 README section "GitHub Enterprise"). Whether the `copilot_spaces` toolset exists on
  that host, and whether the Spaces REST endpoints exist on a `ghe.com` API, are **not documented**
  (the GHE.com feature overview page did not mention Copilot or Spaces; S21). The call that settles it
  is a read: `tools/list` on the `ghe.com` MCP host, or `GET /orgs/{org}/copilot-spaces` on the
  tenant's API, with a tenant token.
- Because the Spaces tools are remote-only (3.1), a GitHub Enterprise Server installation cannot use
  them at all through MCP.

## 3. An API outside MCP

### 3.1 REST: what a script can read

GitHub's REST reference has a "Copilot Spaces" category, generally available (S3, S5; the earlier
research dated the GA announcement 2026-05-18). In the description for version `2026-03-10` (S4):

| Operation | Path | Returns |
| --- | --- | --- |
| list | `GET /orgs/{org}/copilot-spaces` | Spaces the caller can read; Spaces with a resource the token cannot reach are omitted |
| get | `GET /orgs/{org}/copilot-spaces/{space_number}` | `id`, `number`, `name`, `description`, `general_instructions`, `base_role`, `owner`, `creator`, dates, `html_url`, `api_url`, `resources_attributes` |
| resources | `GET /orgs/{org}/copilot-spaces/{space_number}/resources` (and `/{id}`) | each resource: `id`, `resource_type`, `copilot_chat_attachment_id`, `metadata`, dates |
| collaborators | `GET .../collaborators` | users and teams with roles |
| user variants | the same under `/users/{username}/copilot-spaces` | personal Spaces |

- **The instructions are returned whole** (`general_instructions`, up to 4000 characters), and so is
  the list of sources, as references. **No file contents are returned** by any of these: the example
  in the description lists `{"resource_type":"repository","metadata":{"repository_id":42}}` and
  `{"resource_type":"github_file","metadata":{"repository_id":42,"file_path":"README.md","sha":"abc123"}}`
  (S4). A script that wants a file's content reads it from the repository with the contents API, so
  it has to resolve `repository_id` to `owner/name` (`GET /repositories/{id}`).
- The write operations (create, set, delete, add resources, collaborators) exist (S3, S5); nothing in
  this research called them.
- The page says this REST API is the way to build a Space from a script (a `github_file` resource is
  created from `repository_id`, `file_path` and, in the examples, `sha`).
- The `PUT` on a Space sets `resources_attributes` with `id` and `_destroy` to remove a resource
  (S3 example).

### 3.2 GraphQL

No Copilot Spaces type, query or mutation was looked for in the GraphQL schema in this research (the
REST description is the documented surface). **Not checked.** The call that settles it is a read:
introspection of `api.github.com/graphql` for a type whose name contains `CopilotSpace`.

### 3.3 Credentials for the REST reads: see section 5.

### 3.4 Plan limits on the API

The REST endpoints carry no plan statement in their descriptions (S3, S4, S5). The live read of 2.2 is
the only evidence.

## 4. The Spaces' MCP tools

### 4.1 Names, inputs, toolset, where served

- Two tools, in the toolset `copilot_spaces` ("Copilot Spaces related tools"), listed under
  "Additional Toolsets in Remote GitHub MCP Server" (S1, README at the commit of S1):
  - `list_copilot_spaces`: no parameters.
  - `get_copilot_space`: `owner` (string, required, "the owner of the space") and `name` (string,
    required, "the name of the space"). The input is the Space's **name**, not its number. The
    case-sensitivity of the name is stated by a community skill, not by GitHub's docs (S22, below).
- **Remote only.** "These toolsets are only available in the remote GitHub MCP Server and are not
  included in the local MCP server" (S1, `docs/remote-server.md`, section "Remote MCP Toolsets"). The
  file listing of the repository at that commit has no source file for the two tools (a search of the
  tree for `space` finds none); only their README entry exists. Their implementation, and therefore
  their output schema, is **not public**: there is no `__toolsnaps__/get_copilot_space.snap` (S1).
- Enabled by header `X-MCP-Toolsets: default,copilot_spaces`, or by URL
  `https://api.githubcopilot.com/mcp/x/copilot_spaces`, which "provides only Spaces tools" (S10,
  `use-copilot-spaces.md`). Its read-only URL is `.../x/copilot_spaces/readonly` (S1,
  `remote-server.md`). Both tools are reads, so read-only mode keeps them.
- The docs say it "can only be used in agent mode in your IDE, since spaces are accessed via the
  GitHub MCP server" (S10): this is about the IDE, not a limit of the server.

### 4.2 What "get" returns

- **Documented.** "When using Spaces in your IDE, repository context and uploaded files are not
  supported. You will have access to all other sources, including text content added via 'Add text
  content', GitHub files, issues, pull requests, and instructions from the space" (S10). So a Space
  whose sources are whole repositories gives, over MCP, nothing of those repositories; sources that are
  single files are said to be available.
- **Not documented:** the output format; whether the files' contents or only references come back;
  whether folders (1.1) come back; whether the instructions come whole; any size cap on the response.
- **Reports** (not documentation; the authors have no association with GitHub, `author_association:
  NONE`, S23):
  - February 2026, issue 2108 (open): `get_copilot_space` returned "only 3 resources: name,
    description, general_instructions"; the attached files were absent.
  - June 2026, issue 2799 (open): the same tool through the Copilot CLI returned "success, ~17
    documents" for an organization Space, while the Copilot app and VS Code's built-in session got
    "not found" for it because the token lacked `read:org` / `organization_copilot_spaces: read`.
  So the behaviour changed after February or differs by client; the content, when returned, comes as
  documents. **Needs a call** (a read, on a Space that has one attached file): `tools/call
  get_copilot_space` and look at the result. It needs a token of section 5.
- A community skill hosted in `github/awesome-copilot` (S22) says `get_copilot_space` "returns the
  space's full content" and `list_copilot_spaces` returns, for each Space, a `name` and an
  `owner_login`. Hosted by GitHub's organization, but a skill, not documentation.
- **Failure mode.** A Space the token cannot read is "treated as not found" (S1), not an authorization
  error; a user reports the list is simply shorter (S23, issue 2799). A script has to treat "not found" and
  an empty list as "no access" as well as "no such Space".

## 5. Credentials

Source of truth for the tools: the README note under "Copilot Spaces" (S1). For the REST endpoints:
their descriptions (S4) and GitHub's two permission data files (S6, S7).

| Credential | Spaces REST (organization Space) | Spaces MCP tools (remote) | `get_file_contents` |
| --- | --- | --- | --- |
| OAuth token (user) | "OAuth app tokens ... need the `read:org` scope" | OAuth with scope challenge; reports show `read:org` is not requested by some clients (S23, issue 2799) | scope `repo` (challenge scope) for private repositories |
| Classic token | `read:org` (the live `GET` answers `X-Accepted-OAuth-Scopes: admin:org, read:org, write:org`) | not stated by the README; community report that a classic token with `read:org` made the organization Space readable (S23, issue 2799) | `repo` for private repositories; the tool is visible even without it |
| Fine-grained token | access to the organization and to every referenced repository; permission "Copilot Spaces" (organization, `read`) | "must be installed on the owning organization and include `organization_copilot_spaces: read`" plus access to every referenced repository (S1) | repository permission "Contents" read (not re-verified here; S6 file) |
| GitHub App user access token | named by the REST descriptions with the same condition as fine-grained tokens | not stated | not stated |
| GitHub App installation token | **named in GitHub's permission data** (S7: App permission "Copilot Spaces", read/write, for the same paths); **not named** in the REST page prose, which names only "GitHub App user access tokens"; the description starts "The authenticated user must have read access" | the MCP governance doc lists remote authentication by installation token "to operate as the application itself" (S2) but does not say the Spaces tools work with it; the remote server and Spaces are tied to a Copilot seat by the docs (2.1) | yes in principle: the documented App flow reads repository contents with the "Contents" permission |
| `GITHUB_TOKEN` of a workflow | cannot hold the organization permission: the workflow `permissions:` keys are a fixed list (`actions`, `attestations`, `checks`, `contents`, `copilot-requests`, `deployments`, `discussions`, `id-token`, `issues`, `packages`, `pages`, `pull-requests`, `security-events`, `statuses`, and a few others; S17); no organization permission among them | not documented; the key `copilot-requests: write` exists "to make Copilot requests", with a billing condition, and the docs do not tie it to MCP or Spaces | only its own repository (and public ones); a private repository elsewhere is out of reach (S17, plus the earlier research, 5.3) |

Further points:

- **A credential that belongs to no person.** Documented: an App installation token carries the
  App permission and is not user-bound; SSO enforcement does not apply to it (S2). Not documented:
  that a Space may be read by it, since the Space's readers are users, collaborators are "User or
  Team", and the descriptions require "the authenticated user". The 404/empty-list behaviour of 4.2
  makes a failed attempt look like a missing Space. **Needs a call (a read):** `GET
  /orgs/{org}/copilot-spaces` with an installation token that holds the organization permission
  "Copilot Spaces" read and the repositories of the Space; 200 with the Space listed settles it, an
  empty list or 404 does not prove the opposite until `base_role` is `reader` (a Space with
  `no_access` base role is hidden from members who are not collaborators, and an App is not a member).
- **A Space to be read by a token must be readable by the token's user** and, for repositories, the
  token must reach each of them. For a fine-grained token this means an installation on the owning
  organization (and approval, when the organization requires it for fine-grained tokens, S2).
- **The remote server accepts any valid token** in `Authorization`: "you may also supply any valid
  access token. For example, you may supply a pre-generated Personal Access Token" (S1,
  `docs/host-integration.md`). The local server needs a token or, for the `stdio` command, App
  authentication with a private key, "not available for the `http` command" (S1, `docs/github-app-auth.md`).
- **Scope filtering.** A classic token's scopes hide tools it cannot use at start-up; "Fine-grained
  PATs, GitHub App installation tokens, and server-to-server tokens don't support scope detection and
  show all tools" (S1, `docs/scope-filtering.md`). So the tools can be listed and still fail.

## 6. The file tool

### 6.1 Naming a commit, a tag or a branch

`get_file_contents` (toolset `repos`, in the default toolsets; S1): inputs `owner`, `repo` (required),
`path` (default `/`), `ref` ("Accepts optional git refs such as `refs/tags/{tag}`, `refs/heads/{branch}`
or `refs/pull/{pr_number}/head`"), `sha` ("Accepts optional commit SHA. If specified, it will be used
instead of ref"), and `fields` for a directory listing (README and `get_file_contents.snap`).
The handler (S1, `pkg/github/repositories_helper.go`, `resolveGitReference`):

1. `sha` set: used as is.
2. `ref` that looks like a SHA: used as a SHA.
3. no `ref`: the repository's default branch.
4. `refs/...`: used as is; `heads/x` and `tags/x` are completed to `refs/...`.
5. a short name: tried as a branch, then as a tag; if neither exists and the name is `main`, the
   default branch is used and a note says so; otherwise an error ("could not resolve ref ... as a
   branch or a tag").

So a commit SHA, a tag and a branch can all be named. A branch and a tag with the same short name
resolve to the branch (a fully qualified `refs/tags/x` avoids it).

### 6.2 Large file, binary file, folder

From the handler `GetFileContents` (S1, `pkg/github/repositories.go`):

- **Large file.** `maxContentSize = 1 MiB`. From 1 MiB up the tool does not return the content: it
  returns a resource link and the message "File ... is too large to display (N bytes). Use the
  download URL to fetch the content: <url> (SHA: ...)". The caller must fetch the `download_url`
  itself (for a private repository that URL needs a token: **not documented**, a read settles it).
- **Binary file.** The content type is detected from the bytes; `text/*`, `application/json`,
  `application/xml` and `+json`/`+xml` types are returned as text, anything else as a base64 blob in
  an embedded resource, with the message "successfully downloaded binary file".
- **Empty file.** Returned as empty text.
- **Folder.** A directory path returns the directory entries (type, name, path, size, sha, urls),
  optionally reduced by `fields`; the entries are not recursed. The REST contents API caps a directory
  at 1000 files (from the earlier research, S12).
- **Symlink and submodule.** The handler returns metadata for a submodule; a symlink is dereferenced
  when its content is available.
- **A path that is not found** is searched in the Git tree by matching the end of the path
  (`matchFiles`), so a partial path may answer a different file than expected.

### 6.3 Search in private repositories, and at which ref

- `search_code` (toolset `repos`): inputs `query` (up to 256 characters; qualifiers `repo:`, `org:`,
  `path:`, `filename:`, `extension:`, `language:`, `in:file`, `size:`...), `sort` ("indexed" only),
  `order`, `page`, `perPage` (up to 100), `fields` (S1, README; scope `repo`). It has no `ref`
  parameter.
- GitHub's code search page: "Only the default branch is indexed for code search"; "Only files
  smaller than 384 KB are searchable"; "Up to 4,000 private repositories are searchable... the most
  recently updated of the first 10,000 private repositories that you have access to" (S24). So the
  search finds content in private repositories the token reaches, **only at the default branch**, and
  not past that cap; it cannot find content at a tag or a commit. The earlier research recorded the
  limit of 10 requests per minute for code search (S12); not re-verified.
- There is no search over the Spaces' content in the toolset.

## 7. Narrowing the server

- **Read-only.** Remote: header `X-MCP-Readonly` or the `/readonly` URL suffix; local: `--read-only` or
  `GITHUB_READ_ONLY`. "Read-only mode acts as a strict security filter that takes precedence over any
  other configuration" (S1, `docs/server-configuration.md`).
- **Toolsets.** `X-MCP-Toolsets` (remote), `--toolsets` / `GITHUB_TOOLSETS` (local). Default toolsets:
  `context`, `issues`, `pull_requests`, `repos`, `users`. On the remote server unknown toolsets "are
  silently ignored without error", so a misspelt `copilot_spaces` yields a server without the tools.
- **Single tools.** `X-MCP-Tools` / `--tools`; invalid names make the server fail to start (remote
  and local). `X-MCP-Exclude-Tools` / `--exclude-tools` removes tools, and takes precedence over
  toolsets and tools (S1). Together: `X-MCP-Tools: get_file_contents` serves one tool.
- **Lockdown mode** filters content of public repositories by the author's push access; it "is not an
  authorization boundary" (S1).
- **Limit to named repositories or paths: not offered.** The headers, flags and environment variables
  listed in the Quick Reference of `docs/server-configuration.md` have no repository or path allow-list;
  a search of the README and the three docs for a repository restriction finds none. What the server
  can reach is what the credential reaches: the fine-grained token's repositories, the App
  installation's repositories ("install the app only on the repositories it needs", S1, `github-app-auth.md`).
  (The `allowed-repos` of `gh-aw`'s `tools.github` is a feature of gh-aw, not of the server; earlier
  research, 5.3.)
- No restriction by path exists at all except in the tool arguments, which the model chooses.

## 8. Limits and records

### 8.1 Rate limits

- The MCP server is "Subject to GitHub API rate limits based on authentication method" (S2). The
  rate-limit page (S25) does not mention MCP. Primary limits it states: 60 per hour unauthenticated;
  5000 per hour for a personal access token's user; an installation's 5000 per hour (15000 on a
  GitHub Enterprise Cloud organization); `GITHUB_TOKEN` 1000 per hour per repository (15000 on GitHub
  Enterprise Cloud); an OAuth app token follows its user.
- Code search has its own limit (S12, from the earlier research; not re-verified here).
- Whether the remote server, or the Spaces tools, apply limits of their own: **not documented**.

### 8.2 What GitHub records

- "All underlying API calls are logged in GitHub's audit log when available"; "At present, MCP traffic
  appears in standard GitHub audit logs as normal API calls. Purpose-built logging for MCP is on the
  roadmap", and a real-time list of connections, usage dashboards and "granular, action-by-action audit
  logs" "are not yet available" (S2, July 2025 text).
- The audit-log events reference was read for the first 100000 characters of its enterprise page
  (S26): the `copilot.*` events concern seats, plans, access revocation and content exclusion; no
  event names Spaces or MCP, and `git.clone` exists for clone traffic. A Space-read event is **not
  documented**; the rest of that page (events after `integration_installation`) was not read, so
  "not found" there applies only to what was read.
- A read through a token appears as that token's user (or App) in API terms; the audit log
  documents events that change things, and reads of repository contents appear mostly as
  `git.clone` and similar events (not re-verified here).

### 8.3 What an organization or enterprise can forbid

- The "MCP servers in Copilot" policy (2.3), the PAT policies, OAuth app and GitHub App controls, SSO
  enforcement (S2). Content exclusion and the other Copilot policies are not documented to touch the
  Spaces tools.
- No Spaces-specific policy is documented (2.3).

## 9. A script as the client

- The server's docs say the server speaks MCP over stdio (local) and over Streamable HTTP (the
  remote server and the local `http` command), with the credential in the `Authorization` header and
  the settings in `X-MCP-*` headers (S1). Nothing in them involves a model: a tool call is a
  JSON-RPC `tools/call` with named arguments. So a script that implements the MCP client handshake
  can call `get_file_contents`, and the Spaces tools on the remote host, and gets what a model would
  get. GitHub does not publish a recipe for it for the remote server: **not documented as a supported
  path**; the docs say "any host application that supports remote MCP servers should support the
  remote GitHub server with PAT authentication" (S1, README note).
- The repository ships `mcpcurl` (`cmd/mcpcurl`), "a CLI tool that dynamically builds commands based on
  schemas retrieved from MCP servers", which "connects to an MCP server via stdio" only (S1). It
  reaches the local server, so it cannot reach the Spaces tools (4.1). The Go packages are "unstable,
  and subject to breaking changes" (S1, README "Library Usage").
- A script that wants a file at a ref does not need MCP: `GET /repos/{o}/{r}/contents/{path}?ref=` is
  the same call under the tool (the handler calls the contents API, S1), and the Spaces REST API
  (3.1) gives the list and the instructions. The two together reproduce, without a model and without
  the remote MCP server, what a Space and the file tool give an Agent, apart from what `get_copilot_space`
  adds that is not documented (4.2).
- Whether the remote MCP server accepts a workflow's `GITHUB_TOKEN`: **not documented** (it would
  need a Copilot seat for the Spaces, 2.1). The call that settles it is a read: an `initialize`
  followed by `tools/list` to `https://api.githubcopilot.com/mcp/` with the token as `Authorization:
  Bearer`, from a throwaway workflow run (the earlier research said the same of the Copilot CLI).

### 9.1 Live reads made on 2026-12-15 (no write)

Placed here with the other evidence for a script.

- `GET /orgs/aidlc-sandbox/copilot-spaces` with the developer's `gh` OAuth token (scopes `admin:org,
  delete_repo, gist, repo, workflow`): HTTP 200, body `{"spaces":[]}`, header
  `X-Accepted-OAuth-Scopes: admin:org, read:org, write:org`. The organization is on GitHub Free.
- `GET /orgs/github/copilot-spaces` and `/orgs/github/copilot-spaces/445` (an organization the token
  is not a member of; the number is from a public issue): 404. This matches the README's "treated
  as not found" and shows a non-member cannot tell "no access" from "no such Space".

## Open points

1. **Can a GitHub App installation token, or a workflow's `GITHUB_TOKEN`, read a Space?** Permission
   data lists the App permission; prose and descriptions require "the authenticated user". Needs a
   read (3.1 and section 5): `GET /orgs/{org}/copilot-spaces/{n}` with an installation token holding
   "Copilot Spaces" read.
2. **Can an organization on GitHub Free, whose members have Copilot Free, own a Space, and who can read
   it?** Needs one write by the developer in the sandbox (`POST /orgs/{org}/copilot-spaces`, a
   throwaway name), then the reads of 2.2.
3. **What `get_copilot_space` returns**: contents or references, folders, whole instructions, size cap.
   Two public reports disagree (4.2). Needs `tools/call` on the remote server with a PAT, on a Space
   with a file, a folder and a repository attached.
4. **Whether the `sha` of a `github_file` resource pins the served content**, and whether any ref
   other than `main` can be fixed. Needs a write (create the resource with an old SHA) and a read.
5. **Whether the Spaces tools accept the workflow `GITHUB_TOKEN`** and, if a Copilot seat is needed,
   whose (the token of section 5 names none). Needs a throwaway workflow with `initialize` and
   `tools/list`, then `tools/call`.
6. **Size limits of a Space** (sources, bytes, the response of the tool): not documented.
7. **Data residency and EMU**: whether `copilot_spaces` and the REST endpoints exist on GHE.com, and
   whether a managed user may create a Space. Needs `tools/list` and a `GET` on a tenant.
8. **Spaces in the audit log**, and whether reads through MCP or REST are recorded as something more
   than API calls: the audit log events pages were only partly read; not documented in what was read.
9. **GraphQL**: not checked (3.2).
10. **Whether MCP or REST reads of a Space consume AI credits or chat requests**: not documented.
11. **What makes an organization Space "public" or "internal"** in the REST descriptions: not
    documented on the Spaces pages.
12. **A folder as a Space source**: how it is represented in `resources_attributes` and whether
    `get_copilot_space` returns it. Needs a read on a Space that has one.
13. **A private `download_url` for a file of 1 MiB or more**: whether it works with the same token.
14. **Whether a Space holding sources from several repositories of the same organization keeps
    working through MCP when the reader's token covers only some of them**: documented as "not found"
    for the whole Space (S1), which makes a partial grant useless for reading it.

## Where the developer's account and the sources meet

The account is in the map's Notes ("What the developer reported on 2026-12-15"). Checked against the sources:

- **Confirmed.** The Spaces' MCP tools are two, one lists and one gets (S1). A Space lists the files it
  refers to and carries instructions (S3, S5); instructions describing content and how to reach other
  material are fine, within 4000 characters. The file tool can read the integration details and the
  OpenAPI files in any of the repositories, by owner and repository, at any ref (6.1).
- **Nuanced: "Five Copilot Spaces give access to it".** A Space gives no access: the reader's own
  credential must reach every referenced repository, or the Space is "not found" (S1, S5). A Space is
  a catalogue, not a grant.
- **Nuanced: "the right way, because a Space stays the one trusted place that gathers several
  repositories".** Over MCP the Space is documented to drop repository-type sources and uploads, and
  to serve a file as of `main`; the docs warn about mixing private data of several organizations.
  Whether the five Spaces use repository sources or file sources decides what an Agent gets through
  them; not knowable from the account.
- **Nuanced: "the OpenAPI files, which will soon move to the repositories of the services".** A Space
  that refers to a file by repository and path follows it only while the file stays there; the
  documentation says nothing on following a move (not documented).
- **Not contradicted but not verifiable here:** that the company's Spaces are organization-owned and
  readable by the colleague's credentials.

## Sources

Read on 2026-12-15 unless stated. Commits are the `main` heads at that time.

- S1: `github/github-mcp-server`, commit `0395fa5ce3c0bf2c2cfd7be17ce562f2ac2565f1` (2026-12-14),
  latest release v2.3.0 (2026-11-24): `README.md` (sections "Tool Configuration", "Additional Toolsets
  in Remote GitHub MCP Server", "Additional Tools in Remote GitHub MCP Server" with "Copilot Spaces",
  "Read-Only Mode", "Lockdown Mode", "Library Usage"), `docs/remote-server.md`,
  `docs/server-configuration.md`, `docs/scope-filtering.md`, `docs/github-app-auth.md`,
  `docs/host-integration.md`, `docs/streamable-http.md`, `cmd/mcpcurl/README.md`,
  `pkg/github/__toolsnaps__/get_file_contents.snap`, `pkg/github/repositories.go`
  (`GetFileContents`), `pkg/github/repositories_helper.go` (`resolveGitReference`).
  <https://github.com/github/github-mcp-server/tree/0395fa5ce3c0bf2c2cfd7be17ce562f2ac2565f1>
- S2: `docs/policies-and-governance.md` in the same commit (the document states that it reflects
  "GitHub MCP Server policies as of July 2025").
- S3: <https://docs.github.com/en/rest/copilot-spaces/copilot-spaces>
- S4: GitHub's REST description `api.github.com.2026-03-10.json`, `github/rest-api-description`,
  commit `20610305f96526d878f9569d1ce1e009dad264f1` (2026-12-15), the operations
  `copilot-spaces/*` and the schemas `copilot-space`, `copilot-space-resource`.
- S5: <https://docs.github.com/en/rest/copilot-spaces/resources>
- S6: `github/docs` file `src/github-apps/data/fpt-2026-03-10/fine-grained-pat-permissions.json`
  (permission `organization_copilot_spaces`, `organization_copilot_seat_management` for the
  collaborators endpoints).
- S7: `github/docs` file `src/github-apps/data/fpt-2026-03-10/server-to-server-permissions.json`
  (the same permissions, for GitHub App installation tokens) and `server-to-server-rest.json`,
  `user-to-server-rest.json` (the Spaces endpoints listed).
- S9: README note "Authentication note", under "Copilot Spaces" in S1.
- S10: `github/docs`, commit `156b3293312520709c31a95089c2da3d5a5e02d4`, files
  `content/copilot/concepts/prompting-and-context/spaces.md`,
  `content/copilot/how-tos/copilot-on-github/customize-copilot/copilot-spaces/create-copilot-spaces.md`,
  `.../collaborate-with-others.md`,
  `content/copilot/how-tos/copilot-in-your-ide/customize-copilot/extend-copilot-with-tools-and-context/use-copilot-spaces.md`
  (rendered at <https://docs.github.com/en/copilot/concepts/prompting-and-context/spaces>, <https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/copilot-spaces/create-copilot-spaces>, <https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/customize-copilot/extend-copilot-with-tools-and-context/use-copilot-spaces>).
- S11: the create page of S10.
- S12: the earlier research, `research/exposing-standards-and-the-catalog-to-agents:docs/research/2026-11-29-exposing-standards-and-the-catalog-to-agents.md`,
  sections 1.5, 5.1 to 5.3 (not re-verified where stated).
- S13: <https://docs.github.com/en/copilot/get-started/plans> (read in three parts; no Spaces row).
- S14: <https://docs.github.com/en/copilot/concepts/billing/individual-plans> (first 100000 characters read).
- S15: <https://docs.github.com/en/copilot/concepts/enterprise/policies>
- S16: <https://docs.github.com/en/copilot/concepts/enterprise/default-availability>
- S17: <https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax> (the list of
  `permissions` keys; first 100000 characters read).
- S18: <https://docs.github.com/en/copilot/concepts/context/mcp> (policy "MCP servers in Copilot").
- S19: <https://docs.github.com/en/enterprise-cloud@latest/admin/managing-iam/understanding-iam-for-enterprises/abilities-and-restrictions-of-managed-user-accounts>
- S20: <https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/customize-copilot/extend-copilot-with-tools-and-context/enterprise-configuration>
- S21: <https://docs.github.com/en/enterprise-cloud@latest/admin/data-residency/feature-overview-for-github-enterprise-cloud-with-data-residency>
  and <https://docs.github.com/en/enterprise-cloud@latest/admin/data-residency/github-copilot-with-data-residency>
  (neither mentions Spaces).
- S22: `github/awesome-copilot`, `skills/copilot-spaces/SKILL.md` (a community skill, not GitHub documentation).
- S23: issues in `github/github-mcp-server`: 2108 (opened 2026-02-26), 2799 (opened 2026-06-30), 2479
  (docs change that added the README note, closed). Reports by users, not documentation.
- S24: <https://docs.github.com/en/search-github/searching-on-github/searching-code>
- S25: <https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api>
- S26: <https://docs.github.com/en/enterprise-cloud@latest/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/audit-log-events-for-your-enterprise>
  (first 100000 of 316959 characters read).
- Live reads: section 9.1, `gh api` GET calls on 2026-12-15.

## Portability

Nothing here is specific to Northwind Lending. The facts depend on GitHub's current surface, which
changes: the Spaces REST API went generally available in 2026-05, the MCP tools are not in the public
source and their output is undocumented, and the policy page quoted for governance dates from July
2025. A decision built on it should be re-read against S1, S3 and S10 on its day, and the open
points settled by the calls named, which are reads except where marked as a write.
