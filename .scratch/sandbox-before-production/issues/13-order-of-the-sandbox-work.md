# Order of the sandbox work

Map: [Sandbox before production map](../map.md)
Type: grilling
Status: open
Blocked by: 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 14, 15, 16

## Question

In what order is the sandbox work built, and as which implementation tickets? Order the
decisions of this map together with the map's "Ready to hand off" items into tickets ready for
an agent, under one implementation feature directory, and say which Roadmap rows each one
moves to Taken up.

## Comments

- From [The preflight](15-the-preflight.md): its implementation ticket also revises the
  Roadmap's Early checks. Checks 2 and 7 and the parameter of 10 become Preflight checks, so
  the "Early checks as a procedure" item of the map's Ready to hand off covers only 1, 3, 4, 5,
  6, 8, 9 and 11. It also removes the provisioning App's Secrets write before the Preflight's
  proof.
- From [A service's build on `gh-aw`](16-a-services-build-on-gh-aw.md): one implementation
  ticket for the three fixes of the Java build in the generator, with its two proofs. It
  revises the Roadmap (the allow-list Blocker to Taken up with its two limits, Early check 3's
  text), the register of cuts and ADR-0012 (one line). The "Early checks as a procedure" item
  gains Early check 3's content: the opening question on where the runners run, the two probed
  routes, the cost until the company chooses and the line on the runner's listeners. The two
  reports in [Reports to `gh-aw-firewall`](../assets/16-reports-to-gh-aw-firewall.md) are the
  developer's to file and block nothing.
