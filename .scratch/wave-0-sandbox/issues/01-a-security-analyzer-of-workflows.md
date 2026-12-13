# 01: A security analyzer of workflows (`zizmor`)

**What to build:** the home repository's workflow `test` runs `zizmor` over every workflow and
action of the home repository, `.github/` and `product/` alike, generated `gh-aw` locks
included, and fails on a finding. The tool is pinned like the Product's other tools. Its
findings on today's workflows are triaged once, in this ticket. Each is either fixed, or
suppressed in the tool's configuration with a one-line reason that names the finding and why
it does not apply. No finding is left unexplained. It comes first so that every later ticket
of this feature changes workflows under the check. See the register of cuts' row "A security
analyzer of workflows (`zizmor`)"
([How the product itself is tested](../../release-1/issues/38-how-the-product-itself-is-tested.md))
and the map [Sandbox before production](../../sandbox-before-production/map.md), "Ready to hand
off".

**Takes up a Cut:** "A security analyzer of workflows (`zizmor`)". The Roadmap moves it from
the Blockers to build to Taken up, and the register of cuts marks it, in the same pull request.

**Blocked by:** none

**Status:** ready-for-agent

- [ ] `test` runs the pinned `zizmor` over every workflow and action, and a planted finding makes it fail
- [ ] Every finding on `main` is fixed or suppressed with its reason, recorded below
- [ ] The generated `gh-aw` locks pass, or their findings are suppressed at the source the generator owns, never by editing a lock
- [ ] Product documentation: the page on how the Product is tested names the check; the Roadmap and the register of cuts
