# Accessibility standard

- **Scope:** accessibility of browser applications used by staff and customers.
- **Version:** 2.0
- **Status:** In force
- **Owner:** Digital Accessibility Office
- **Related standards:** frontend coding (FCO), design system use (FDS)

## Rules

### FAC-001 Conformance level

Applications shall conform to WCAG 2.2 at level AA. A new screen shall not be released with a
known level A or AA failure.

### FAC-002 Keyboard operation

Every function shall be operable with the keyboard alone, in a logical tab order that follows
the visual order. Positive `tabindex` values shall not be used. Keyboard traps are not allowed,
except inside an open dialog (FAC-004).

### FAC-003 Visible focus

The element that has focus shall always be visible, using the focus style of the design
system. Styles that remove the focus outline shall not be written.

### FAC-004 Focus management in dialogs

When a `ds-dialog` opens, focus shall move into it (to the first field, or to the safe action
of a confirmation, FDS-011); focus shall stay inside the dialog while it is open; `Escape`
shall close it unless it is processing; on closing, focus shall return to the element that
opened it.

### FAC-005 Focus after navigation

After a route change, focus shall move to the page title of `ds-page-layout`, and the document
title shall change to name the page (`<page> – <application>`).

### FAC-006 Labels on form fields

Every input shall have a programmatic label, provided by the label of `ds-form-field`.
Placeholders shall not replace labels. Mandatory fields are marked in the label text, and
error messages are associated with their field so that they are announced with it.

### FAC-007 Colour and contrast

Colour shall not be the only means of conveying information. Text contrast shall be at least
4.5:1 (3:1 for large text and for user interface components), which the design tokens
guarantee when used as intended; applications shall not combine foreground and background
tokens other than in the pairs the design system description documents.

### FAC-008 Tables

Data tables shall be built with `ds-table`, with a header cell for every column, a caption or
an accessible name, and sortable columns that announce their sort state. Tables shall not be
used for layout.

### FAC-009 Live regions for asynchronous results

Results that arrive without a page change (a saved form, a completed run, a loading error, a
count of search results) shall be announced through a polite live region (`aria-live="polite"`);
errors that block the user's task through an assertive one. Messages shall not disappear before
10 seconds.

### FAC-010 Headings and landmarks

Each page shall have one `h1` (the page title) and a heading structure without skipped levels.
The landmarks provided by `ds-page-layout` (header, navigation, main) shall not be duplicated.

### FAC-011 Text alternatives

Images and icons that convey information shall have a text alternative; decorative ones shall
be hidden from assistive technologies. Icon-only buttons shall have an accessible name.

### FAC-012 Resizing and reflow

Pages shall remain usable at 200 % zoom and at a viewport width of 320 CSS pixels without loss
of content; wide tables may scroll horizontally inside their container.

### FAC-013 Automated checks

Component and page tests shall run axe checks (`jest-axe`) on every rendered page and dialog
state, and the test fails on any violation at level A or AA. Automated checks do not replace
the manual keyboard and screen reader check made before the first release of a screen.

### FAC-014 Time limits and motion

Time limits shall be adjustable or at least 20 hours, except for the session limits set by the
identity provider, which warn the user 2 minutes before expiry. Animations shall respect
`prefers-reduced-motion`.

## Exceptions

A deviation is requested by an architecture decision in the repository (`docs/adr/`) that
names the rule, the screen, the affected users and the alternative offered, approved by the
Digital Accessibility Office. Exceptions are time-bound and listed in the application's
accessibility statement.
