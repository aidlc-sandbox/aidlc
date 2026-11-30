# Gate loop walking skeleton

Map: [Release 1 map](../map.md)
Type: prototype
Status: claimed
Blocked by: 02, 05

## Question

What does the smallest working gate loop look and feel like in the sandbox, and do the
unverified GitHub mechanics hold?

Build a throwaway loop with one dummy stage: a manual start makes Claude Code propose a dummy
artifact as a pull request under the App identity; a review comment triggers a revision; a
code-owner approval and merge start a second dummy stage. Use it to answer: does one approval
by the developer satisfy code owners for several teams; can the required-reviewers rule tell
roles apart when one person holds them all; do App-authored pull requests and merges trigger
the next run; how does the revision round behave; what a run costs in time and subscription
usage; what happens when the usage limit is hit.

Also run checks F2–F4 of the provisioning checklist in "Safe agent triggering in a public
repository": that `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` hides `CLAUDE_CODE_OAUTH_TOKEN` from the
agent's shell, the second-person tests of comments, fork pull requests and the interaction
limit, and the Actions policy insights if a policy exists. The sandbox identities and secret
names are in "Provision the GitHub sandbox".

## Comments

**2026-11-30, from "Agent runtime portability".**

- Build the loop with the portable pattern from the start: Claude Code runs with a prompt and leaves its changes in the working tree with a pull request body file; later workflow steps commit and open the pull request as the App. A revision is a fresh run, never a resumed session.
- Give the agent a view without the dev tooling: no `.claude/`, no root `CLAUDE.md`, no `.scratch/`. Check that the dummy agent really does not see the Pocock skills.
- Measure the duration of each stage run; anything above 20 minutes is a portability note for `gh-aw`.
