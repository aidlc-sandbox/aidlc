# Add a reviewer without a GitHub account to the Jira site

Map: [Release 1 map](../map.md)
Type: task
Status: resolved

## Question

Give the sandbox Jira site a second person who has no GitHub account, so that an approval
from Jira can be tried as its real reviewer would make it. Human-in-the-loop: the developer
creates the account, guided by a checklist.

1. Create a second Atlassian account on an email address that has no GitHub account, and
   invite it to `aidlc-sandbox.atlassian.net`. Free allows ten users.
2. Check that neither the sign-up nor the invitation started a paid trial or asked for a
   payment method, and that the site is still on Free.
3. Record what the account can do on project `AIDLC` now that roles are frozen: browse,
   comment, transition issues, edit issues, administer the project, edit Automation rules.
   Free says "every user is an admin"; find out what that means for this account.
4. Record whether anything about its role or permissions can still be changed on Free, and
   what would need a new trial.

Do not change the project's workflow and do not create an Automation rule here: both belong
to "Jira approval walking skeleton".

The answer records the account's display name and `accountId`, its permissions on `AIDLC`,
and where its credentials are kept. No email address and no credential goes into the
repository, which is public.

## Comments

**2026-12-05, from the scope redraw.**

- The developer brought approvals from Jira into release 1 on 2026-12-05. The sandbox has had
  one person so far, which left the second-person check F3 unverified ("Gate loop walking
  skeleton").
- Every Atlassian sign-up started a 30-day Standard trial, and a site downgraded from a trial
  keeps its permission scheme frozen ("Provision the Jira Cloud Free site"). Inviting a user
  to an existing Free site may behave differently; check before confirming anything.

**2026-12-06, from the consistency review.** Corrected: the developer uses no password
manager. The account's credentials are kept in `~/.config/aidlc-sandbox/accounts.env`
(mode 600) on the developer's machine, outside the repository, next to the Jira token of
"Provision the Jira Cloud Free site". Simple rather than safe, chosen for the sandbox.

**2026-12-06, from the consistency review, on transitions.** Superseded by
[Review issue in Jira](32-review-issue-in-jira.md): a workflow condition limits a transition
to a group on Free, with no new trial. Only project roles and the permission scheme are
frozen. Approve and Request changes on a `Review` issue are limited to the group
`aidlc-functional-expert`.

## Answer

The sandbox Jira site has a second person: **Functional Expert (sandbox)**, `accountId`
`712020:76c95afb-a9e6-43db-855e-3b27bcea318b`. It is a plain Jira user: it can browse, comment
and transition issues in `AIDLC`, but it cannot administer the project, delete issues or touch
Automation. The site is still on Free, and nothing asked for a payment method. Claude did the
invitation and every check in the developer's browser; the developer entered the verification
code and set the profile.

**How the account was made.**

- The account's email is a plus alias of the developer's own mailbox. Atlassian and GitHub treat
  it as a separate address, and no GitHub account uses it, so the invitation mail arrives where
  Claude can read it.
- The developer invited it from Atlassian Administration, under Directory → Users → Invite
  users. The dialog offers, per app, the roles **User** and **User access admin**. A separate
  row, **Jira Administration**, offers **App admin**; it was left at **None**. Administrator
  access was also **None**. A group is required, and only `jira-users-aidlc-sandbox` was
  chosen.
- The dialog also gave User on the other free apps of the organization (Insights, Assets,
  Goals, Projects). So the account is in five `*-users-aidlc-sandbox` groups. Its only
  application role is Jira Software, through `jira-users-aidlc-sandbox`.
- The "Accept invite" link asked only for a one-time code sent by email, then the name and
  password. **No trial, upgrade or payment prompt appeared.** Billing shows Jira on **Free with
  2 users**, 8 of 10 seats left, and no bill date.
- The credentials are in the developer's password manager. A one-time code to the same mailbox
  also signs in. Nothing about the account is in the repository except its display name and
  `accountId`.

**What it can do on `AIDLC`.** These were read from `/rest/api/3/mypermissions` in the account's
own session:

| Permission | Has it |
| --- | --- |
| Browse projects, Create, Edit, Assign, Link issues | yes |
| Add comments | yes |
| Transition issues | yes |
| Delete issues | no |
| Administer projects | no |
| Administer Jira (global), System admin | no |
| Browse users and groups, Share filters and dashboards | yes |

The project grants come from the permission scheme "Default software scheme" (`10000`):

- Everything a reviewer needs is granted to the **application role**, that is, to anyone with
  Jira access.
- Administer project and Delete are granted only to the **Administrators** project role, whose
  only member is the developer.

**Automation.** The project's Automation settings send this account back to the backlog. The
global Automation page shows only an error. Its Jira administration menu is reduced to beta
features, Developer AI and global automation. **It cannot see or edit Automation rules.** On this
site, only the developer can change the rule and the token that "Carrying a Jira transition to
GitHub" puts in it.

**"Every user is an admin" on Free.** This does not hold for an invited user. The invitation
defaults to User, with Jira Administration at None, and the account ends up in no admin group.
The phrase probably refers to Free having no fine-grained permission administration. It does
not mean that every user gets administrator rights.

**What can still change on Free.**

- **Without a trial:** Atlassian Administration still lets the developer edit users,
  product roles and groups. Making this account a Jira **App admin**, or adding it to
  `jira-admins-aidlc-sandbox`, would give it Administer Jira, and with it Automation. This
  option was seen in the dialog, not exercised.
- **Only with a new trial:** project roles and the permission scheme stay frozen, as recorded in
  "Provision the Jira Cloud Free site". Giving a second person project admin on `AIDLC`, or
  narrowing what plain users can do (for example, allowing a transition only to a reviewer
  group), would need a new trial.
- **Effect on the gate:** every Jira user can transition every `AIDLC` issue. So the sandbox
  cannot restrict who approves to a role through permissions. Any restriction has to be a
  check by the product.

**Side effect in the browser.** Accepting the invitation in the developer's Chrome signed the
`aidlc-sandbox.atlassian.net` session into the new account. To act as the developer again on
the site, switch account from the avatar menu.

**Portability:** in the corporate environment, reviewers come from the company's identity
provider and get access through company groups. The permission scheme is real: who may
transition, comment or approve is set per project role, and Automation is limited to Jira and
project admins, who are other people. The product cannot assume that every user can transition
every issue, nor that the person who owns the Automation rule is the developer. Seats and plan
are not a constraint.
