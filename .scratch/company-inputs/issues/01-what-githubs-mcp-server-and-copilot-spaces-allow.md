# What GitHub's MCP server and Copilot Spaces allow

Map: [Company inputs map](../map.md)
Type: research
Status: open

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
