# Where a Review issue lives

Map: [Company inputs map](../map.md)
Type: grilling
Status: open
Blocked by: 03

## Question

Where does a [Review issue](../../../GLOSSARY.md#workflow) live when the project that holds
the [Jira mirror](../../../GLOSSARY.md#workflow) keeps the company's standard schemes? Today
`jira-site.ts` adds the type `Review`, with a workflow of its own, to the one project the
environment file names.

Say first whether it is needed, what it costs for good and what happens without it: a Role's
holder who cannot decide in Jira gets a GitHub account and reviews the pull request, as the
Jira page already says for a broken path.

Then decide the form of a project dedicated to Review issues, the way the developer will ask
the company for:

- **Its kind:** company-managed with schemes of its own, or team-managed, by what
  [A Jira decision without the shared schemes](03-a-jira-decision-without-the-shared-schemes.md)
  found; and what the Product still adds to the whole site either way.
- **The environment file:** how it names a second project, with the mirror's project as the
  default so that the sandbox's file stays valid; which `jira.*` ids belong to which project.
- **What follows the project:** the script's plan and apply, the eight checks of a decision
  (check 1 names the project), the Automation rule and its scope, the groups, the Preflight's
  Jira checks, and who sees a Review issue.
- **What the holder loses or gains** with Review issues away from the epics and stories they
  plan on.
- **The proof in the sandbox:** a second project on the Jira Free site, at no cost.

A decision on the standard workflow itself, for a company that refuses the project, is in the
map's fog: say what this answer leaves open for it, and decide nothing of it here.
