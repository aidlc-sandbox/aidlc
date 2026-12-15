# Probe what the documentation left open

Map: [Setup assistant map](../map.md)
Type: task
Status: open

## Question

Four facts the two research tickets could not read from documentation, each settled by a small
probe on the sandbox, at no cost. Nothing the probe creates is left behind.

1. **Does the Automation REST API answer on Jira Free?** With an administrator's unscoped
   personal token, read the rule `AIDLC Review decision to GitHub`, always with
   `redactSensitiveFields=true`. Record the shape of its "Send web request" component and of
   its trigger, the value that stands for the actor "Automation for Jira", and whether the
   hidden header comes back redacted. The dispatch token must never reach an output: if a
   response holds it in clear, say so and stop reading rules.
2. **Does the API write a hidden header?** Create a disabled copy of the rule with a dummy
   header value, read it back, then delete it.
3. **Does the App manifest flow accept a redirect to `localhost`?** From a script that serves
   the form and receives the redirect, register a throwaway App with no permission in
   `aidlc-sandbox`, exchange the code, then delete the App. Record what the person had to
   click.
4. **How many Automation steps does one decision cost?** Read the site's usage before and
   after one decision on a Review issue made for the test: the research says three, the pages
   say two.

The developer's part is three gestures: the unscoped token, the click that registers the App,
the reading of the usage page. The unscoped token is revoked when the probe ends.

See [What GitHub's API allows](01-what-githubs-api-allows.md) and
[What Jira's API allows](02-what-jiras-api-allows.md).
