<sub>PROTOTYPE · the "Work item stopped" comment, here after a failed Revision.</sub>

### Work item stopped

**The Revision asked by @fabio-vitali did not finish:** it ran out of time after 60 minutes ([run]({{RUN}}), product `{{PRODUCT_SHORT}}`). The branch is as it was before; the Agent will not start again on its own.

What a person can do, on GitHub:

1. **Try again:** re-run the failed jobs of [the run]({{RUN}}). Useful if the cause looks temporary.
2. **Finish it by hand:** push commits to `{{BRANCH}}`, then a Tech Lead approves. The Work item then has no first-pass approval.
3. **Start over:** close this pull request, delete the branch `{{BRANCH}}` and dispatch the stub. The Agent proposes again from nothing.

A review starts nothing more on this pull request until one of these is done.
