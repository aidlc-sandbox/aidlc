# Gate loop walking skeleton

Map: [Release 1 map](../map.md)
Type: prototype
Status: open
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
