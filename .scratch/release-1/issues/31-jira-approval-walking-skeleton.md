# Jira approval walking skeleton

Map: [Release 1 map](../map.md)
Type: prototype
Status: open
Blocked by: 29, 30

## Question

Does the smallest approval from Jira work end to end in the sandbox, and do the unverified
mechanics on both sides hold?

Build a throwaway loop around one dummy pull request in a scratch repository of
`aidlc-sandbox`:

- its merge is blocked by whatever "Gate with Jira approvals" chose to stand for the approval;
- one Jira issue in `AIDLC` stands for it, with an approve and a reject transition;
- the transport of "Carrying a Jira transition to GitHub" sends each transition to GitHub;
- a workflow reads the issue again from Jira and records the result on the pull request.

The second account of "Add a reviewer without a GitHub account to the Jira site" makes the
transitions. Use the loop to answer:

- whether an approval makes the pull request mergeable, and whether the merge then starts the
  next work, as a merge after a code-owner review does;
- whether a rejection with a comment starts a Revision that receives the comment;
- what the issue's changelog says about who made the transition and when, and whether the
  workflow can tell the second account from the developer;
- what happens to a recorded approval when a commit is pushed after it;
- how many Automation steps one transition consumes and what remains of the month's
  allowance on Free;
- the time from the transition to the result on the pull request;
- what happens when the web request fails, and what the reviewer sees in Jira then;
- where the GitHub credential sits in Jira and who on the site can read it.

Check that no setting touched along the way started a paid trial. The loop is thrown away
when the ticket closes: the answer keeps the findings and a pointer to an archived branch.

## Comments

**2026-12-05, from the scope redraw.**

- This follows "Gate loop walking skeleton", "gh-aw spike" and "Cross-repository gate loop":
  a rough loop that runs for real before the design is settled.
- The Jira token lives only in the home repository's `jira` environment, which admits only
  `main` ("Jira mirror"). A scratch repository needs its own arrangement for the test; say
  what was done and undo it afterwards.
- The scoped token cannot read or change configuration, which needs
  `manage:jira-configuration` ("Provision the Jira Cloud Free site"). Workflow statuses and
  the Automation rule are set up in the browser.
