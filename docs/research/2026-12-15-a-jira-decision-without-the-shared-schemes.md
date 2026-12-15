# Research: a Jira decision without the shared schemes (2026-12-15)

Input for the ticket "A Jira decision without the shared schemes" of the Company inputs map. It feeds
"Where a Review issue lives" and, in the map's fog, a decision on the standard workflow itself. Facts
only; the decisions are in those tickets.

Method: documentation only. No call was made to any Jira site, no account was created, nothing was
written. The Jira Cloud platform REST v3 OpenAPI file was downloaded from Atlassian's documentation
host and read locally; the support pages were fetched on 2026-12-15. Most support pages show no
publication date (only the footer's "2026 Atlassian"); where a page or ticket shows a date, it is
given. "Not documented" means the pages read are silent, and the note says which single read-only call
on a site would settle it. Atlassian's UI says "spaces" and "work items" for projects and issues; this
note uses the API's terms where the API does. Terms follow `GLOSSARY.md`. Earlier research is not
repeated: see `research/what-jiras-api-allows` and `research/carrying-a-jira-transition-to-github`
(branches), and `2026-11-29-sandbox-jira-free.md`.

## Summary

1. **What our script adds to the whole site, even for a dedicated project.** Of the seven kinds of
   object it writes, five belong to the site and not to a project: the groups, the transition screen,
   the issue type `Review`, the statuses and the workflow (S1, S2). Only two are changes to
   a project's own configuration: the issue type scheme and the workflow scheme mapping. Those two are
   private to the project only if the project does not share the scheme with another (see section 1).
   A company that keeps its standard will see, outside the dedicated project: new group names, a new
   work type, up to five new statuses, a new (inactive) workflow and a new screen.
2. **A dedicated company-managed project can share nothing with the standard schemes.** Yes, by design
   of the REST API and the admin UI: a project is created with scheme ids of its own, or from a
   template, and "share settings with an existing space" is opt-in, admin-only and not on Free (S3, S4,
   S5). It needs Administer Jira, and group creation needs site administration (S2). The script would
   apply unchanged, with two caveats: it reads the project's workflow scheme by id, and the default
   scheme has no id and "cannot be configured" (S6, S7); and whether a template-made project gets
   schemes of its own is not documented (the sandbox's run shows its scheme was configurable, not that
   it was unshared).
3. **A team-managed project can carry the Review workflow almost as it is today; it cannot require the
   comment, and the script does not run on it unchanged.**
   - Own statuses, own workflow and own work types per project: documented (S2, S8, S9).
   - A transition limited to a group, a role, a permission or one chosen user: documented in the UI
     page and in the REST rule `system:restrict-issue-transition`, whose `accountIds` parameter is "only
     supported in team-managed projects" (S10, S11). A transition offered to one account is therefore
     direct there, with no group of one.
   - Workflow ids readable and creatable by REST with `scope.type = PROJECT`, needing only Administer
     projects for a project-scoped workflow (S2).
   - Changelog with author, time and id: the same endpoint, no distinction documented (S2).
   - A required comment on Request changes: not documented, and the team-managed rule lists have no
     "Request input" or comment rule; Atlassian's own feature request says "there is no way to configure
     transition screens in workflow in team-managed projects" and is in Gathering Interest (S10, S12,
     S13). The REST rule catalogue is silent on whether a project-scoped workflow accepts a screen or a
     field-required validator (S11). Check 8 of the product (a Request changes has text) still refuses
     an empty one; what is lost is the prompt at the gesture.
   - The script's snapshot calls two endpoints that skip team-managed projects, so it needs a
     team-managed branch (S2).
4. **For a project left exactly as it is, no gesture that is not a transition carries a decision by
   itself with all that a decision needs.** A label, a field and an issue link are edited by anyone with
   Edit issues or Link issues, with no group restriction; a comment by anyone with Add comments. What
   records the author is the changelog (labels, fields) or the comment's own `author`, `created`, `id`
   and, after an edit, `updateAuthor` (S2). A manually triggered Automation rule is the only gesture
   with a group restriction ("Groups that can run trigger") and a prompt for input, but its effects are
   written by the rule's actor, not by the person, unless the actor is set otherwise (S14, S15, S16).
   What each fails to guarantee is in section 4.

## 1. What the script adds to a site, whatever the project

Source in the repository: `product/scripts/jira-site.ts` (executor), `product/scripts/core/jira-site.ts`
(core), `product/scripts/jira-site-snapshot.ts` (reads), `docs/how-it-works/jira.md`. The script never
deletes.

| # | Object it creates or changes | REST call that writes it | Site-wide or project | Evidence |
|---|---|---|---|---|
| 1 | The groups (one per Role with holders in Jira, one for the product's account) and their members | `POST /rest/api/3/group`, `POST /rest/api/3/group/user` | Site-wide, always. A group is a site object. `POST /group` needs site administration | S2 (permission text of the two operations) |
| 2 | The transition screen `AIDLC Review: request changes` | `POST /rest/api/3/screens` | Site-wide object (the endpoint takes no project). Administer Jira | S2 |
| 3 | The issue type `Review` (hierarchy level 0) | `POST /rest/api/3/issuetype` | Site-wide: the endpoint has no scope parameter. It appears in a project only when that project's issue type scheme lists it | S2 |
| 4 | The five statuses | Inside `POST /rest/api/3/workflows/create` with `scope.type = GLOBAL`; a status that already exists with the same name and category is reused by id, else it is created | Site-wide: a status scope is "`GLOBAL` for company-managed projects" | S2 (`StatusScope`, `WorkflowStatusUpdate`) |
| 5 | The workflow `AIDLC Review workflow` | `POST /rest/api/3/workflows/create` (`scope.type = GLOBAL`), later `POST /rest/api/3/workflows/update` | Site-wide, and inactive until a workflow scheme maps it ("All workflows in company-managed spaces are inactive until you associate them with a workflow scheme") | S2, S7 |
| 6 | `Review` added to the project's issue type scheme | `PUT /rest/api/3/issuetypescheme/{id}/issuetype` | A change to **the project's scheme**. Private to the project only if no other project uses that scheme. Spec: it "appends"; it fails if the type is already in the scheme | S2 |
| 7 | `Review` mapped to the workflow in the project's workflow scheme | `POST /rest/api/3/workflowscheme/{id}/createdraft` (when no draft), `PUT .../draft/issuetype/{issueType}`, `POST .../draft/publish` | A change to **the project's scheme**. "Changing a shared workflow scheme will affect all spaces using that scheme"; a default scheme "cannot be configured" | S6, S7 |

Reads the snapshot makes (no write): `GET /project/{key}`, `GET /issuetype`,
`GET /issuetypescheme/project`, `GET /issuetypescheme/mapping`, `GET /workflowscheme/project`,
`GET /project/{key}/statuses`, `GET /group/bulk`, `GET /group/member`, `GET /screens`, `GET /status`,
`POST /workflows` (bulk get by name).

What a company that keeps its standard sees change outside a project dedicated to the Product:

- Rows 1 to 5 are site-wide, so they are visible to administrators in the site's lists of groups, work
  types, screens, statuses and workflows. Rows 6 and 7 change nothing outside the project **if** its two
  schemes are its own.
- Whether a global status or work type then shows up in other projects' pickers (for example a
  workflow editor listing every site status): not documented in the pages read.
- A name collision: the script reuses a status only when name and category both match
  (`product/scripts/core/jira-site.ts`, `statusId`). Whether Jira refuses a second status with the same
  name and another category: not documented. One read settles it: `GET /rest/api/3/status` on the site,
  looking for `Approved`, `Merged`, `Closed`, `Changes requested`, `Waiting for review`.
- Which schemes the company's own project shares, and with how many projects: two reads settle it,
  `GET /rest/api/3/workflowscheme/{workflowSchemeId}/projectUsages` ("Returns a page of projects using
  a given workflow scheme") and `GET /rest/api/3/issuetypescheme/project?projectId=...` ("for each issue
  type scheme, a list of the projects that use it"; only classic projects) (S2).
- A fact about the script, not about Jira: if the project is on the default workflow scheme, the REST
  API returns no id for it ("the way the `Default Workflow Scheme` is stored means it has no ID",
  S2), and the snapshot builds the scheme id from that field
  (`workflowSchemeId: String(scheme.id)`). The script cannot map a type there, and Atlassian's page says
  a default scheme cannot be configured (S7).

## 2. A dedicated company-managed project

**Can it have schemes of its own that share nothing with the standard ones?** Yes, documented in two
ways.

- By REST: `POST /rest/api/3/project` accepts `workflowScheme`, `issueTypeScheme`,
  `issueTypeScreenScheme`, `fieldConfigurationScheme` or `fieldScheme`, `permissionScheme` and
  `notificationScheme` as ids. For the first four and `fieldScheme` the spec says "If you specify the
  [scheme] you cannot specify the project template key", so a scripted project of this kind is created
  with a `projectTypeKey` and scheme ids. The schemes themselves are created with `POST /workflowscheme`,
  `/issuetypescheme`, `/issuetypescreenscheme`, `/screenscheme`, `/permissionscheme`,
  `/notificationscheme`, `/fieldconfigurationscheme`, each needing the Administer Jira global
  permission (S2, S3).
- By the UI: sharing is the option, not the default: "Only Jira admins can create spaces with a shared
  configuration" and "This setting isn't available on the Free plan" (S4). What a company-managed space
  made **without** that option gets (new schemes, or the defaults): not documented on the pages read. One
  read settles it for a given project: `projectUsages` above, and the issue type scheme read, on a project
  made by the template the script's operator will use.

**Who may create the project and assign the schemes.** Administer Jira: the global permission page says
Jira admins "can create company-managed and team-managed spaces, create and edit work type, field, and
workflow configurations"; there is no separate permission for company-managed spaces (S5). The REST
operation `POST /project` also requires Administer Jira (S2). Assigning an existing workflow scheme to an
existing project through `PUT /workflowscheme/project` "is performed only when there are no issues in
the project", and "Workflow schemes can only be assigned to classic projects" (S2). The script's group
step needs a site administrator, not only Administer Jira (S2).

**What the script would apply there unchanged.** Every step of the seven rows above, since a project of
this kind has a workflow scheme with an id and an issue type scheme. Rows 1 to 5 stay site-wide.

**Where it falls short of "nothing changes for the standard".** Rows 1 to 5 are written to the site
whatever the project. A company whose rule is "no object of the site changes" is not served by a
dedicated company-managed project; a company whose rule is "no standard scheme changes" is.

## 3. A team-managed project

### What belongs to the project alone

| Object | Documented as project-only? | Source |
|---|---|---|
| Statuses | Yes. `POST /rest/api/3/statuses` takes `scope.type`: "`GLOBAL` for company-managed projects and `PROJECT` for team-managed projects"; the statuses of a team-managed workflow need a UUID `statusReference` | S2 |
| Workflow | Yes. `POST /workflows/create`: scope `PROJECT` "for team-managed projects"; `GET /workflows/search` filters by `scope` and `projectId`. On the support side: "workflows are assigned to work types" in the space, and company-managed has "the ability to standardize workflows across spaces that team-managed spaces don't have" | S2, S8, S9 |
| Work types (issue types) | Yes for reading: `IssueTypeDetails.scope` is "the next-gen projects the issue type is available in". Creating a **project-scoped** type by REST: not documented (`POST /issuetype` has no scope parameter). Fields: "You can't share them with other spaces" | S2, S18 |
| Groups | No. A group is a site object whatever the project style. But a team-managed transition can name accounts directly (below), so the script need not create one | S2, S11 |

### Workflow rules a team-managed workflow has

From "Available workflow rules in team-managed spaces" and the REST catalogue (read 2026-12-15):

| Need of the Review workflow today | Team-managed | Source |
|---|---|---|
| A transition limited to a group | Yes: "Restrict who can move a work item" lists "the assignee, the reporter, a user of your choice, a role, a group, or people with specific permissions". REST: `system:restrict-issue-transition`, `groupIds` | S10, S11 |
| A transition limited to one account | Yes, directly: "a user of your choice"; REST `accountIds`, which the spec says is "only supported in team-managed projects". In a company-managed workflow it is a group holding one account | S10, S11 |
| Rules combined | Within a group of Restrict rules either every rule or any rule must be met; only Restrict rules group. Limits per transition: 10 groups of Restrict rules with 50 rules each, 50 Validate details rules, 50 Perform actions rules, "up to 10 rules" in one place of the page: the page does not reconcile the two | S10, S19 |
| A comment required with Request changes | **Not documented.** The rules listed for team-managed software spaces are: assign, restrict to a field value, restrict to a status already visited, restrict who can move, validate a permission, copy a field, update a field. No "Request input" category appears on the add-or-remove page; the company-managed editor has "Restrict transitions, Request input, Validate details, Perform action" and a "Show a screen" rule. The REST catalogue lists `system:transition-screen` and `system:validate-field-value` without saying whether a `PROJECT`-scoped workflow accepts them. Atlassian's ticket JRACLOUD-83879 "Ability to display a transition screen in team-managed projects": Gathering Interest, Unresolved, read on 2026-12-15 | S10, S11, S12, S13 |
| Ids readable and creatable by REST | Yes by the documentation: `POST /workflows/create` takes a transition `id` string and `scope`; `POST /workflows` (bulk get) reads by name, id or project and issue type; `GET /workflows/search?scope=PROJECT&projectId=` with `expand=values.transitions`. The older `GET /rest/api/3/workflow/search` "does not return next-gen workflows". Needs Administer projects (project-scoped), or Administer Jira | S2 |
| Changelog with author, time, id | The `Changelog` schema (`id`, `author`, `created`, `items`) belongs to `GET /issue/{key}/changelog`; the pages draw no distinction between project styles. The status item is `field: status` with `from` and `to` | S2 |

The one read that settles the comment: `GET /rest/api/3/workflows/capabilities?projectId=<team-managed
project>&issueTypeId=<type>`. It "includes all rules organised into their broad categories (conditions,
validators, actions, triggers, screens)" for that workflow (S2). If the transition screen and the
field-required validator are absent for it, a comment cannot be required in a team-managed project.

What is lost if it is absent: the prompt and the refusal at the gesture. What stays: check 8 of "How a
decision is recorded" refuses a Request changes with no text, moves the issue Back to review and says
why (`docs/how-it-works/jira.md`). The cost is one round trip for the holder.

### Changelog, entity properties, attachments, labels, Automation

- Changelog, comments, issue properties, attachments, labels: the REST pages read do not mark any of
  these as different in a team-managed project (S2). Not documented does not mean identical. One read
  settles each on a team-managed issue: `GET /issue/{key}/changelog`, `GET /issue/{key}/properties`,
  `GET /issue/{key}?fields=labels,attachment`.
- Automation: rules of a team-managed space are made by its "Administrator" (a space admin); global
  admins can switch that off with "Allow space administrators to manage space flows" (S20). The page
  "Limitations in team-managed projects for automation flows" lists four limits: People custom fields,
  moving from Backlog to Board, parent smart values with the created trigger, and the Flagged field; it
  says nothing on labels, comments, web requests or the manual trigger (S21). The trigger "Work item
  transitioned" with `{{changelog}}` and "Send web request" are not limited there. Not documented:
  anything else.
- Automation REST API: the earlier note found it refuses scoped tokens; nothing changes for a
  team-managed project (`research/what-jiras-api-allows`).

### Who may create one, and can a site forbid it

- "Any user can create their own team-managed space unless a Jira admin changes this in global
  permissions" (S4). The global permission is named "Create team-managed spaces" (Settings, System,
  Global permissions) and "lets users create only team-managed spaces" (S5).
- A site can forbid it for everyone but its administrators: removing groups from the permission blocks
  new ones, "users with the Administer Jira global permission can always create team-managed spaces
  even when all other access ... is removed". Removing it does not delete existing projects. The page is
  "Updated on October 6, 2026" (S22). There is no finer grain ("any type of" team-managed project, S22
  via search; Atlassian's request JRACLOUD-82113 for per-product control: status not read).
- By REST, `POST /project` requires Administer Jira (S2), so the UI permission is the only route for a
  non-administrator.
- How to create one by REST: the template keys `gh-simplified-agility-kanban`,
  `gh-simplified-agility-scrum`, `gh-simplified-basic` are in the endpoint's enum next to the `-classic`
  keys (S2). The text does not say which keys give a team-managed project. One read after creation
  settles it: `GET /rest/api/3/project/{key}` returns `style` ("classic" or "next-gen") and `simplified`
  (S2). A community post reports a `style` field in the request is refused (not a primary source; not
  relied on).

### Where the script stops

- `GET /issuetypescheme/project` returns "only issue type schemes used in classic projects" and
  `GET /workflowscheme/project` ignores "any team-managed ... projects in the request" (S2). The
  snapshot indexes `values[0]!` of both, so it fails on a team-managed project before planning anything.
- `POST /workflowscheme/update` "updates company-managed and team-managed project workflow schemes" and has no
  draft (S2); whether it is the route to bind a work type to a project-scoped workflow: not documented in
  more words than that. Its permission for a project-scoped scheme is Administer projects.
- The product's own group-and-account check (ADR-0015, `roles.<role>.jira_account_ids`) is unaffected:
  Jira's transition guard is only the first of two lists.

### Who can change the workflow unseen

A team-managed workflow is edited by anyone with the space's Administrator role ("Role: Administrator,
Permission: Administer spaces", S19). That is wider than Administer Jira. The product's check 4 counts a
decision only when its author is also in the environment file, so an edited rule grants nothing on GitHub.
An audit log of the change is not on Free (S23); on paid plans whether it records a team-managed
workflow edit: not documented.

### Jira Free and the sandbox's proof

- Customisable workflows are in the Free plan (earlier note, pricing table). Free has no customizable
  permissions: "Space permissions, roles, and work-level security aren't customizable in Jira Free. If
  the site has always been Free, everyone with access is an admin for all spaces" (S23). So on Free every
  user is an Administrator of a team-managed space: the sandbox can prove that the REST calls and the
  rules work, not who is allowed to make them.
- Whether "Create team-managed spaces" can be withdrawn on Free: the global permissions page names no
  plan restriction; the Free page does not mention global permissions. A look at Settings, System, Global
  permissions on the sandbox site settles it.
- "Share settings with an existing space" is not on Free (S4): the sandbox cannot show a shared
  company-managed configuration either.
- The script's Free-site run of 2026-12-09 (jira-checklist.md) proves group-limited transitions and the
  validator on a company-managed project, not on a team-managed one.

## 4. A gesture that is not a transition, in a project left exactly as it is

The needs, from the eight checks of "How a decision is recorded" and the transport of ADR-0015:

- **N1** the gesture is offered or allowed only to holders (check 4 reads the author of the last move);
- **N2** it records author, time and an id, readable by REST (checks 4, 5 and 7);
- **N3** it says which decision (Approve or Request changes) and, for Request changes, carries text
  (check 8);
- **N4** someone else cannot make it or alter it unseen (check 2 and the "comment that someone else edited"
  rule);
- **N5** Automation can fire on it, so that a workflow wakes (ADR-0015).

| Gesture | Who may make it | What is recorded | Someone else can make or alter it unseen? | Automation can fire on it | Fails to guarantee |
|---|---|---|---|---|---|
| **A label** | Edit issues on the project; no restriction to a group. REST: edit issue (S2) | Labels are a field: a changelog entry with `author`, `created`, `id` and the label list as `fromString`/`toString` (S2, `Changelog`, `ChangeDetails`). A label chosen as "approved" names no author on its own | Anyone with Edit issues can add or remove any label; each leaves its own entry. The product's own labels (`aidlc-pr-...`) are already such a field: check 2 treats a change by another account as a reason to refuse | Yes: "Field value changed" is for "all system and custom fields" with `{{fieldChange}}` (S14) | N1 (not offered to a group); N3 (a label has no text, so no Request changes comment); a label can be removed after the event |
| **A comment** | Add comments; no restriction to a group. The comment can be given a visibility group or role, which limits who **sees** it, not who writes it (S2) | `id`, `author`, `created`; after an edit also `updateAuthor` and `updated` (S2). An edit is therefore visible; a deletion: no changelog entry is documented | Edit all comments or Delete all comments holders can alter or remove another's. An edit shows `updateAuthor`; a deletion is not documented as leaving a trace. The product already refuses an edited comment as the holder's word | Yes, for a new comment only: "Work item commented" with `{{comment}}`; "Editing a comment will not trigger this flow" (S14) | N1; the decision has no field, so "approve" and "request changes" are read from text, which is convention not structure; a deleted comment may leave nothing |
| **An issue link** | Link issues; `POST /issueLink` needs it on "at least one" of the linked projects (S2) | A link has an `id` (read from the issue's `issuelinks`, "This resource returns nothing on the creation of an issue link"). Whether the changelog records link creation, with author and time: **not documented** in the pages read | Anyone with Link issues in either project can create or delete a link (`DELETE /issueLink/{id}` needs Link issues on one project). Whether a deletion leaves a trace: not documented | Yes: "Work item linked" with `{{destinationIssue}}`, `{{linkType}}` (S14) | N1; N3 (no text); N2 unproved (the changelog's link entry and author are not documented); a link points to another issue, so a decision needs a second object to link to |
| **A field that already exists** (system or custom, on the edit screen) | Edit issues; screens decide where it is editable, not by group (S2) | A changelog entry with author, time, id, `from`/`to` (S2) | Anyone who can edit the field; entries kept | Yes: "Field value changed" (S14) | N1; N3 (a select field gives the decision, text still needs a comment); a choice list has to exist already, with options that mean approve and request changes, and is shared with other issue types by the field's context |
| **A manually triggered Automation rule** limited to a group, with "Get input from users" | The manual trigger: "anyone with access" unless "Groups that can run trigger" limits it; the rule is made by a project admin (company-managed: Administer projects, team-managed: Administrator) or a global admin (S14, S20). Whether the group is enforced when the rule is started through an API rather than the Actions menu: not documented | The run, by `{{initiator}}` ("The user who triggered the flow": `accountId`, `displayName`) and `{{userInputs.<name>}}` (the input) (S14, S15, S16). Nothing is written in the issue's changelog unless the rule writes it, and then **as the rule's actor**: default "Automation for Jira"; project admins may choose "themselves or the Automation for Jira user", global admins "anyone" (S17, S24). An actor "user who triggered the event" is not in the support pages read; the Automation REST schema has `EVENT_INITIATOR` (earlier note, S1 there). Whether the audit log names the person who ran a manual rule: not documented | The rule's editors can change it, or its actor; every run is a rule run, and a rule's author can also run the same effects without the group. Entity properties and text written by the rule have no changelog entry of the person. The "Set entity property" action exists (S25) | It is itself a trigger; it can send the web request of ADR-0015 directly | N2 (the changelog author is the actor, not the holder, unless the actor is set to the initiator, not documented); N4 (rule editors); the audit log is not on Free (S23); on Free a run costs steps of the 150 a month: trigger, any condition and each action are steps, and a cancelled prompt does not count (S14, earlier note) |

Reading across: the only gestures whose author, time and id come from Jira's own record, not from the
rule, are the label, the field and the comment. None of them can be restricted to a group. The only
gesture that can be restricted to a group and can carry input is the manual rule, and the record of who
ran it is held by Automation (initiator, audit log), not by the issue, unless the rule writes it.

A middle case is worth naming as an option for the later ticket, not as a finding: a manual rule limited
to the holders' group whose action writes a comment or a label **with an actor that only the rule
uses** (for example a dedicated account), carrying the initiator's account id and the input. The check
would then read: the entry's author is that account, and the account id inside the text is in the
environment file. This moves the trust from "who made the gesture" to "who can edit the rule", which is
the trust ADR-0015 already extends to the Automation rule (the rule's hidden token; the checklist says
anyone who can edit the rule can send it elsewhere). Whether a text in a comment or property can be forged
by someone who can edit it is the N4 question above.

## 5. Plans and limits

| Item | Free | Standard / Premium | Source |
|---|---|---|---|
| Team-managed spaces | Not stated as excluded; created by "any user" unless the permission is removed. Everyone is admin on a site that has always been Free | Global permission "Create team-managed spaces" can be withdrawn; Administer Jira cannot be excluded | S4, S5, S22, S23 |
| Permissions, roles | "aren't customizable in Jira Free" | Customisable | S23 |
| Share settings with an existing space (company-managed) | Not available | Admins only | S4 |
| Audit logs | Not available when all apps are Free | Available on upgrade of any app to Standard or above (what is recorded for workflow edits: not documented) | S23 |
| Customizable workflows | In the plan (earlier note) | In the plan | `2026-11-29-sandbox-jira-free.md` |
| Automation steps | 150 "per subscription" on the support page (the pricing page says per user: the earlier note found the conflict) | 400 and 750 per user a month | S14 and earlier notes |
| Manual trigger, "Get input from users", group restriction | Plan availability: not documented in the pages read. Settled only by building the rule on the site | Same | S14 |
| Workflow rules in team-managed spaces | No plan restriction stated on the pages read | Same | S10, S19 |
| Automation REST API and its plan availability | Not documented (earlier note) | Not documented | `research/what-jiras-api-allows` |

Features that are changing, read 2026-12-15:

- Team-managed transition screens: Atlassian's request is open (JRACLOUD-83879, Gathering Interest). A
  community announcement of the new issue transition experience said team-managed screens would come
  "soon"; the page fetched showed only its title, and a third-party blog speaks of a September 2026 toggle
  between the new and classic transition screen. Neither is a primary source for team-managed support.
  Re-read before relying on the absence.
- Automation usage billing began 3 December 2026 (earlier note).

## 6. Candidates against the needs of a decision

N1 offered or allowed only to holders; N2 author, time and id from Jira; N3 distinguishes the two
decisions and carries text; N4 not made or altered unseen by someone else; N5 Automation fires; N6 asks
for nothing of the site's standard; N7 the sandbox (Free) can prove it.

| Candidate | N1 | N2 | N3 | N4 | N5 | N6 (what it asks of the standard) | N7 |
|---|---|---|---|---|---|---|---|
| Today's script on a project that shares the standard schemes | Yes, groups | Yes, changelog | Yes | Yes, plus check 2 | Yes | Changes two shared schemes and five site objects | Yes |
| Today's script on a dedicated company-managed project | Yes | Yes | Yes | Yes | Yes | Five site objects; no shared scheme. Needs Administer Jira and site administration | Yes (group, validator, screen proven 2026-12-09); sharing off on Free |
| Team-managed project, workflow by REST | Yes, group or account | Yes (by the documentation) | Approve and Request changes as statuses; the required comment not documented | Yes (rules; check 4 lists the author) | Yes: "Work item transitioned" | No site object but the project; any user may create one unless the permission is withdrawn; its admins can edit the workflow | Mechanism yes; who may do it, no (everyone is admin on Free) |
| A label | No | Yes | No text | Partly: edits leave entries | Yes | Nothing | Yes |
| A comment | No | Yes (`author`, `created`, `id`, `updateAuthor`) | By text convention | Partly: deletion trace not documented | Yes, new comments only | Nothing | Yes |
| An issue link | No | Link id yes; changelog entry not documented | No text | Not documented | Yes | Nothing | Yes |
| An existing field | No | Yes | Decision only if an option list exists; text needs a comment | Partly | Yes | Nothing | Yes |
| A manual Automation rule limited to a group | Yes, if enforced (enforcement outside the Actions menu: not documented) | Initiator by smart value; changelog author is the rule's actor unless set | Yes: input fields, `{{userInputs}}` | Rule editors; audit log not on Free | It is the trigger | Nothing on the standard; rule scoped to the project | Mechanism yes (Free has Automation); plan availability of the prompt not documented |

## Open points, and what only a call on a site would settle

Documentation left open:

1. Whether a project-scoped (team-managed) workflow accepts a transition screen and a field-required
   validator. Read: `GET /rest/api/3/workflows/capabilities?projectId=...&issueTypeId=...` on a
   team-managed project.
2. Which template keys create a team-managed project, and whether `POST /project` can set it at all
   beyond the key. Read, after creation: `GET /rest/api/3/project/{key}` (`style`, `simplified`).
3. Whether a company-managed project made from a template (or without "share settings") has schemes of
   its own, and how many projects the company's standard project shares its two schemes with. Read:
   `GET /workflowscheme/{id}/projectUsages`, `GET /issuetypescheme/project?projectId=...`,
   `GET /workflowscheme/project?projectId=...` (an absent id means the default scheme).
4. Whether a global status or work type is shown in other projects' lists, and whether a second status
   with the same name and another category is refused. Read: `GET /rest/api/3/status` and
   `GET /rest/api/3/issuetype` on the company's site.
5. Whether the changelog records an issue link, a deleted link and a deleted comment, with author and id.
   Read: `GET /issue/{key}/changelog` on an issue where those were done by hand.
6. Whether a team-managed issue has the same changelog, properties, attachments and labels in REST as a
   company-managed one. Read: the same calls on a team-managed issue.
7. Whether the manual trigger's group restriction holds outside the Actions menu; whether a rule can have
   an actor "user who triggered the event"; whether the audit log names the person who ran a manual rule.
   Settled only by building the rule and reading `GET /rest/v1/rule/{uuid}` (an unscoped administrator
   token, see `research/what-jiras-api-allows`) and its audit log.
8. Whether the manual trigger, its input prompt and the group restriction are on Jira Free. Settled only
   by building the rule on the sandbox.
9. Whether "Create team-managed spaces" can be withdrawn on Free (global permissions page on the sandbox
   site, read-only).
10. Whether an audit log on a paid plan records a team-managed workflow edit.
11. How a transition `id` is assigned when a team-managed workflow is created (the field is in the body;
    the schema does not say whether it is chosen or returned). Read: `POST /workflows` for the project
    after creation, comparing the ids.

## Sources

Read on 2026-12-15 unless a date is given. Support pages show no date unless stated.

- S1 Earlier notes of this repository, `research/what-jiras-api-allows` and
  `research/carrying-a-jira-transition-to-github` (branches), `docs/research/2026-11-29-sandbox-jira-free.md`.
- S2 Jira Cloud platform REST v3 OpenAPI (version string `1001.0.0-SNAPSHOT`):
  https://dac-static.atlassian.com/cloud/jira/platform/swagger-v3.v3.json; reference pages
  https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-workflows/ and
  https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-workflow-schemes/.
  Operations read: `POST /project`, `POST /workflows/create`, `POST /workflows/update`, `POST /workflows`,
  `GET /workflows/search`, `GET /workflows/capabilities`, `POST/GET /statuses`, `POST /issuetype`,
  `GET /issuetype/project`, `GET/PUT /issuetypescheme/*`, `GET/PUT/POST /workflowscheme/*` (with
  `projectUsages`), `POST /screens`, `POST /group`, `GET /issue/{key}/changelog`, issue properties,
  comments, `issueLink`.
- S3 Same OpenAPI, `CreateProjectDetails` (scheme ids and template key).
- S4 https://support.atlassian.com/jira-software-cloud/docs/create-a-new-project/
- S5 https://support.atlassian.com/jira-cloud-administration/docs/manage-global-permissions/
- S6 Same OpenAPI, `GET /workflowscheme/project` (the default scheme has no id).
- S7 https://support.atlassian.com/jira-cloud-administration/docs/configure-workflow-schemes/ and
  https://support.atlassian.com/jira-cloud-administration/docs/manage-issue-workflows/
- S8 https://support.atlassian.com/jira-software-cloud/docs/what-are-team-managed-and-company-managed-projects/
- S9 https://support.atlassian.com/jira-software-cloud/docs/set-up-a-workflow-in-a-team-managed-software-project/
- S10 https://support.atlassian.com/jira-software-cloud/docs/available-workflow-rules-in-team-managed-projects/
- S11 Same OpenAPI, `GET /workflows/capabilities` (rule catalogue: `system:restrict-issue-transition`,
  `system:validate-field-value`, `system:transition-screen`).
- S12 https://support.atlassian.com/jira-cloud-administration/docs/edit-an-issue-workflow/ (company-managed
  editor categories and "Show a screen").
- S13 https://jira.atlassian.com/browse/JRACLOUD-83879 (read 2026-12-15, Gathering Interest, Unresolved).
- S14 https://support.atlassian.com/cloud-automation/docs/jira-automation-triggers/
- S15 https://support.atlassian.com/cloud-automation/docs/jira-smart-values-users/
- S16 Search result, not opened as a page: https://support.atlassian.com/jira/kb/how-to-link-a-custom-field-with-the-prompt-action-input-with-manual-triggers-in-jira-automation/
  (the `userInputs` smart value; a lead to be confirmed).
- S17 https://support.atlassian.com/cloud-automation/docs/what-is-a-rule-actor/ and
  https://support.atlassian.com/jira-service-management-cloud/docs/run-rules-as-another-user/
- S18 https://support.atlassian.com/jira-software-cloud/docs/issue-types-how-do-team-managed-and-company-managed-projects-differ/
- S19 https://support.atlassian.com/jira-software-cloud/docs/add-or-remove-workflow-rules-in-team-managed-projects/ and
  https://support.atlassian.com/jira-software-cloud/docs/group-workflow-rules-to-further-restrict-your-transitions/
- S20 https://support.atlassian.com/cloud-automation/docs/permissions-required-for-jira-cloud-automation-rules/
- S21 https://support.atlassian.com/cloud-automation/docs/limitations-in-team-managed-projects-for-automation-rules/
- S22 https://support.atlassian.com/jira/kb/disable-team-managed-projects-in-jira-cloud/ (updated 6 October 2026)
- S23 https://support.atlassian.com/jira-cloud-administration/docs/what-is-the-free-jira-cloud-plan/ and
  https://support.atlassian.com/jira-cloud-administration/docs/explore-jira-cloud-plans/
- S24 https://support.atlassian.com/jira/kb/actor-permission-error-in-automation-execution-log/ (updated
  31 July 2026; says only that the actor performs the rule's actions)
- S25 https://support.atlassian.com/cloud-automation/docs/jira-automation-actions/ (names the "Set entity
  property" action; silent on which user an action runs as)

Pages that did not load (404) and were not relied on: the Jira Cloud pages on issue type schemes
(`configure-the-issue-type-scheme`), "Create a space" (`create-a-space`), the Automation audit log
(`view-the-automation-audit-log`) and the rule actor configuration (`configure-the-rule-actor`).
