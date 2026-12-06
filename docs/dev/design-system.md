# SubtleForms admin design system: rules, component map and phases

Status: approved 6 Dec 2026.

## Owner decisions (do not reopen)

- One source of truth: the Free kit at `resources/admin/ui`, shared on `window.SubtleFormsExtend.ui`. Pro and every extension use it. WordPress components are wrapped by the kit, never used raw in add-on screens (lint rule `tools/eslint/addon-ui.js`).
- Font: WordPress admin font stack (`--sf-font-sans`, already in `_theme.scss`). No webfonts. Inter is for the mockups only.
- Accent: follows the WordPress admin colour scheme (--wp-admin-theme-color), fallback #3a58df. Tints, hover and active are derived from it, never hardcoded. Exception: on the Light, Midnight, Ocean and Sunrise schemes, whose accent fails 4.5:1 against white, SubtleForms screens use the same hue darkened to pass (#311, values in `_theme.scss`).
- Releases: build components together with the first screen that needs them. The Free Settings redesign ships as one release when every Free tab is done, not tab by tab.
- Design reference: the canvas https://claude.ai/artifact/PxXUsjN91PoUpZryzztLUg (durable copy `~/wordpress.org/qa/dist/ds-inventory/design-canvas/`). The exact strings come from `screens-free.md` and `screens-pro.md` in `~/wordpress.org/qa/dist/ds-inventory/`.

## Rules every phase follows

1. No component without a consumer in the same set of PRs.
2. Every new or changed component gets a section on the kit gallery page and a Playwright screenshot baseline.
3. Every phase brief names the states the canvas does not draw: loading, error, empty, 390 px, RTL, keyboard focus, long strings (German), high zoom.
4. Settings screens are checked on staging in the owner's real browser (password managers) before release.
5. Pro and extensions feature-detect a kit component and fall back, so an older Free does not break them.
6. Each feature change gets a "Website:" issue on board 4.

## Tokens (Phase 0)

Already in `resources/admin/styles/_theme.scss` as `--sf-*`: neutrals, success, warning, danger, spacing 4 to 48, radius, type scale, font stacks, control heights.

Changes in Phase 0:
- `--sf-brand`: keeps following `var(--wp-admin-theme-color)`, fallback `#3a58df`. Keep `--sf-brand-override` as the single switch. Hover, active and tints stay derived from it.
- Radius: controls 6 px (`--sf-radius-control` is 2 px today), cards 10 px, page panel 12 px.
- Card border `#e2e4e7`, control border `#c3c4c7`, page background `#f0f0f1`, muted text `#50575e`, as on the canvas.
- Focus ring: 2 px accent outline with a 2 px gap on every interactive element, set once in `_accessibility.scss`. It is an outline, not a shadow, so it shows in Windows high contrast mode. `--sf-focus-ring` is the shadow version for places where an outline would be clipped.

## Component map

Status: **Kit** = exists in Free kit today, **Kit+** = exists, needs restyle or new props, **Wrap** = new kit wrapper around a WordPress component, **New** = our own component. Phase = first phase that needs it.

### Inputs
| Component | Status | Phase | Notes |
| --- | --- | --- | --- |
| Button (primary, secondary, tertiary, danger), button with icon | Kit+ | 1 | `controls/Button`. Danger outline for Danger zone |
| Icon button | Kit | 1 | `controls/IconButton` |
| Split button | New | 3 | Forms list, New form |
| Link | Kit | 1 | Plain `a` with token styles |
| Text, number, textarea, select, combobox | Kit+ | 1 | `controls/*`, 6 px radius, field anatomy |
| Field anatomy (label, help, error, required) | New | 1 | `Field` wrapper used by every control |
| Checkbox, radio, checkbox group | Kit+ | 1 | `controls/CheckboxControl`, `RadioControl` |
| Radio cards | New | 1 | Payments checkout choice, New form |
| Segmented choice | New | 1 | Test or Live mode, view layouts |
| Switch | Kit+ | 1 | `controls/ToggleControl` |
| Switch row (label, help, switch on the right) | New | 1 | The main Settings row |
| Secret field (saved, Replace, Add, opens on click) | New | 1 | #291 |
| Copy field | New | 1 | Webhook address, shortcode |
| Tags and chips | Kit+ | 1 | `TokenSelect`; read-only chip variant |
| Colour picker, date and time picker | Kit | 1 | `controls/*` |
| File upload drop zone | New | 1 | Tools import |

### Layout and navigation
| Component | Status | Phase | Notes |
| --- | --- | --- | --- |
| Page panel and page header | Kit+ | 1 | `SettingsPage` shell, sticky header from 2.16.0 |
| Settings side nav with groups | Kit+ | 1 | In `SettingsPage.jsx`; extract |
| Card with heading and actions | Kit+ | 1 | `PanelSection`; becomes `Card` |
| Field grid (2 columns, 1 on phones) | New | 1 | |
| Collapsible Advanced card | New | 1 | Drawn closed with chevron |
| Danger zone card | New | 1 | Red outline buttons, confirm first |
| Sub-page header and breadcrumb | New | 1 | #292 (Payments, Stripe, integration detail) |
| Setup steps card | New | 2 | #292 gateway layout |
| Tabs | Wrap | 1 | Logs filters, Tools, Reports |
| Accordion | Wrap | 1 | Integrations list |
| Dropdown menu, tooltip, popover | Wrap | 1 | Row actions, view menu |
| Stepper | New | 3 | New form wizard |
| Pagination | New | 1 | Logs |
| App top bar | Kit+ | 3 | Existing app header |
| Bulk action bar, filter bar with chips | New | 3 | Forms, Submissions, Reports |

### Feedback and data
| Component | Status | Phase | Notes |
| --- | --- | --- | --- |
| Notices, snackbar | Kit | 1 | `useNotices` (2.16.0) |
| Save bar and unsaved-changes guard | Kit | 1 | `useSettingsSave` (2.16.0) |
| Modal (sizes), confirm dialog | Kit | 1 | `modals/*` (2.16.0) |
| Loading: spinner, skeleton | Kit | 1 | `loading/*` |
| Empty state | Kit+ | 1 | `loading/EmptyState` |
| Error state | Kit | 1 | `ErrorState` |
| Status badge (dot plus label, 5 tones, fixed width rules) | New | 1 | #292; Logs level badges stay narrow |
| Data table (toolbar, sort, row actions) | New | 1 | Logs first, then Forms and Submissions |
| Key and value list | New | 1 | Logs detail, entry side panel |
| Code block | Kit+ | 1 | Logs payloads |
| Service tile and connection status line | New | 1 | Integrations, License |
| Progress bar | Wrap | 1 | Tools import and export |
| Avatar and relative time | New | 3 | Submissions |
| Stat card | New | 3 | Dashboard, Reports |
| Charts (line, bar, funnel) | New | 5 | Reports; one small SVG chart module, no chart library unless the owner agrees |
| Rating prompt card | Kit | done | `ReviewPrompt` (2.16.0) |

## Phases

| Phase | Scope | Ships in |
| --- | --- | --- |
| 0 | Tokens above, this document in the repo, kit gallery page (dev only), Playwright screenshot baselines | Lands on main, no visible change except the blue and radius |
| 1 | Free Settings: Phase 1 components, then each tab: General, Display, Email, Security and privacy, Integrations (polish existing style), Logs, Tools (polish existing style) | One Free release |
| 2 | Pro and extension settings: Payments (pro#172), License, PDF, Maps, Donations, then PayPal, Donations and Sheets adopt | Pro release after Free |
| 3 | App screens: Dashboard, Forms list, New form, Submissions, entry view | Free, then Pro |
| 4 | Builder and form settings | Free |
| 5 | Reports: widget contract #295 first, then saved views #294 | Free, Pro, extensions |
