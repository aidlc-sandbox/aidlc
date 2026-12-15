# What GitHub's MCP server and Copilot Spaces allow

Map: [Company inputs map](../map.md)
Type: research
Status: resolved

## Question

What can a workflow, and what can an Agent, read of a Copilot Space and of the private
repositories behind it, with which credential, and how exactly? The decision that waits is
[How an Agent gets the Reference material](04-how-an-agent-gets-the-reference-material.md).
The developer's account of the Spaces is in the [map](../map.md)'s Notes: verify it.

An earlier research, on the branch `research/exposing-standards-and-the-catalog-to-agents`
(2026-11-29), shortlisted Agent Skills and file reads over GitHub's MCP server before the
Spaces were known: read it first and do not repeat it.

Answer from primary sources (GitHub's documentation, the `github/github-mcp-server`
repository, the REST and GraphQL descriptions), each claim with its source:

- **A Space.** What it can hold (whole repositories, folders, files, issues and pull requests,
  uploaded files, free text) and its instructions. Who owns one (a person, an organization)
  and who may read it. Whether what it shows of a repository is the default branch as it is
  now, or can be fixed to a commit or a tag. Its limits of size.
- **Plans.** Which Copilot plans include Spaces; whether an organization on GitHub Free with
  Copilot Free can create and read one, so that the sandbox can prove it at no cost. What
  changes on GitHub Enterprise Cloud, under Enterprise Managed Users and with data residency.
- **An API outside MCP.** Whether REST or GraphQL can read a Space's list of sources and its
  instructions, so that a script can read them without an Agent.
- **The Spaces' MCP tools.** Their names, inputs and outputs: whether "get" returns the
  files' contents or only references to them, and whether it returns the instructions whole.
  Which toolset holds them, and whether the remote server, the local one or both serve it.
- **Credentials.** For the Spaces' tools and for the file tool, which of these are accepted:
  an OAuth token, a classic token, a fine-grained token, a GitHub App's installation token, an
  App's user token, the `GITHUB_TOKEN` of a workflow. Which permissions each needs. Whether a
  credential that belongs to no person can read a Space at all.
- **The file tool.** How it names a commit, a tag or a branch; what it does with a large
  file, a binary file and a folder; whether a search tool finds content in private
  repositories, and at which ref.
- **Narrowing the server.** Read-only mode, the choice of toolsets and of single tools, and
  whether calls can be limited to named repositories or paths by anything but the credential.
- **Limits and records.** Rate limits; what GitHub records of a call (the audit log) and what
  an organization or enterprise policy can forbid.
- **A script as the client.** Whether a workflow's own script can call the server, remote or
  local, without a model, and get the same answers.

Mark what the documentation does not say, and what only a call would settle. Make no call that
writes.

## Answer

A Space is a list of references with instructions: it holds no content, fixes no version and
grants no access. A script can read that list without a model, through the REST API and with
a person's credential; the files it names are read like any other file, at any commit. Read
from GitHub's documentation (`github/docs` at commit `156b329`) and from
`github/github-mcp-server` at commit `0395fa5` (release v2.3.0), on 2026-12-15, with one live
read on the sandbox's organization. No write was made.

Findings on the branch `research/what-githubs-mcp-server-and-copilot-spaces-allow`, commit
`64ee732`, never merged:

    git show research/what-githubs-mcp-server-and-copilot-spaces-allow:docs/research/2026-12-15-what-githubs-mcp-server-and-copilot-spaces-allow.md

| What | Found |
| --- | --- |
| What a Space returns | Its name, its instructions (at most 4000 characters) and its resources: for a file, the repository, the path and sometimes a `sha`. No content |
| Who may read one | Only a reader whose own credential reaches every repository it refers to; otherwise the Space is left out of a list or "not found" |
| Without a model | REST: `/orgs/{org}/copilot-spaces`, a Space, its resources. A classic or OAuth token with `read:org`, a fine-grained token with the organization permission "Copilot Spaces", or an App's user token: all a person's |
| Over MCP | Two tools, `list_copilot_spaces` and `get_copilot_space`, in the toolset `copilot_spaces`, off by default and served by the remote server only. Their source is not public. The documentation says sources that are whole repositories and uploaded files are not served |
| The version | A Space follows the `main` branch. The file tool, `get_file_contents`, takes a branch, a tag or a commit; `search_code` reads the default branch only |
| The file tool's limits | A file of 1 MiB or more comes back as a link to download; a folder as its entries |
| Narrowing the server | Read-only, toolsets, single tools. No list of repositories or paths: the credential alone limits reach |
| A script as the client | The server speaks JSON-RPC over HTTP, so a script can call it; GitHub documents no recipe |

What this means for
[How an Agent gets the Reference material](04-how-an-agent-gets-the-reference-material.md):

- **A Space can be the list of sources and nothing more.** What it adds over reading the
  files is the list and the instructions in one curated place. The reading itself goes
  through a checkout or the file tool, at a ref the Product chooses.
- **A pinned read never goes through a Space,** which follows `main`.
- **The reader is a person's account** as far as the documentation says, where the Product
  reads today with an App's installation token.
- **The developer's account is confirmed** for the two tools, and corrected in one point: the
  Spaces do not give access to the repositories, they list what is in them.

**Left open by the documentation:**

- Whether an App's installation token can read a Space: GitHub's permission data lists the
  permission for Apps, the endpoints speak of "the authenticated user". One read with an
  installation token settles it. A workflow's `GITHUB_TOKEN` cannot hold an organization
  permission.
- Whether a person on Copilot Free can create and read a Space in an organization on GitHub
  Free. The sandbox's organization answers the list with 200 and no Space; creating one is a
  write, the developer's to make.
- What `get_copilot_space` returns of a file, contents or reference: two users' reports
  disagree. One call on a test Space settles it.
- Whether the `sha` of a file resource fixes anything; a Space's limits of size.
- Data residency, Enterprise Managed Users, a Space's reads in the audit log.

**Portability:** the REST endpoints and the file tool are GitHub's own, on any plan that has
Spaces. What changes on Enterprise Cloud with managed users or data residency is not
documented and stays Unverified until the Corporate environment exists.
