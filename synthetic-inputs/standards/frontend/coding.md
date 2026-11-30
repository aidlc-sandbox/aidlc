# Frontend coding standard

- **Scope:** TypeScript, templates and styles of browser applications built with Angular.
- **Version:** 2.1
- **Status:** In force
- **Owner:** Frontend Platform
- **Related standards:** design system use (FDS), accessibility (FAC), security (SEC),
  delivery (DEL)

## Rules

### FCO-001 Framework version

Applications shall use Angular 19 and the Angular CLI build (`@angular/build:application`).
The Angular version is set by `app-template`; applications move to a new major version within
six months of its release.

### FCO-002 Starting point

A new application shall be created by copying `app-template` and renaming the project,
the prefix and the application title. The template's lint, test, i18n and design system
configuration shall be kept.

### FCO-003 Browser-only applications

Applications run entirely in the browser and call backend microservices over REST. Node.js
is used only as the build and test toolchain. Server-side rendering, a Node.js server or any
other server-side layer between the browser and the microservices shall not be added.

### FCO-004 Standalone components only

Components, directives and pipes shall be standalone. `NgModule` classes shall not be written;
routing and providers are configured with `provideRouter`, `provideHttpClient` and the other
`provide*` functions in `app.config.ts`. Features are loaded lazily with `loadComponent` or
`loadChildren` pointing to a routes file.

### FCO-005 Change detection and state

Components shall use `ChangeDetectionStrategy.OnPush`. Component state shall be held in
signals (`signal`, `computed`), inputs declared with `input()` and outputs with `output()`.
Observables are used for HTTP and event streams and converted with `toSignal` at the component
boundary. Manual `subscribe` in components shall not be used where `toSignal` or the `async`
pipe serves; where it is needed, it is ended with `takeUntilDestroyed`.

### FCO-006 Templates

Templates shall use the built-in control flow (`@if`, `@for` with `track`, `@switch`).
`*ngIf` and `*ngFor` shall not be used. Templates shall not call methods other than signal
reads; derived values are `computed` signals.

### FCO-007 Strict TypeScript

`tsconfig.json` shall enable `strict`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`
and `noImplicitReturns`, and the Angular compiler shall run with `strictTemplates`. The type
`any` shall not be used; `unknown` with narrowing is used instead. Non-null assertions (`!`)
should not be used.

### FCO-008 Folder structure

Code shall be organised by feature under `src/app/features/<feature>/`, each feature holding
its routes file, its pages (`pages/`), its components (`components/`) and its data access
(`data-access/`). Code shared by several features lives in `src/app/shared/`; application-wide
services (authentication, error handling, configuration) in `src/app/core/`. A feature shall
not import from another feature.

### FCO-009 File and selector naming

File names are kebab-case with a type suffix (`invoice-list.page.ts`,
`invoice-card.component.ts`, `payment.service.ts`). Component selectors use the application
prefix set in `app-template`; the prefix `ds-` is reserved for the design system.

### FCO-010 Typed HTTP clients

Calls to a backend shall go through a typed client per backend API, either generated from its
OpenAPI document or written by hand against it, in the feature's `data-access/` folder.
Request and response types shall match the contract; `HttpClient` shall not be called from
components. Problem details responses (INT-006) are mapped to a typed error and shown to the
user through the error handling of `core/`.

### FCO-011 Authentication in the browser

The access token is obtained and refreshed by the authentication service of `app-template`
and attached by its HTTP interceptor; applications shall not read or store tokens themselves
(SEC-011). Route guards hide pages the user's roles do not allow; the backend still enforces
every check (SEC-003).

### FCO-012 Unit tests and coverage

Unit tests shall use Jest with `jest-preset-angular` and Angular Testing Library where a
component is rendered. Every component, service and pipe with logic shall have a test file
next to it (`*.spec.ts`). Line coverage shall be at least 80 % on new and changed code, and the
test run fails below the threshold.

### FCO-013 Lint

Code shall pass ESLint with the `angular-eslint` configuration of `app-template`, with no
warnings, and the formatting check (Prettier). Rules shall not be disabled inline without a
comment giving the reason.

### FCO-014 Texts and internationalisation

User-visible texts shall not be hard-coded in templates or code; they are marked for
translation with Angular i18n (`i18n` attributes and `$localize`), with meaning and
description. The source locale is `en`; applications provide at least `en` and the locales
listed for them.

### FCO-015 Numbers, amounts and dates

Numbers, monetary amounts and dates shall be displayed with Angular's locale-aware pipes
(`number`, `currency` with the ISO code from the data, `date`) in the user's locale. Amounts
received from the backend shall not be recalculated in the browser; totals shown are those
returned by the backend. Dates entered by the user are sent as ISO 8601 dates (INT-005).

## Exceptions

A deviation is requested by an architecture decision in the repository (`docs/adr/`) that
names the rule and the reason, approved by Frontend Platform. No exception is granted for
FCO-003.
