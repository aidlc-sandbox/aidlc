# Design system use standard

- **Scope:** how browser applications use the corporate design system: components, design
  tokens, page patterns and status display. The tokens and components themselves are
  described in the design system description.
- **Version:** 1.6
- **Status:** In force
- **Owner:** Design System Team
- **Related standards:** frontend coding (FCO), accessibility (FAC)

## Rules

### FDS-001 Design system components only

Application code shall build its user interface from the components of the design system,
whose selectors start with `ds-`: `ds-page-layout`, `ds-button`, `ds-form-field`, `ds-table`,
`ds-status-badge` and `ds-dialog`. Plain HTML elements may be used for text structure
(headings, paragraphs, lists) and inside the content areas the components provide.

### FDS-002 No direct use of Angular Material

The design system components are built on Angular Material, but application code shall not
import from `@angular/material` or `@angular/cdk`, use `mat-` elements or directives, or
override Material styles. Material's theme is set by the design system only.

### FDS-003 Design tokens only

Stylesheets and inline styles shall not contain hand-written colours (hex, `rgb()`, `hsl()`,
named colours), spacing values, font families, font sizes, font weights, border radii or
shadows. They shall use the design tokens, exposed as CSS custom properties prefixed `--ds-`
(for example `var(--ds-color-…)`, `var(--ds-space-…)`, `var(--ds-font-size-…)`). The only
literal values allowed are `0`, `100%`, `auto` and layout values such as `1fr`.

### FDS-004 Enforcement by lint

The lint configuration of `app-template` enforces FDS-002 and FDS-003: an ESLint rule rejects
imports of Angular Material and CDK and `mat-` selectors in templates, and a Stylelint rule
rejects literal colour, spacing and typography values in stylesheets. These rules shall not be
disabled, inline or in configuration.

### FDS-005 No local copies or wrappers

Applications shall not copy, fork or restyle a design system component. A component composed
of design system components for a feature's own needs is allowed, with the application prefix
(FCO-009), provided it adds behaviour and not a new visual style.

### FDS-006 Requesting a new component or variant

When no component or variant fits a need, the team shall raise a request with the Design
System Team describing the use case, the screens concerned and the states needed. Until the
request is decided, the screen uses the nearest existing component. Answers are given within
10 working days.

### FDS-007 Page layout

Every routed page shall use `ds-page-layout` as its root, with the page title in the layout's
title slot, actions in its actions slot, and no own header, navigation or footer. One page has
one primary action at most.

### FDS-008 List and detail pattern

Collections shall be shown on a list page with a `ds-table` (sortable columns, paging for more
than 50 rows, filters above the table) and each row opening a detail page by its identifier in
the route (`/<feature>/<id>`). Detail pages show read-only data first and actions in the page
actions slot.

### FDS-009 Form pattern

Every input shall be placed in a `ds-form-field` with a visible label. Validation messages
appear under the field after the user leaves it or submits. The primary button submits;
"Cancel" is a secondary button and returns to the previous page without saving. Errors from
the backend that concern a field are shown on that field; others at the top of the form.

### FDS-010 Buttons

`ds-button` shall be used with its `primary`, `secondary` or `danger` variant. The `danger`
variant is reserved for irreversible or destructive actions. Button labels are verbs stating
the action ("Approve invoice"), not "OK" or "Yes".

### FDS-011 Confirmation of irreversible actions

An action that cannot be undone, or that releases data to another system, shall ask for
confirmation in a `ds-dialog` stating what will happen and to which items, with the action
verb on the confirm button and "Cancel" as the default focus. The action is sent to the backend
only after confirmation.

### FDS-012 Status badges

The state of a business object (for example draft, pending approval, completed, failed) shall
be shown with `ds-status-badge`, using the variant the design system description assigns to
the kind of state (neutral, in progress, success, warning, error). The state name shall always
be shown as text; colour alone shall not convey it (FAC-007).

### FDS-013 Feedback after an action

The outcome of an action shall be shown on the page that started it: a success message after
the backend confirms, an error message with the problem details title otherwise. Long-running
operations show a progress state on the page and do not block the whole screen.

## Exceptions

A deviation is requested by an architecture decision in the repository (`docs/adr/`) that
names the rule, the screen and the reason, reviewed by the Design System Team. No exception is
granted for FDS-002 or FDS-003; a missing token or component is handled under FDS-006.
