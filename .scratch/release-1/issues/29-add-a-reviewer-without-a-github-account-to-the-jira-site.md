# Add a reviewer without a GitHub account to the Jira site

Map: [Release 1 map](../map.md)
Type: task
Status: open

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
