# Setup assistant map

Label: wayfinder:map

## Destination

Nothing is left to decide about a setup assistant with two readers. It takes the company's
owners, each with their own part, to a Preflight that is green from both its executors. It
takes a developer who tries the Product, on a free organization of their own, to a first Run
started on the synthetic inputs with its first proposal open. The map ends with an ordered list
of implementation tickets, each ready for an agent. Each of the assistant's five pieces (the
environment file generator, the scripts that apply, the guided manual steps, the owners'
checklists, the trial profile) must earn its place: "design ready, not built" is a valid end
for any of them.

## Notes

**Read first:** [The Preflight](../../docs/how-it-works/preflight.md), the verifying core the
assistant is built around, and the ticket that decided it,
[The preflight](../sandbox-before-production/issues/15-the-preflight.md); the
[Adoption guide](../../docs/adoption/README.md) and its Prerequisites, GitHub, Jira and Runtime
pages; the sandbox's [setup checklist](../../product/config/environments/setup-checklist.md)
and [Jira checklist](../../product/config/environments/jira-checklist.md); the two environment
files next to them; `product/scripts/jira-site.ts`, the one script that already plans and
applies. Use `GLOSSARY.md`'s terms. "Setup assistant" and "trial profile" are working names
until their tickets define them.

**Skills:** grilling tickets call `grilling` and `domain-modeling`; the prototype ticket calls
`prototype`; a task ticket that hands the developer a gesture can use `wizard`.

**This map plans, it does not build.** Each answer decides; the building is a later effort
made of the tickets the last ticket of this map orders. Research and small probes are the only
work done here.

**Standing preferences**

- **Is it needed?** Every grilling ticket answers first, in plain words: what the piece is
  for, what it costs for good, and what happens without it.
- **Two readers, one of them first.** The reader of the trial is a colleague at the company
  who wants to see the Product run on a free account before the company invests in the setup.
  A stranger who finds the public repository gets the same and dictates no requirement.
- **Where setup ends.** For the company, at a green Preflight from both executors; the rest of
  the [acceptance checklist](../../docs/adoption/README.md#acceptance-checklist) is not the
  assistant's. For a trial, at the first Run's first proposal.
- **Zero cost.** Free plans only. The assistant is proven on a second GitHub Free
  organization, created from nothing and thrown away, and on a second Jira Free site only if
  the trial keeps Jira. No script that writes touches the sandbox before it is proven there.
  What only the corporate environment can prove stays Unverified in the Adoption guide, with
  what would prove it.
- **Simple, agnostic, standard.** Nothing of one company's setup enters the Product. Where a
  company has its own way to apply a setting, the assistant leaves room for it.
- **A secret never passes through an output**, a file in the repository or the assistant's
  own state.
- Every answer ends with a **Portability** line. All repository content is in English; the
  company is Northwind Lending. The Product never polls.

**Ready to hand off** (found by the research, not the assistant's to decide; the last ticket
only orders them)

- Corrections to the pages, each with its source in
  [What GitHub's API allows](issues/01-what-githubs-api-allows.md): an owner approves a
  pending fine-grained token in the browser only; the Actions policy's patterns apply to
  public repositories only; the retention maximum; sudo mode for an App's new permission;
  Administration write, not Environments write, creates an environment.
- Corrections to the pages, each with its source in
  [What Jira's API allows](issues/02-what-jiras-api-allows.md): the Automation steps one
  decision costs, once
  [Probe what the documentation left open](issues/03-probe-what-the-documentation-left-open.md)
  has counted them; the revocation of a personal token after 90 days without a call, from
  2027-03-01; a token's expiry readable by an organization admin.

## Decisions so far

- [What GitHub's API allows](issues/01-what-githubs-api-allows.md): one owner's token applies every organization and repository setting; a browser is needed for the organization, the Apps (the manifest flow ends with a click), their keys and every token; a personal account has no teams, so a trial needs an organization
- [What Jira's API allows](issues/02-what-jiras-api-allows.md): a script can create the project, read every id and create the Automation rule's structure; the site, every token and the rule's hidden header stay with a person; the Automation REST API refuses scoped and service accounts' tokens, so no workflow can read or write the rule

## Not yet specified

- **What the Product lacks before a colleague at the company can try it.** Three fits to the
  company's inputs as they are, named by the developer on 2026-12-15. None is the assistant's,
  and each may change the environment file that the assistant fills, so they are likely an
  effort of their own, charted before [The trial profile](issues/04-the-trial-profile.md),
  [The environment file generator](issues/06-the-environment-file-generator.md) and
  [Jira in the assistant](issues/09-jira-in-the-assistant.md) are worked:
  - the company's Jira workflow is a standard it will not change, and the Product adds an
    issue type with a workflow of its own to the project's scheme;
  - the company's Standards, Catalog and Devkit live in several repositories, reached today
    through five Copilot Spaces over MCP, where the Product reads one Reference repository at
    a pinned tag through three index files;
  - the functional specification a Run starts from exists already and does not follow the
    format contract.
- **After the first day.** Renewals (the interaction limit, the tokens, the Apps' keys) and a
  setting that drifts: whether the assistant's steps serve them as they are. Waits on
  [One description of a setting](issues/05-one-description-of-a-setting.md) and
  [The Apps and the tokens](issues/08-the-apps-and-the-tokens.md).
- **A second environment of the same company**, such as a pilot organization before the real
  one: whether anything but a second environment file is needed. Waits on
  [The environment file generator](issues/06-the-environment-file-generator.md).
- **The machine accounts under Enterprise Managed Users**, which the research could not
  settle: how the assistant guides what the identity provider must create. Waits on
  [What is applied on GitHub, and with whose token](issues/07-what-is-applied-on-github-and-with-whose-token.md).
- **Tests of scripts that write.** How the core of an applying script is tested, and what its
  live proof on the throwaway organization is. Waits on
  [One description of a setting](issues/05-one-description-of-a-setting.md).

## Out of scope

- The acceptance checklist beyond the green Preflight: the Early checks, the acceptance pass
  on Copilot, the signing of the Accepted risks.
- Bringing a new version of the Product into a home repository that is already set up.
- What is decided and not reopened for the corporate profile: the two Apps and their
  permissions, the Proxy reviewer as a machine account (ADR-0014), environment secrets only,
  a decision in Jira only waking the workflow (ADR-0015).
- An installer that is hosted, or that needs anything paid.
