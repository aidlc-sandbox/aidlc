# 56: Devkit frontend: `app-template` with design system and static kit

**What to build:** the frontend half of the Devkit, in the Reference repository. A model Angular 19 application `app-template` with the design system as thin `ds-` wrappers over Angular Material, ESLint and Stylelint design-system rules, Prettier, Jest at 80 % whole-module line coverage, `jest-axe` accessibility tests, a typed client generated from a Contract copy tested with `HttpTestingController`, and the static kit (stylesheet and script) that draws the `ds-` tags in HTML mocks, light theme at 1280 pixels. A rename script turns it into a named application. See the spec, sections "Code stage quality bar" and "Artifacts, identifiers and formats" (Design proposal). Prior art: `prototype/design-proposal-form` (static kit).

**Blocked by:** 43

**Status:** ready-for-agent

- [ ] The template's build, lint, Stylelint, Prettier and Jest (with the 80 % threshold and `jest-axe`) pass, and fail on a raw Material tag outside the wrappers
- [ ] The static kit renders a mock using only `ds-` tags in headless Chrome
- [ ] The rename script produces a buildable application from a Target identifier
- [ ] Devkit index rows for the scaffolder and the static kit; the index CI check is green; a new tag is pushed and `sandbox.yaml` pins it
