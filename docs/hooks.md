# Hooks for add-ons

This page lists the hooks an add-on such as SubtleForms Pro uses to add field types, computed values and its own steps around a submission. Everything the free plugin ships works without any of them, and none of them carries a feature of its own.

## Field types (PHP)

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/fields/register` | action `( FieldRegistry $registry )` | Register a `FieldDefinition`. Fires before the free types are added, so an add-on can also replace one. The registry is the only source of truth for which field types exist: a saved form that uses a type nothing registers (for example because the add-on that provided it is not active) is kept as saved, its unknown fields are left out of the live form, and the form is not shown to visitors ("This form is not available right now.") until a plugin registers the type again. The builder names such fields in a note. Settings stored in the schema do not change this. |
| `subtleforms/fields/validate_value` | filter `( ?string $error, string $type, mixed $value, array $field )` | Return an error message for a bad value of your type, or null. |
| `subtleforms/fields/non_input_types` | filter `( string[] $types )` | Types that never collect an answer, so they cannot be required. |
| `subtleforms/fields/no_answer_types` | filter `( string[] $types )` | Add-on types that show something but hold no answer. Entries, emails, webhooks, merge tags, logic rules and the "has an input field" check leave them out. Since 2.7.2. |
| `subtleforms/public_schema` | filter `( array $schema, int $formId )` | The schema sent to the browser to render a form. |

Field definitions an add-on registers may set these `meta` keys, which the builder reads (sent as `subtleformsAdmin.fieldTypeFlags`): `noMessages` (no required or error messages), `logicOnly` (shown or hidden by logic, takes no answer), `notInRepeater` (cannot go inside a Repeater), `logicHelp` (the intro of the Logic tab). Name a library section with `registerFieldCategory` (JavaScript).

## Computed values (PHP)

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/submission/computed_values` | filter `( array $payload, array $schema )` | Work out computed fields (Pro Calculation) from the submitted values, or drop values your display-only types never take. Runs before conditional logic, validation and storage. Use `PublicSubmitApi::COMPUTE_ERROR` for a value that cannot be worked out; it is never stored. |

## Answers on screen, in emails and exports (PHP)

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/format/answer` | filter `( ?string $text, mixed $value, array $field, array $context )` | Format an answer of your field type. Return a string, or null to let the plugin format it. Since 2.7.2. |
| `subtleforms/format/items` | filter `( ?array $items, array $value, array $field, array $context )` | Format a list answer of your field type, one string per item. Since 2.7.2. |
| `subtleforms/merge_tags/value` | filter `( ?string $custom, string $key, string $part, mixed $value, array $context )` | Compute the value of a field merge tag. `$part` is the text after the second colon of `{field:key:part}`, or `''` for `{field:key}`. Return a string to use it (escaped like any other value in HTML mail), or null to let the plugin resolve the tag. `{field:key:part}` itself returns the scalar at `$part` of an array answer, and `''` when there is none. For a Name or Address answer `part` may also be a part name: the literal key is read first, then the answer key of the part with that name, including parts an add-on added. Address parts: `street` (`street_address`), `street2` (`street_address_2`), `city`, `state`, `postal` (`postal_code`), `country`. Name parts: `first_name`, `middle_name`, `last_name`, `suffix`. Example: `{field:address:postal}` and `{field:address:postal_code}` both give the postal code. Since 2.9.0. |
| `subtleforms/format/context` | filter `( array $context, mixed $schema, ?array $submission )` | Add what your formatter needs to the display context. `$context['submission_id']` is set when the answers are one entry's. Since 2.7.2. |

## Webhook data (PHP)

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/webhooks/payload_groups` | filter `( array $groups, array $schema )` | Extra groups of the "selected" payload: group name to keys. Each key starts with the group name and an underscore and is sent under the group without that prefix. Since 2.7.2. |
| `subtleforms/webhooks/entry_values` | filter `( array $values, ?SubmissionContext $context, array $schema )` | Values for those keys (also the `{{entry:key}}` tags). A null context means the sample in the builder. Since 2.7.2. |

## Field types (JavaScript)

Add-on scripts call these on `window.SubtleFormsExtend`. Load your script after the `subtleforms-frontend` (or admin) script.

| Function | Use |
| --- | --- |
| `registerFieldType( type, { component, input, isAnswerable, validate } )` | The live form renderer for your type. `isAnswerable( config )` returns false when a field has nothing to show. `validate( value, config )` returns an error message for a non-empty answer, or null. |
| `registerFormWrapper( id, Component )` | Wrap every public form. `Component` gets `{ form, children }` and renders `children`. `form`: `formId`, `preview`, `schema`, `fields`, `values`, `hidden`, `hiddenNodes` (the field objects logic hides, including fields without a key), `submitCount`, `onBeforeSubmit( fn )` (fn gets `{ payload, formId, restUrl, nonce }`, may change `payload`, and returns `{ stop: true, message }` to stop the submit; returns an unregister function) and `setSubmitLabel( label )`. Since 2.7.2. |
| `registerChoiceType( type, { multiple( field ), attributes, bulkHelp } )` | Give your type the builder's options editor, with extra inputs on each option (`attributes`: `{ key, label, inputType, placeholder, step, min, defaultValue }`). Since 2.7.2. |
| `registerFieldIcon( type, Component )` | The builder icon of your type. Since 2.7.2. |
| `registerFieldCategory( key, label )` | The name of a field library section your types use. Since 2.7.2. |
| `registerPayloadGroup( id, { title, keys: [ { key, label, sample } ], appliesTo( fields ) } )` | An extra group in the Webhook action's "selected" data (see the PHP filters above). Since 2.7.2. |
| `registerValueComputer( fn )` | `fn( fields, values )` returns the values with computed fields filled in, or the same object when nothing changed. Runs whenever an answer changes. |
| `registerCanvasPreview( type, Component )` | The builder canvas preview. |
| `registerInspectorControl( type, Component )` | A builder settings control for a PHP `inspectorControls` type (for example `formula`). |

## Settings tabs (JavaScript)

The Settings screen lists its own tabs, ending with Tools. Add-ons register a tab on `window.SubtleFormsExtend` from a script that loads after the `subtleforms-admin` script on SubtleForms admin pages:

```js
window.SubtleFormsExtend.registerSettingsTab( 'example', {
	component: ExampleSettings, // takes no props
	title: 'Example', // required
	description: '...', // optional
	group: 'site', // optional: after Tools instead of the Add-ons group
	order: 10, // optional, default last
	icon: ExampleIcon, // optional component, default a puzzle piece
} );
```

A `[a-z0-9-]+` name with a title adds a tab to the Add-ons group, or with `group: 'site'` to the site group after Tools. A tab without a title is not listed.

`window.SubtleFormsExtend.getSettingsTab( name )` returns the definition registered under a name, or `null`. An add-on uses it to see whether another script already registered a tab before registering its own. The Settings screen lists tabs through the same registry.

The tab opens at `admin.php?page=subtleforms-settings#tab=<name>`. A tab that does not call `ui.useSettingsSave` (below) looks after its own data and saving, so Settings shows no Save button or save bar for it. Tools is part of Settings now: `admin.php?page=subtleforms-tools` redirects to `#tab=tools`. The activity, webhook and API logs have their own tab, Logs, between Integrations and Tools: `admin.php?page=subtleforms-tools&section=activity` and `#tab=tools&section=api` (also `webhooks`) open the same section of `#tab=logs`. Tools has two sections, Transfer and Migrate, kept in the address as `#tab=tools&section=transfer` and `#tab=tools&section=migrate`; an add-on adds more in the `settings.tools` slot.

### Section panel and section header (JavaScript)

`SectionPanel` is a card with a list of sections on the left, each with a status dot, and the chosen section on the right. Free's own Settings screens no longer use it: Integrations shows a hub of tiles and opens each connection on its own screen, and Logs and Tools use a row of tabs (see `SectionTabs` below). The section panel stays supported for add-ons. Since 2.7.5 `window.SubtleFormsExtend` carries both pieces, so an add-on can draw a screen of its own the same way (check `typeof SubtleFormsExtend.SectionPanel === 'function'` first; the extension level stays 3).

```js
const { SectionPanel, SectionHeader } = window.SubtleFormsExtend;

<SectionPanel
	sections={ [
		{ id: 'one', label: 'One', status: 'on', order: 10, render: () => <>
			<SectionHeader title="One" description="What it does." actions={ <Badge /> } />
			<Body />
		</> },
	] }
	urlParam="section"
/>
```

`SectionPanel` props: `sections` (`{ id, label, status: 'on' | 'off' | 'warn' | null, order, render() }`), `current` (leave out to follow the address), `onChange( id )`, `urlParam` (the address parameter that keeps the choice, default `section`), `keepParams` (parameters kept when another section is chosen, default `['tab']`) and `label`. `SectionHeader` props: `title`, `description` (one line, no icon) and `actions` (an optional node on the right). A section's header is its title and one line; put detail in a help text under the control it explains, not above the content.

`window.SubtleFormsExtend.SectionTabs` draws the same sections as a row of tabs with one panel under it (check `typeof SubtleFormsExtend.SectionTabs === 'function'` first). Props: `items` (the shape `SectionPanel` takes for `sections`; `content` may replace `render()`), `value` and `onChange( id )`, `urlParam` and `keepParams` (read and written like `SectionPanel`, so old links keep working), `label` and `className`. It is a WAI-ARIA tab list: arrow keys, Home and End move between tabs. The tab row scrolls sideways on a narrow screen and never shows a vertical scrollbar.

#### Log sections (`settings.logs`)

Settings draws one card per section: the header holds your `title` and `description`, and your `component` renders the body. Do not draw a border, card or panel of your own inside it.

- Default: the body has the normal card padding (24px), for forms and text.
- `flush: true` on the slot item: the body runs edge to edge, like Free's tables. Use it when the body is `FilterBar` plus a table.

```js
const { FilterBar, DataTable } = window.SubtleFormsExtend.ui;

registerSlotItem( 'settings.logs', 'integrations', {
	label: 'Integrations', title: 'Integration deliveries', description: 'What was sent to your CRM and email services.',
	order: 10, flush: true,
	component: () => <>
		<FilterBar filters={ [ { id: 'status', label: 'Status', value, options: [ { label: 'Any status', value: '' } ], onChange } ] } />
		<DataTable caption="Integrations" columns={ columns } rows={ rows } loading={ isLoading } onRowClick={ open } />
	</>,
} );
```

`ui.FilterBar` (also `window.SubtleFormsExtend.FilterBar`, since 2.16.0) props: `filters` (`{ id, label, value, options: [{ label, value }], onChange( value ) }`, drawn as inline label and select pairs, labels visible and tied to the select), `children` (extra controls after the selects) and `className`. It has its own 12px 24px padding and a bottom rule, so use it in a `flush` section. `ui.DataTable` props: `columns` (`{ key, label, width, render( row ), align }`), `rows`, `rowKey`, `loading` (skeleton rows, never a spinner), `empty`, `onRowClick`, `caption`.

Loading: use skeletons (`ui.DataTable` `loading`), never a circular spinner. A button that runs an action shows busy text and is disabled.

`window.SubtleFormsExtend.registerAdminPage( slug, { component, title, description } )` draws a submenu page an add-on added through `subtleforms/admin_menu` inside the SubtleForms frame (top bar, page header and stage). The menu callback prints `<div class="wrap subtleforms-admin"><div id="subtleforms-admin-app" data-page="addon"></div></div>` and the slug is the menu slug, which must start with `subtleforms-`. Print that mount point only when `apply_filters( 'subtleforms/admin_pages_supported', false )` is true; with an older SubtleForms the filter stays false, and the add-on draws its own mount point. The component takes no props.

`window.SubtleFormsExtend.registerSettingsRedirect( from, to )` sends an old Settings address to a new one before Settings picks a tab, for example `registerSettingsRedirect( { tab: 'ecommerce' }, { tab: 'extensions', ext: 'woocommerce' } )`. Every key of `from` must match (a string or an array of accepted strings); the other parameters of the old address are kept.

## Page header, menu order and screens (2.7.5)

### Page header (JavaScript)

Every Free admin page draws `PageHeader` (class `sf-page-header`): the title (20px) with an optional chip, the actions on the right, an optional one-line description and a bottom border. `window.SubtleFormsExtend` exports it so add-on pages look the same. Check `typeof SubtleFormsExtend.PageHeader === 'function'` and fall back to your own markup on older plugins.

```jsx
const { PageHeader, DataTable, RowActions } = window.SubtleFormsExtend;

<PageHeader
  title="Orders"
  description="Payments received through your forms."
  meta={<span className="sf-chip">12</span>}
  actions={<Button variant="secondary" href="...">Payments settings</Button>}
/>
```

Props: `title`, `description`, `actions`, `meta` (after the title), `breadcrumb` (above it). Put the primary action rightmost and give it `variant="primary"`; keep it to one primary per page. Add-on pages drawn with `registerAdminPage` sit inside the frame that already shows the header, so they put their buttons in it with `<PageHeaderActions>...</PageHeaderActions>` (it renders into the header's actions area, or inline where there is no header). Below 600px the header stacks and the actions wrap.

`DataTable` is the table All Forms uses (a memoized component, so check `SubtleFormsExtend.DataTable` exists rather than its `typeof`; columns, sorting, selection, pagination, empty state, cards on phones). `RowActions` renders `[{ key, label, icon, onClick, href, external, isDestructive, inMenu, hidden, disabled }]` as the hover and focus row actions of that table (always visible on touch).

### Menu order (PHP)

The SubtleForms submenu is: Dashboard, All Forms, Add New, Submissions, Reports, then whatever add-ons add, then Settings, then the upgrade item. Add-ons register on `subtleforms/admin_menu` (`do_action( 'subtleforms/admin_menu', $caps )`), which runs after Reports and before Settings; Settings and the upgrade item are moved to the end again at `admin_menu` priority 99, so an add-on that hooks `admin_menu` itself still lands before them.

| Filter | Use |
| --- | --- |
| `subtleforms/admin/upgrade_menu_item` | `true` shows the upgrade item (page `subtleforms-upgrade`) after Settings. Default: shown when no add-on is active. An add-on returns `false`. |
| `subtleforms/dashboard/data` | Filter the array the `/subtleforms/v1/dashboard` call returns (stats, trend, recent entries, top forms, attention, checklist). |
| `subtleforms/reports/data` | Filter the array the `/subtleforms/v1/reports` call builds (range, series, totals, breakdown, field summary). |

### Dashboard and Reports slots (JavaScript)

| Slot | Where | Item props |
| --- | --- | --- |
| `dashboard.tiles` | After the four stat tiles. | `data` (the dashboard payload) |
| `dashboard.widgets` | Between the chart row and "Recent entries". | `data`, `forms` |
| `dashboard.panels` | Same place, for panels that need only the recent forms. | `forms` |
| `dashboard.attention` | Inside "Needs attention" (pending payments). Render an `<li>`, or `null`. | `data` |
| `dashboard.top_forms.column` | An extra column in "Top forms" (conversion). Register `{ id, header, component }`; the component gets `form` (`id`, `title`, `entries`). | `form` |
| `reports.series` | A panel under the chart for extra series (views, conversion). | `report`, `range`, `formId` |
| `reports.breakdown.column` | An extra column in "By form", before the trend. Register `{ id, header, component }`; the component gets `form` (a row of the breakdown) and `range` (`from`, `to`). | `form`, `range` |
| `reports.panels` | Extra panels under the breakdown. | `forms` |

### Submissions links

The Submissions screen reads `?tab=unread` (the Unread tab; `?unread=1` from older links opens it too) and `?range=today|7days|30days|3months` from the address, so dashboard tiles and the admin bar can link to a filtered list. The ranges count calendar days of the site timezone, from local midnight: `7days` is today and the six days before it, the same seven days as the Dashboard tile and the WP dashboard widget. The `/submissions` list and export take `range` for this; `after` (a date, from midnight UTC) still works.

### Submissions list (2.13.0)

Add-ons can add a badge or a column to each entry in the Submissions list. Nothing is hidden: every entry stays in the list.

**PHP:** `apply_filters( 'subtleforms/submissions/list_items', array $items, WP_REST_Request $request )`. It runs once per list request, on the whole page of items, so an add-on can run one query for all the ids. Put your data under `$item['addons']['<addon-slug>']`. Every item carries an `addons` map (an empty one is sent as `{}`). Return the same items in the same order. If the filter returns something that is not an array, changes the number of items or any item's `id`, the original items are used. The single entry route does not run this filter (the entry screen has `submission.panels`).

| Slot | Where | Item props |
| --- | --- | --- |
| `submissions.row.badges` | Inline after the entry's title in each row (the Form cell, or the entry cell when the Form column is off) and in the compact two-line row | `{ submission }` (the list item, with `addons`) |
| `submissions.columns` | A column after Status. Register `{ component, order, title }`; `title` is the header and the name in the View picker. The column is shown unless the person unticks it. The column key is `ext:<id>` | `{ submission }` |

A throwing item is dropped; the rest of the row renders. To feature-detect, check that `getSlotItems` exists or that the row has `addons`.

```js
window.SubtleFormsExtend.registerSlotItem( 'submissions.row.badges', 'my-addon', {
	component: ( { submission } ) => {
		const data = submission.addons[ 'subtleforms-pro' ];
		return data && data.paid ? <span className="sf-pill">{ data.label }</span> : null;
	},
} );
```

### The published form (JavaScript, 2.14.0)

Add-ons can follow a form on the page, prefill it and add buttons to it. Feature-detect with `ExtensionPoints::has( 'form_listeners' )` (PHP) or `typeof SubtleFormsExtend.registerFormListener === 'function'` (browser). The level stays 3. With no add-on registered nothing runs: no timer, no request.

| Function | Use |
| --- | --- |
| `registerFormListener( id, { onChange, onSubmitted } )` | `onChange( { formId, instanceId, values, step, stepCount, reason } )` runs 1500 ms after the last change to an answer or the step (not for the form as first drawn). `reason` is `'change'` (an answer changed), `'step'` (the step changed) or `'pagehide'`: the visitor left (`pagehide`, or the tab became hidden) within the 1500 ms, so the last change is handed over at once, synchronously, and an add-on can send it with `navigator.sendBeacon`. `values` has no password, file, signature, payment or captcha answers (the same rule the form draft uses). `onSubmitted( { formId, instanceId, entryId } )` runs when the server accepted the entry, also when the visitor is then sent to another page. Both run for the one-question-at-a-time layout too (`step` is the question). Not run in the builder preview. A throwing listener is ignored. |
| `registerFormInitializer( id, async ( { formId, instanceId, url } ) => ( { values, step, message } \| null ) )` | Runs before the form is first drawn. Each initializer has 4 seconds; one that fails or is late counts as `null`. The first non-null result in registration order is used: `values` fill only fields the form has and that are not sensitive, `step` (a whole number) moves a multi-step form when that step exists, and `message` (plain text) shows as a polite notice above the form. The one-question-at-a-time layout ignores initializers. |

Slot `form.actions` (`registerSlotItem( 'form.actions', id, { component, order } )`): the item is drawn between the Previous button and the Submit or Next button, so the primary button stays last. Use it for inline buttons only. Props: `{ formId, instanceId, getValues(), step, stepCount, setNotice( text ), buttonClass, primaryButtonClass }`. `getValues()` returns the answers without sensitive fields. `stepCount` is 1 for a form without steps. A throwing item is dropped; the form stays. Classic (non-JS) forms and the one-question-at-a-time layout show no items.

Put buttons in `form.actions` and anything else (notices, panels, inputs) in `form.actions.after`.

Slot `form.actions.after` (`registerSlotItem( 'form.actions.after', id, { component, order } )`): a full-width block directly below the row of buttons, outside it, so a notice or panel does not squeeze Previous and Submit. Props are those of `form.actions`, plus `inputClass` (the class Free uses on text inputs). Same rules: a throwing item is dropped, no download when nothing is registered, no items in classic forms or the one-question-at-a-time layout. Both slots also get `buttonClass` (the classes of the Previous button, for a secondary button) and `primaryButtonClass` (the Submit button), so add-on buttons match the theme.

Slot `form.confirmation.after` (2.15.0, `registerSlotItem( 'form.confirmation.after', id, { component, order } )`): drawn directly under the inline confirmation message after a successful submit, also on the end screen of the one-question-at-a-time layout. Props: `{ formId, instanceId, entryId, values }`. `values` are the submitted answers without password, file, signature, payment or captcha answers (the same rule as `getValues()`). Not drawn when the visitor is sent to another page. A throwing item is dropped; the message stays. With nothing registered nothing is drawn and nothing extra is downloaded.

Slot `submissions.views` (`{ id, label, count, component }`): adds a tab after Trash on the Submissions screen. `count` is an optional number shown as a badge. Choosing the tab draws `component` (no props) instead of the list, and the list toolbar (View, Filters, search) and Export CSV are hidden: the component owns its own controls. The tab sets the query argument `view=<id>` on the screen address (`admin.php?page=subtleforms-submissions&view=<id>`, updated with `history.replaceState`), so a reload or a link opens it. An unknown id opens the normal list.

```js
window.SubtleFormsExtend.registerFormListener( 'my-addon', {
	onChange: ( { formId, values } ) => save( formId, values ),
	onSubmitted: ( { formId, entryId } ) => forget( formId, entryId ),
} );
```

### Reports endpoint

`GET /subtleforms/v1/reports?from=YYYY-MM-DD&to=YYYY-MM-DD&form_id=N` (site time zone, at most 366 days) returns `series` (`date`, `count`, `previous`), `totals`, `breakdown` per form, `forms` and, for one form, `field_summary` (the first 10 choice, rating and scale fields). The answer is kept for 60 seconds and ends with the next change to an entry.

### WordPress dashboard and admin bar

The `subtleforms_overview` dashboard widget and the SubtleForms admin bar node show for people with the `manage_options` capability. The widget's figures are kept for 5 minutes and end with the next change to an entry. The bar's unread bubble comes from `AdminMenu::unread_count()`, one query per request.

## Shared data layer (JavaScript)

The admin app keeps what it reads from the server in one TanStack Query cache. Since 2.7.5 `window.SubtleFormsExtend` hands that cache to add-ons, so an add-on screen is cached too and the add-on does not bundle a second copy of the library (two copies would be two caches). Check `typeof SubtleFormsExtend.useRestQuery === 'function'` first and fall back to `apiFetch` when it is missing (an older plugin).

| Export | What it is |
| --- | --- |
| `queryClient` | The live client. Use it outside a component: `queryClient.invalidateQueries( { queryKey: [ 'pro', 'orders' ] } )`. |
| `useQuery`, `useMutation`, `useQueryClient` | Re-exports of `@tanstack/react-query` 5. |
| `QueryClientProvider` | For an add-on page that mounts its own React root (a page of its own such as SubtleForms > Orders): `<QueryClientProvider client={ SubtleFormsExtend.queryClient }>`. A screen drawn inside this plugin's screens (a slot, a section, a settings tab) already sits in the provider. |
| `useRestQuery( { key, path, staleTime, ...options } )` | A `useQuery` that calls `apiFetch`. `path` starts with `/subtleforms/` or `/wp/` and is used as it is; any other path is relative to `/subtleforms/v1`. `staleTime` is in milliseconds (default 30000). |

Defaults of the client: `staleTime` 30 seconds, one retry, no refetch on window focus. Mutations retry once; pass `retry: false` for an action that must not run twice (a refund, a test email).

```js
const { useRestQuery, useMutation, useQueryClient } = window.SubtleFormsExtend;

function ProSettings() {
	const client = useQueryClient();
	// Cached for 60 seconds: opening the screen again shows the settings at once.
	const settings = useRestQuery( { key: [ 'pro', 'settings' ], path: '/pro/settings', staleTime: 60 * 1000 } );
	const save = useMutation( {
		mutationFn: ( values ) => apiFetch( { path: '/subtleforms/v1/pro/settings', method: 'POST', data: values } ),
		// A save makes the cached copy stale, so the next read asks the server.
		onSuccess: () => client.invalidateQueries( { queryKey: [ 'pro', 'settings' ] } ),
	} );
	if ( settings.isPending ) return null;
	return <Form values={ settings.data } onSave={ save.mutate } />;
}
```

Responses that the server sends in the `{ data, meta }` envelope are already unwrapped to `data` when they come through `apiFetch` while this plugin's admin script is loaded. Use keys that start with your add-on's name, so they cannot meet the plugin's own (`settings`, `forms`, `submissions`, `emailMarketing`, `logs`).

Data the server sends with the page (`subtleforms/admin/preload_paths`) is put in the cache before the first render when the plugin's own screens use it: on `subtleforms-settings` the plugin preloads `/subtleforms/v1/settings` and `/subtleforms/v1/integrations/email-marketing`. An add-on can seed its own key the same way with `queryClient.setQueryData( key, data )` at load.

## Admin UI kit for add-on views (JavaScript, 2.15.0)

A view an add-on adds to SubtleForms > Submissions (slot `submissions.views`) should look like the Submissions list. Since 2.15.0 `window.SubtleFormsExtend.ui` holds the real components the list is built from (the list uses them too, there are no copies), so rows, toolbar, footer and entry panel share one set of styles. They live in the admin bundle and add no front-end weight. Check `window.SubtleFormsExtend.ui` first and show a short "Update SubtleForms to 2.15.0" message when it is missing.

| Export | Props |
| --- | --- |
| `ListTable` | `columns` (`[ { key, label, sortable, width, render( value, row ) } ]`), `rows`, `rowKey` (a key name or a function, default `'id'`; with another key each row is passed on with `id` set to it), `selected` (array of keys), `onSelect( keys )` (set it to show the checkbox column and the selection bar), `sort` (`{ key, direction }` with `asc` or `desc`), `onSort( key, direction )`, `onRowClick( row )`, `activeRowKey` (the open row), `loading`, `empty` (a node, usually `EmptyState`), `bulkActions` (see `BulkBar`), `footer` (a node under the rows, usually `Pagination`), `density` (`comfortable`, `default` or `compact`). |
| `ListToolbar` | `left`, `right`: the toolbar row under the tabs. Put `FilterSelect` and `SearchInput` in it. |
| `FilterSelect` | The props of `SelectControl` (`label`, `value`, `options`, `onChange`) and `minWidth` (default 200). |
| `SearchInput` | `value`, `onChange( text )`, `placeholder`. 240 px wide like the Submissions search box. Debounce it yourself. |
| `IconButton` | `icon` and `label` (also the tooltip) required, `expanded`, and any `Button` prop; default variant tertiary (2.16.0). |
| `BulkBar` | `count`, `actions` (`[ { key, label, icon, onClick( selected ), isDestructive, busy, inMenu, atEnd } ]`), `selectedItems`, `onClear`. With `look` set to `'list'` it is the bar of the Submissions list: `total`, `onSelectAll` and `allMatching` add the "Select all" link, `compact` draws icons, and `atEnd` puts an action at the far end. `ListTable` draws it when rows are checked; use it alone only for a custom list. |
| `Pagination` | `page` (from 1), `perPage`, `total`, `onChange( page )`, `onPerPage( n )`. The footer: "1-20 of N", rows per page, "Page x of y". |
| `SplitPanel` | `list` (the left side, usually the table), `open`, `title`, `meta` (the line under the title; `subtitle` is the old name), `toolbar` (a `PanelActions` in the heading bar), `onClose` and `actions` (a shortcut when there is no `toolbar`: a close button and extra nodes), `children` (the panel body), `position` (`right`, `below` or `off`, default `right`). Below 960 px the panel covers the list, as in Submissions. |
| `PanelHeader` | `title`, `meta`: the title and the grey line under it ("Received 2 Dec 2026, 08:38 · 7h ago"). `SplitPanel` draws it; use it alone for a custom panel. |
| `PanelActions` | `onClose`, `onPrev`, `onNext` (with `canPrev`, `canNext`, `prevLabel`, `nextLabel`), `actions` (`[ { key, label, icon, onClick, tone: 'danger', pressed, disabled, busy, variant } ]`, drawn as separated compact buttons), `onDelete` and `deleteLabel` (the red trash button), `children` (extra nodes before the actions). An action bar for a panel; pass it as `SplitPanel`'s `toolbar`. |
| `Avatar` | `name`: draws its first letter in a circle. |
| `StatusChip` | `tone` (`success`, `neutral`, `warning`, `danger` or `info`), `label`, `title`. |
| `RelativeTime` | `date` (`YYYY-MM-DD HH:MM:SS` in UTC, or ISO): "7 hours ago", the full date in the tooltip. |
| `EmptyState` | `title`, `text`, `action` (a node), `icon`. |
| `IconAction` | `label` (accessible name and tooltip), `icon`, `onClick`, `pressed`, `isDestructive` (red on hover), `disabled`, `className`. The icon-only button of a list row (view, star, trash). |
| `EntryBar` | `onPrev`, `onNext` (with `canPrev`, `canNext`, `prevLabel`, `nextLabel`, `browseLabel`), `position` and `total` ("3 of 27"), `onOpen` (the full page button), `onClose`. The slim bar on top of the entry panel. New with `EntryHeader`. |
| `EntryHeader` | `title`, `level` (heading level, 1 or 2), `avatarName`, `email`, `phone`, `meta` (the grey line), `actionsLabel`, `children` (the action buttons). The top of the entry screen. Check for it and the four below (`if ( ui.EntryHeader )`); they are new in 2.18.0. |
| `AnswerList` | `quote` (one row shown in a soft box), `groups` (`[ { key, title, rows } ]`). A row is `{ key, label, value, after, keyText, empty }`, where `value` and `after` are nodes. |
| `StepAnswers` | `steps` (`[ { key, title, rows } ]`), `before` and `after` (groups outside the steps). One numbered block per step. |
| `QuestionAnswers` | `groups` (as in `AnswerList`), `answered` (number of answered questions). Numbered questions with the answer under each. |
| `ActivitySummary` | `steps` (`[ { key, tone, toneLabel, label, short, time, timeTitle, note } ]`, `tone` is `success`, `danger`, `neutral` or `info`), `compact` (one line of steps, using `short`), `status` (`{ label, cls }`), `open`, `onToggle` (draws the log button), `buttonRef`, `logId`. |

```js
const { ListToolbar, SearchInput, ListTable, Pagination, SplitPanel, Avatar, StatusChip, RelativeTime, EmptyState } =
	window.SubtleFormsExtend.ui;

function Visitors( { rows, total } ) {
	const [ page, setPage ] = useState( 1 );
	const [ search, setSearch ] = useState( '' );
	const [ openId, setOpenId ] = useState( null );
	const open = rows.find( ( row ) => row.id === openId );
	return (
		<>
			<ListToolbar right={ <SearchInput value={ search } onChange={ setSearch } placeholder="Search by email" /> } />
			<SplitPanel
				open={ !! open }
				title={ open?.email }
				subtitle={ open?.form }
				onClose={ () => setOpenId( null ) }
				list={
					<ListTable
						rows={ rows }
						activeRowKey={ openId }
						onRowClick={ ( row ) => setOpenId( row.id ) }
						empty={ <EmptyState title="Nothing here yet." /> }
						footer={ <Pagination page={ page } perPage={ 20 } total={ total } onChange={ setPage } onPerPage={ () => {} } /> }
						columns={ [
							{ key: 'email', label: 'Visitor', render: ( email ) => <><Avatar name={ email } /> { email }</> },
							{ key: 'step', label: 'Progress', render: ( step ) => <StatusChip label={ step } /> },
							{ key: 'updated', label: 'Last change', render: ( date ) => <RelativeTime date={ date } /> },
						] }
					/>
				}>
				<p>The saved answers go here.</p>
			</SplitPanel>
		</>
	);
}
```

## Shared UI: Modal, ConfirmModal, useConfirm, useNotices (JavaScript, 2.16.0)

`window.SubtleFormsExtend.ui` also holds the dialogs and notices of the SubtleForms admin, so an add-on does not need its own. Check for each one (`if ( ui.useConfirm )`) and fall back when SubtleForms is older. `ExtensionPoints::LEVEL` stays 3.

| Export | What it does |
| --- | --- |
| `Modal` | The WordPress Modal with SubtleForms styles. Props are those of the WordPress Modal (`title`, `onRequestClose`, ...) and `size`: `small` (400px), `medium` (560px, default) or `large` (800px). |
| `ConfirmModal` | A question with two buttons. Props: `title`, `message` (string or node), `confirmLabel` (default "Confirm"), `cancelLabel` (default "Cancel"), `destructive` (red confirm button), `onConfirm`, `onCancel`. `onConfirm` may return a promise: while it is pending the confirm button is busy and both buttons are disabled; when it rejects the modal stays open and shows the error message. Escape and the close button call `onCancel`. Optional: `notices` (extra plain-text paragraphs after the message), `onSecondary` with `secondaryLabel` (a third button, for example Discard next to Save), `showCancel` (false for a notice with one button). Render it while the question is open and remove it in `onConfirm` and `onCancel`. |
| `useConfirm` | `const confirm = useConfirm()`. `confirm( options )` opens a `ConfirmModal` with the same options and resolves `true` (confirmed) or `false` (cancelled). |
| `useNotices` | `{ success, error, warning, info, remove }` on the WordPress notices store. `success( text )` is a snackbar that goes away by itself. `error( text )` is inline, dismissible and stays. `warning` and `info` are inline and dismissible. Each takes `{ id }` as the second argument: a repeat with the same id replaces the notice instead of stacking. `remove( id )` removes one. |
| `ReviewPrompt` | A card that asks for a WordPress.org rating, in the style of the Dashboard cards (2.16.1). Props: `title`, `text`, `rateLabel`, `rateUrl` (defaults to the SubtleForms review page), `onRate`, `onLater` (also the close button), `onDone`. It hides itself on any action; the caller stores the choice. SubtleForms shows its own copy on the Dashboard and the Forms list; filter `subtleforms_review_prompt_enabled` (bool, default true) turns that off. |

```js
const { useConfirm, useNotices, Modal } = window.SubtleFormsExtend.ui;

function DeleteSelected( { ids, onDeleted } ) {
	const confirm = useConfirm();
	const notices = useNotices();

	const run = async () => {
		const ok = await confirm( {
			title: 'Delete entries',
			message: `Delete ${ ids.length } entries? This cannot be undone.`,
			confirmLabel: 'Delete',
			destructive: true,
			// A rejected promise keeps the modal open and shows the message.
			onConfirm: () => deleteEntries( ids ),
		} );
		if ( ok ) {
			notices.success( 'Entries deleted', { id: 'my-addon-delete' } );
			onDeleted();
		}
	};

	return <button onClick={ run }>Delete</button>;
}

// A plain dialog.
<Modal title="Settings" size="large" onRequestClose={ close }>...</Modal>;
```


### Save button and save bar for a tab: useSettingsSave (JavaScript, 2.16.0)

`window.SubtleFormsExtend.ui.useSettingsSave( { hasChanges, onSave, onDiscard } )` is a hook for the component of an add-on Settings tab. While that tab is open, the Save button in the page header, the save bar (Discard, Save changes) and Ctrl/Cmd+S act on the tab, as they do for the built-in tabs. A tab that never calls it keeps today's behaviour: no Save button from SubtleForms.

- `hasChanges`: true while the tab has unsaved edits. The save bar shows only then.
- `onSave()`: must return a promise. While it is pending SubtleForms shows "Saving..." and disables the buttons. When it resolves, SubtleForms shows the "Settings saved." snackbar. When it rejects, SubtleForms shows an error notice with the error's `message` (or "Settings could not be saved.") and the changes stay. Show no save notices of your own.
- `onDiscard()`: reset the tab to what was saved. The Discard button calls it.
- Switching to another tab while `hasChanges` is true asks "Discard unsaved changes?". Discard calls `onDiscard` and switches; Keep editing stays. Leaving the page with unsaved changes shows the browser's own warning.

Check for the hook and fall back to your own Save button on older SubtleForms:

```js
const { createElement: h, useState } = wp.element;
const useSave = window.SubtleFormsExtend?.ui?.useSettingsSave;

function ExampleSettings() {
	const [ saved, setSaved ] = useState( '' );
	const [ value, setValue ] = useState( '' );
	const hasChanges = value !== saved;
	const save = () => apiFetch( { path: '/example/v1/option', method: 'POST', data: { value } } ).then( () => setSaved( value ) );
	const discard = () => setValue( saved );

	// Newer SubtleForms draws the Save button and save bar.
	if ( useSave ) {
		useSave( { hasChanges, onSave: save, onDiscard: discard } );
	}

	return h( 'div', null,
		h( TextControl, { label: 'Example value', value, onChange: setValue } ),
		// Older SubtleForms: the add-on keeps its own button.
		! useSave && h( Button, { variant: 'primary', onClick: save, disabled: ! hasChanges }, 'Save' )
	);
}
```

`useSave` is the same function on every render, so calling it under that condition keeps the order of hooks stable.

### Every `ui` export, the WordPress controls and the lint rule (JavaScript, 2.16.0)

Since 2.16.0 `window.SubtleFormsExtend.ui` also holds the WordPress controls, wrapped by the SubtleForms design system. Each wrapper passes every prop and the ref to the WordPress component unchanged and adds the class `sf-control sf-control--<name>`. Use them instead of importing from `@wordpress/components`, so Free, Pro and the extensions have one source of truth. Feature-detect and fall back to WordPress on older SubtleForms:

```js
const { Button, TextControl } = window.SubtleFormsExtend?.ui ?? wp.components;
```

`IconButton` does not exist in `wp.components`; check for it (`ui.IconButton`) and fall back to `Button` with `icon`, `label` and `showTooltip`.

| Export | What it is |
| --- | --- |
| `ListTable` | The Submissions table. |
| `ListToolbar` | The toolbar row under the tabs. |
| `FilterSelect` | A select that filters the list. |
| `SearchInput` | The compact search field of the toolbar. |
| `BulkBar` | The selection bar with bulk actions. |
| `Pagination` | The list footer. |
| `SplitPanel` | The list with the entry panel beside it. |
| `PanelHeader` | Title and meta line of the entry panel. |
| `PanelActions` | An action bar for a panel. |
| `Avatar` | The initial circle. |
| `StatusChip` | A status pill. |
| `RelativeTime` | "7 hours ago" with the full date in the tooltip. |
| `EmptyState` | Icon, title, text and an optional action. |
| `IconAction` | The icon-only button of a list row. |
| `EntryBar` | Previous, next, place in the list, full page and close. |
| `EntryHeader` | Sender, links and actions at the top of an entry. |
| `AnswerList` | Answers as label and value rows, with a quoted answer. |
| `StepAnswers` | Answers in numbered steps. |
| `QuestionAnswers` | Numbered questions and answers. |
| `ActivitySummary` | The "What happened next" list. |
| `Modal` | The WordPress Modal with SubtleForms styles. |
| `ConfirmModal` | A question with two buttons. |
| `useConfirm` | Opens a `ConfirmModal` and resolves `true` or `false`. |
| `useNotices` | Success, error, warning and info notices. |
| `useSettingsSave` | Ties a Settings tab to the page Save button and save bar. |
| `Button` | WordPress `Button`. |
| `IconButton` | `Button` with `icon` and `label` (both required, the label is also the tooltip), `expanded` (sets `aria-expanded`). Default variant tertiary. |
| `TextControl` | WordPress `TextControl`. |
| `TextareaControl` | WordPress `TextareaControl`. |
| `NumberControl` | WordPress `NumberControl` (`__experimentalNumberControl`). |
| `SelectControl` | WordPress `SelectControl`. |
| `ComboboxControl` | WordPress `ComboboxControl`. |
| `CheckboxControl` | WordPress `CheckboxControl`. |
| `RadioControl` | WordPress `RadioControl`. |
| `ToggleControl` | WordPress `ToggleControl`. |
| `DateTimePicker` | WordPress `DateTimePicker`. |
| `ColorPicker` | WordPress `ColorPicker`. |

The wrappers add no styles and no default props, so a control looks as it did when imported from WordPress. Pass `__next40pxDefaultSize` and `__nextHasNoMarginBottom` as before.

**Lint rule.** `tools/eslint/addon-ui.js` in the SubtleForms repository exports an ESLint config with a `no-restricted-imports` rule. It forbids importing these controls from `@wordpress/components` with the message "Use window.SubtleFormsExtend.ui (SubtleForms design system)." Free applies it to `resources/admin`. Pro and an extension copy the file (or require it from a checkout of SubtleForms) and apply it to their admin source:

```js
// .eslintrc.js
overrides: [
	{
		files: [ 'resources/admin/**/*.{js,jsx}' ],
		...require( './tools/eslint/addon-ui' ),
	},
],
```

When a build resolves `window.SubtleFormsExtend.ui` at run time, read the controls from it at the top of the file as shown above.

## Form integration panels (JavaScript)

| Function | Use |
| --- | --- |
| `registerFormIntegration( slug, { component, order } )` | Add a panel to a form's Integrations tab, below the built-in ones. `slug` is `[a-z0-9_-]+`. The panel keeps its settings in `metadata.integrations[ slug ]`. It is the same as `registerSlotItem( 'form.integrations', slug, { component, order } )`, so every panel is drawn in the order of `order`. |

`component` receives `{ schema, integrations, onChange, isReadOnly, fieldOptions, patch, crmProvider }`: `patch( slug, values )` merges values into the panel's settings and `fieldOptions` lists the form's fields for mapping. The panel decides for itself whether to show anything and returns `null` otherwise.

Screen slots for `registerSlotItem( slot, id, { component, order } )` that the admin app draws. This plugin draws nothing of its own in a slot an add-on leaves empty.

`getSlotItems( slot )` returns [{ id, ...def }] sorted by order then id, for add-ons that host their own slot.

| Slot | Where | The component receives |
| --- | --- | --- |
| `submission.main` | Sections in the main column of an entry, below the answers, on the entry screen and in the reading pane. Since 2.18.0 | `{ submission, meta }` |
| `submission.panels` | Panels in the side column of an entry | `{ submission, meta, hasMainSlot }` (`hasMainSlot` is true since 2.18.0, where `submission.main` is drawn; without it, show everything here) |
| `submission.actions` | Buttons on the entry screen | `{ submission }` |
| `entry.answer.after` | More under each answer in the entry's answers list (repeater cells are not included). Return `null` for answers you have nothing to add to. Since 2.9.0 | `{ fieldKey, value, field, fieldType, submission }` (`field` is the field's schema node) |
| `builder.canvas.notes` | A note above the builder canvas | `{ schema }` |
| `form.settings.sections` | A section in a form's settings (`title`, `description`, `icon`, `appliesTo( schema )` decide whether and how it is listed) | the section's own props |
| `form.confirmations` | Conditional confirmations in a form's settings | `{ schema, onMetadata, isReadOnly }` |
| `form.integrations` | A form's Integrations tab (see `registerFormIntegration`) | see above |
| `settings.extensions` | The panel of an integration listed through `subtleforms/admin/integrations`; the slot item id is the integration slug. Optional keys on the item: `title` and `description` (Settings then draws the header row, icon, title and description, below the back link, and the panel must not draw its own), `label` (the name on the hub tile), `icon` (a built-in icon name, a component or an element for the tile and the header row; default a puzzle piece), `pro` (true draws a small Pro tag on the tile; also read from the integration's entry) and `status` (`'on'`, `'warn'` or `'off'`, or a function returning one, for the dot on the tile; default: from the integration's `enabled` and `configured`). The tab is a hub of tiles; a tile opens the panel with a "Integrations" back link above it. Settings always draws the "Integrations" back link above a panel. It draws the header row (icon, title and description from the slot item, or the label and description of the integration's entry) only when the slot item sets `shell: true`; set it once the panel no longer draws a heading of its own. A panel that shows a second level of its own (for example Automation > Zapier, with its own back link and header) calls `const { setHeaderHidden } = window.SubtleFormsExtend.useIntegrationShell();` and `setHeaderHidden( true )` while that level is open: Settings then hides its back link and header row for the screen, and draws them again when another integration is opened. Call `setHeaderHidden( false )` to bring them back sooner. While a lazy panel loads, Settings shows a card skeleton. Since 2.16.x `window.SubtleFormsExtend` also carries `ScreenHeader` (`icon`, `title`, `description`, children on the right), `BackLink` (`label`, `href`, `onBack`), `GuideCard` (`title`, `steps`, `intro`, `note`, `defaultOpen`, `embedded`, `link`) and `PanelSkeleton` (`title`, `lines`), next to `ServiceTileGrid` (tiles take `status`, `statusLabel` and `tag`; the whole tile opens the service) and `ServiceDetailHeader` (`backText`, `description`). A screen is made of kit `Card`s, one per topic, full width. | none |
| `settings.tools` | A section of Settings > Tools, after Transfer and Migrate. The slot item id is the section id; give `label` (name in the list), `title` and `description` (Settings draws the header) and `order`. Since 2.7.5 | none |
| `settings.logs` | A section of Settings > Logs, after Activity, Webhooks and API. The slot item id is the section id; give `label` (name in the tab), `title` and `description` (Settings draws the card and its header), `order` and optionally `flush: true` (see "Log sections") | none |
| `email_marketing.service.settings` | More controls below a service's connection in Settings > Integrations > Email marketing. An add-on that registers anything here counts as adding extras, so this plugin hides its note about SubtleForms Pro | `{ service, connected }` (`service` is the slug, `connected` is true once the service accepted its key) |
| `email_marketing.service.form` | More controls at the end of a service's block in a form's Email marketing panel (Form settings > Integrations). They keep their values in the form's `metadata.integrations`, under a key of the add-on's own | `{ service, connected, schema, config, patch( values ), isReadOnly, fieldOptions }` (`config` is the service's settings of the form, `patch` merges values into them) |
| `crm.service.settings` | More controls below a CRM's connection in Settings > Integrations > CRM. An add-on that registers anything here counts as adding extras, so this plugin hides its note about SubtleForms Pro. Since 2.8.1 | `{ service, connected }` |
| `crm.service.form` | More controls at the end of a CRM's block in a form's CRM panel (Form settings > Integrations). They keep their values in the form's `metadata.integrations`, under a key of the add-on's own. Since 2.8.1 | `{ service, connected, schema, config, patch( values ), isReadOnly, fieldOptions }` |
| `dashboard.panels` | Panels on the Dashboard | `{ forms }` |
| `reports.panels` | Panels on the Reports screen | `{ forms }` |
| `forms.list.column` | One extra column in the forms list; the item sets `header` for the column title | `{ form }` |
| `footer.meta` | An item in the footer of the app screens, between the version and the Documentation link (a short text or link; the footer is one line) | `{ version }` (the SubtleForms version) |

## Preloaded admin data (PHP)

A SubtleForms admin screen can receive the answer of a few REST requests inside the page, so the screen shows its data in the first paint instead of after a request. The answers are computed with the current user, so permissions are the ones a normal request meets. The app registers them with `apiFetch.createPreloadingMiddleware()` before it renders and they show up in `window.subtleformsAdmin.preloaded`, keyed by path.

| Hook | Kind and arguments | What it does |
| --- | --- | --- |
| `subtleforms/admin_pages_supported` | filter `( bool $supported )` | True when this plugin draws add-on submenu pages inside its frame (`registerAdminPage`). The plugin returns true; an add-on that finds it false prints its own mount point. Since 2.7.5. |
| `subtleforms/admin/preload_paths` | filter `( string[] $paths, string $screen )` | REST paths to preload on a screen. `$screen` is the `page` value of the screen (`subtleforms`, `subtleforms-forms`, `subtleforms-submissions`, `subtleforms-reports`, `subtleforms-settings`). Only GET paths below `/subtleforms/v1/` are kept, at most 12 per screen; anything else is dropped. The plugin adds the first request of its own Forms list on `subtleforms-forms`, and the settings and the email marketing state on `subtleforms-settings` (Settings opens with no loading step). Since 2.7.4. |

Use the exact path string the script requests, query included. A preloaded answer is used once: the first request for that path gets it and later requests (a refetch, another filter) go to the server as usual. The script can read the answer at once from `window.subtleformsAdmin.preloaded[ path ]` (`{ body, headers }`), for a first paint with no loading step.

## Other PHP hooks add-ons use

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/loaded` | action `( Plugin $plugin )` | This plugin finished booting. |
| `subtleforms/register_extensions` | action `( ExtensionManager $manager )` | Add an extension. |
| `subtleforms/register_actions` | action `( ActionRegistry $registry )` | Register a form action (a step that runs after a submission). |
| `subtleforms/templates` | filter `( array $templates )` | Add form templates. A template may set `addon` to true to keep its own fields as they are. |
| `subtleforms/admin_menu` | action `( Capabilities $caps )` | Add your own admin pages. |
| `subtleforms/admin_enqueue_scripts` | action `( string $hook )` | Enqueue add-on scripts on SubtleForms admin pages. |
| `subtleforms/admin_data` | filter `( array $data, string $hook )` | Add keys to `window.subtleformsAdmin`. Add-ons read their own keys from there. |
| `subtleforms/admin_branding` | filter `( array $branding )` | Change what the admin app shows: `name`, `menuName`, `logoUrl` (a custom logo replaces the mark and the wordmark), `menuIcon` (a data URI, `data:image/svg+xml;base64,...`, or an image URL; empty for the default mark; core repaints a data URI in the admin colour scheme and draws a URL as an image) and `markSvg` (inline SVG made of `svg`, `g` and `path` only, which replaces the built-in mark in the app header; empty for the default mark). Invalid values fall back to the default mark. |
| `subtleforms/admin/integrations` | filter `( array $integrations )` | List an integration in Settings, keyed by slug. This plugin lists `webhooks`, `email_marketing` and `crm` (the Email marketing and CRM entries carry `builtin => true`). See "Email marketing" and "CRM" below for what listing an entry of your own does. |
| `subtleforms/forms/schema_before_save` | filter `( array $schema, int $formId, bool $activate )` | Change a schema before it is saved. |
| `subtleforms/forms/schema_published` | action `( int $formId, array $schema, int $version )` | A schema version was published. |
| `subtleforms/frontend/language` | filter `( string $lang )` | The language code the public form asks its schema in. |
| `subtleforms/submit/confirmation` | filter `( array $confirmation, int $formId, array $payload )` | Change the confirmation shown after a submission. |
| `subtleforms/submission/completed` | action `( int $submissionId, int $formId, array $payload, array $submission, array $schema )` | An entry was stored and its steps finished. Not fired for previews. |
| `subtleforms/submission/trashed` | action `( int $id, array $submission )` | An entry went to the Trash. |
| `subtleforms/submission/untrashed` | action `( int $id, string $status, array $submission )` | An entry came back from the Trash. |
| `subtleforms/submission/updated` | action `( int $id, array $submission )` | An entry's status, meta or payload changed. Add-ons use it to keep an index of the entry. |
| `subtleforms/submission/deleted` | action `( int $id, array $submission )` | An entry was deleted for good. |
| `subtleforms/email/attachments` | filter `( string[] $attachments, array $job )` | Files to attach to an email. |
| `subtleforms/email/after_send` | action `( array $job, string[] $attachments )` | An email was sent. |
| `subtleforms/transfer/entry_meta_keys` | filter `( string[] $keys, array $record )` | Entry meta records that go into the submissions export and come back on import. The default is every record (an array) that another plugin saved on the entry, so an entry keeps what an add-on stored on it even when the add-on is not active. Records this plugin writes itself (the visitor's address and browser, request state, spam checks, consents, notes) never travel, nor do records over 64 KB or keys that name a token, secret, password or API key. An add-on narrows the list to the records it wants to travel. Since 2.7.2. |

## Extensions catalog (PHP, 2.12.0)

`apply_filters( 'subtleforms/extensions/catalog', array $entries )` runs after the built-in list. An add-on adds its own entries or changes the status of a built-in one. The list is checked after the filter: an entry that misses a required key, repeats a slug or has an unknown value is dropped, strings are cleaned and URLs are escaped. The page reads the result from `GET subtleforms/v1/extensions`.

| Key | Value |
| --- | --- |
| `slug` | Unique, kebab-case. |
| `title`, `description` | Translatable text. One or two plain sentences for the description. |
| `category` | `payments`, `integrations`, `fields`, `entries` or `site`. |
| `plan` | `free`, `starter`, `pro` or `agency`. |
| `icon` | A dashicon name. |
| `image` | Optional https URL of an image shown instead of the icon, or an empty string. |
| `docsUrl`, `settingsUrl` | A URL or an empty string. |
| `source` | `core` (built into this plugin) or `addon`. |
| `status` | `included`, `locked`, `available`, `installed`, `active` or `update`. This plugin sets `included` or `locked`. |
| `needsSetup` | Optional, `true` while the extension still has to be connected or configured. An `included` or `active` card then says "Needs setup". Default `false`. Since 2.18.0. |
| `action` | `array( 'label' => ..., 'url' => ..., 'kind' => ... )` with `kind` one of `settings`, `plans`, `install`, `activate`, `update`, or `null`. |

```php
add_filter(
	'subtleforms/extensions/catalog',
	function ( array $entries ): array {
		foreach ( $entries as &$entry ) {
			if ( 'payments' === $entry['slug'] ) {
				$entry['status'] = 'active';
				$entry['action'] = null;
			}
		}
		return $entries;
	}
);
```

## Email marketing

This plugin adds people to Mailchimp, Brevo or Kit after an entry is saved, for forms where the site owner turned a service on (Form settings > Integrations > Email marketing, stored in `metadata.integrations.mailchimp`, `.brevo` and `.kit`). There is one Email marketing entry in Settings > Integrations; the three services live inside it. Each service has its own connection in the non-autoloaded option `subtleforms_<slug>_connection`, with the API key, a switch and the service's own settings. Switching a service off keeps its key and settings. The job runs in the background (`subtleforms_async_email_marketing`, one per service) and writes "Mailchimp: subscribed", "pending (double opt-in)", "skipped (...)" or "failed: ..." to the entry's activity log, with the service name in front. Everything works without an add-on.

Settings of a form, for every service: `enabled`, `list_id`, `fields` (`email`, `first_name`, `last_name`), `merge_fields` (`[ { field, target } ]`), `tags` (comma separated), `double_optin`, `update_existing`, `consent_field`. MailPoet is a plugin on the same site and is reached through its PHP API, so it has no key to connect: its tile shows whether MailPoet is installed, active and set up, and `send_confirmation_email` and `schedule_welcome_email` replace the double opt-in switch. Mailchimp needs a list (audience); Brevo and Kit do not, and Kit's list is one of its forms. Brevo adds people with `updateEnabled`, and Kit with `POST /v4/subscribers`; both create or update by email, so a repeat is an update.

### Taking over

An add-on takes over in one of two ways:

- Listing its own `email_marketing` entry in `subtleforms/admin/integrations`, without `builtin => true`, takes over the whole integration. This plugin then sends nothing to any service (a job that was already queued also steps aside) and draws neither the settings nor the form panel; the add-on draws its own through the `settings.extensions` slot (item id `email_marketing`) and `registerFormIntegration`. Removing the entry has the same effect. SubtleForms Pro 2.8.0 works this way.
- Listing a service slug (`mailchimp`, `mailpoet`, `brevo`, `kit`) in `subtleforms/email/marketing/services`, without `builtin => true`, takes over only that service. A new slug adds a tile, and the add-on draws its screens with `registerEmailMarketingService`.

No other entry has this effect.

### Adding to the built-in services

An add-on that leaves the entry alone adds to it through the filter, the slots and the hooks below. The hooks run in the background job, with a `$context` array of `submission_id`, `form_id`, `payload`, `schema` and `entry` (the stored row), and receive the service slug as the last argument. A feed is a set of the service's settings in the shape of `metadata.integrations.<slug>` with a string `id`; the built-in one has the id `default`. Since 2.8.0.

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/email/marketing/services` | filter `( array $services )` | The services listed in the grid, keyed by slug. See "Taking over". |
| `subtleforms/email/marketing/extras` | filter `( string[] $slugs )` | The services an add-on adds options to. While the list is empty this plugin shows its note about SubtleForms Pro. |
| `subtleforms/email/marketing/feeds` | filter `( array $feeds, array $context, string $service )` | The feeds to send for the entry. Add feeds (another list, another mapping) or change the built-in one. Only runs for forms with the service switched on. Each feed gets its own line in the activity log, step `<service>:<id>`. |
| `subtleforms/email/marketing/skip_reason` | filter `( ?string $reason, array $feed, array $context, string $service )` | Return a short plain reason to skip a feed for this entry ("the rule did not match"); the log says "Mailchimp: skipped (reason)". Return null to send. |
| `subtleforms/email/marketing/subscriber` | filter `( Subscriber $subscriber, array $feed, array $context, string $service )` | Change who is sent: tags (`$subscriber->tags`), fields (`->fields`), list (`->listId`). Return the object. |
| `subtleforms/email/marketing/request_body` | filter `( array $body, Subscriber $subscriber, array $feed, array $context, string $service )` | Change the body of the add-or-update request, for example Mailchimp `interests` or `marketing_permissions`. Return the array. |
| `subtleforms/email/marketing/skipped` | action `( string $message, string $reason, array $feed, array $context, string $service )` | A person was left out on purpose, not because of an error. For MailPoet: `previously_unsubscribed` or `bounced`. The log says "Skipped: previously unsubscribed in MailPoet" or "Skipped: email bounced in MailPoet". |
| `subtleforms/email/marketing/delivered` | action `( array $result, array $feed, array $context, string $service )` | A person was added or updated (`service`, `list`, `email`, `status`, `tags`, `member`). |
| `subtleforms/email/marketing/failed` | action `( string $message, array $feed, array $context, bool $willRetry, string $service )` | A request failed. A transport error, a rate limit or a server error is tried again by this plugin up to twice (after 2 and 15 minutes); `$willRetry` says so. |

`SubtleForms\Integrations\EmailMarketing\Sender::process( $service, $submissionId, $retryCount = 0, $onlyFeedIds = [] )` sends one entry again and returns the feed IDs worth another try; an add-on calls it for a manual retry or a resync. `Connection::state()` is a connection without its key.

In the browser, `registerEmailMarketingService( slug, { label, icon, settingsComponent, formComponent } )` adds a service (or replaces a built-in one with the same slug), and the two `email_marketing.service.*` slots add options to a service this plugin draws. A control that needs the service should stay disabled until `connected` is true.

### Adding a service that this plugin handles (2.12.0)

An entry in `subtleforms/email/marketing/services` with a new slug and a `client` is a service this plugin handles like Mailchimp or Kit. `client` is the name of a class that implements `SubtleForms\Integrations\EmailMarketing\ClientInterface`; the plugin checks that the class exists and implements it, and ignores the entry otherwise. The entry carries the same keys the built-in services have: `label`, `description`, `case` (`upper` writes a mapped field name in capitals, `keep` leaves it as typed), `tags` (the service takes tags), `list_required`, and an optional `logo` (an http or https address of an image, drawn in the service tile; anything else is dropped). `local` is always false for an add-on.

For such a service this plugin does the rest: the key is saved and checked (`Connection`), the routes under `/integrations/email-marketing/<slug>` answer (`connect`, `test`, `enabled`, `lists`, `fields`, `settings`, state and disconnect), and an entry is queued, sent and logged by the same sender, so the hooks above (`feeds`, `skip_reason`, `subscriber`, `request_body`, `delivered`, `failed`, `skipped`) and the retries apply to it. `Services::client()`, `Services::clientFor()` and `Services::coreOwns()` accept its slug. An unknown slug on a route is a 404. The class name is not sent to the browser. Additive: `ExtensionPoints::LEVEL` stays 3.

```php
add_filter( 'subtleforms/email/marketing/services', function ( $services ) {
	$services['acme'] = array(
		'slug'          => 'acme',
		'label'         => 'Acme Mail',
		'description'   => 'Add people who fill in a form to Acme Mail.',
		'client'        => \Acme\AcmeClient::class,
		'case'          => 'upper',
		'tags'          => true,
		'list_required' => true,
		'logo'          => plugins_url( 'assets/logo.svg', __FILE__ ),
	);
	return $services;
} );
```

**Settings fields.** An add-on service may add `settings`, a list of `{ name, label, type, required, pattern, help }` (`type` is `text` or `url`; `pattern` is an optional regular expression the value must match; `name` is lowercase letters, numbers, dashes and underscores). The generic settings screen shows them above the API key. The `connect` route (and `settings` for a service that is not Brevo) cleans each value by its type, refuses a missing required value or one that does not match its pattern with a 400, and saves them with the connection before the key is tested. The client receives them as the constructor's `$settings` argument, for example an account API URL.

**Passwords.** A password field is never sent to an email marketing service, built-in or add-on: the sender drops any mapping (email, name, merge fields, consent) whose source is a password field, and the generic form panel does not list password fields in its mapping selects.

In the browser a service with no screens of its own gets the generic ones: the API key with a test button, the list, the field mapping, tags, double opt-in and update existing. `registerEmailMarketingService( 'acme', { label, icon } )` adds a logo and a position; give `settingsComponent` or `formComponent` only to replace a screen. Since 2.12.0 `window.SubtleFormsExtend` also has the components this plugin draws, so an add-on can reuse one inside its own screen (check `typeof SubtleFormsExtend.EmailMarketingServiceSettings === 'function'`):

| Component | Props |
| --- | --- |
| `EmailMarketingServiceSettings` | `{ service, connection, onConnection }`: the key, test and disconnect card. |
| `EmailMarketingServiceFormPanel` | `{ service, connected, connection, schema, config, patch, fieldOptions, isReadOnly }`: the form's list, mapping, tags and options. |
| `EmailMarketingMappingTable` | `{ service, config, patch, fieldOptions, emailOptions, mergeFields, mergeLoading, mergeError, disabled }`: the field mapping rows. |

```js
const { registerEmailMarketingService, EmailMarketingServiceFormPanel } = window.SubtleFormsExtend;
registerEmailMarketingService( 'acme', {
	label: 'Acme Mail',
	formComponent: ( props ) => <EmailMarketingServiceFormPanel { ...props } />,
} );
```

### Older add-ons

The hooks `subtleforms/mailchimp/*` were never released and are gone. An add-on built before this change that sends Mailchimp, Brevo or Kit by itself (SubtleForms Pro 2.8.0) lists its own `email_marketing` entry, so this plugin sends nothing and no one is added twice.

## CRM

This plugin sends people who fill a form to HubSpot after an entry is saved, for forms where the site owner turned it on (Form settings > Integrations > CRM, stored in `metadata.integrations.hubspot`). There is one CRM entry in Settings > Integrations, after Email marketing; HubSpot is the one tile in it. The connection is a HubSpot service key (created in HubSpot under Development > Keys > Service keys, with the scopes `crm.objects.contacts.read`, `crm.objects.contacts.write` and `crm.schemas.contacts.read`), kept in the non-autoloaded option `subtleforms_hubspot_connection` (the same store as the email marketing connections) with a switch and the HubSpot account (portal) ID that the connection test reads. A legacy private app access token also works: HubSpot sends both as `Authorization: Bearer`, so the plugin does not tell them apart, and the option names did not change. HubSpot answers 401 for a key that was rotated or has expired; the connection card and the entry log then say "HubSpot rejected the key. If you rotated it, paste the new key." Switching HubSpot off keeps the key and the settings. After a contact is created or updated, the entry's activity line carries `link_url` and `link_label` ("Open in HubSpot", `https://app.hubspot.com/contacts/{portalId}/record/0-1/{contactId}`) when the account ID is known. One contact is created or updated per entry, by email address. The job runs in the background (`subtleforms_async_crm`), never blocks the submission, is tried once more after 2 minutes when HubSpot was busy or unreachable, and writes "HubSpot: contact created", "contact updated", "skipped (...)" or "failed: ..." to the entry's activity log. Everything works without an add-on. Since 2.8.1.

Settings of a form: `enabled`, `fields` (`email`, `first_name`, `last_name`, `phone`, `company`; an empty `phone` or `company` is not sent, an empty name is detected from the form), `properties` (`[ { field, property } ]`, any other contact property of the account; a value is written in the type of the HubSpot property: `true` or `false` for a single checkbox, digits for a number, a semicolon list for a multiple checkbox), `update_existing` (default on) and `consent_field`.

### Taking over

- Listing its own `crm` entry in `subtleforms/admin/integrations`, without `builtin => true`, takes over the whole integration: this plugin sends nothing to any CRM and draws neither the settings nor the form panel. Removing the entry has the same effect.
- Listing a service slug (`hubspot`) in `subtleforms/crm/services`, without `builtin => true`, takes over only that service. A new slug adds a tile, and the add-on draws its screens with `registerCrmService`.

### Adding to HubSpot

An add-on that leaves the entry alone adds to it through the filters, the slots and the hooks below. The hooks run in the background job, with a `$context` array of `submission_id`, `form_id`, `payload`, `schema` and `entry`, and receive the service slug as the last argument. `$feed` is the form's settings for the service.

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/crm/services` | filter `( array $services )` | The services listed in the grid, keyed by slug. See "Taking over". |
| `subtleforms/crm/extras` | filter `( string[] $slugs )` | The services an add-on adds options to. While the list is empty this plugin shows its note about SubtleForms Pro. |
| `subtleforms/crm/skip_reason` | filter `( ?string $reason, array $feed, array $context, string $service )` | Return a short plain reason to leave this entry out ("the rule did not match"); the log says "HubSpot: skipped (reason)". Return null to send. |
| `subtleforms/crm/contact` | filter `( Contact $contact, array $feed, array $context, string $service )` | Change who is sent: `->email`, `->firstName`, `->lastName`, `->phone`, `->company` and `->properties` (a map of property name to value). Return the object. |
| `subtleforms/crm/request_body` | filter `( array $body, Contact $contact, array $feed, array $context, string $service )` | Change the body of the create-or-update request. Return the array. |
| `subtleforms/crm/delivered` | action `( array $result, array $feed, array $context, string $service )` | A contact was created or updated (`service`, `email`, `contact_id`, `result` is `created`, `updated` or `exists`, `portal_id` and `url`: the contact's record in HubSpot, both empty when the account ID is not known). Add-ons hang deals, company links and notes here. |
| `subtleforms/crm/failed` | action `( string $message, array $feed, array $context, bool $willRetry, string $service )` | A request failed. A transport error, a rate limit or a server error is tried again once by this plugin; `$willRetry` says so. |

`SubtleForms\Integrations\Crm\Sender::process( $service, $submissionId, $retryCount = 0 )` sends one entry again and returns whether a later attempt could succeed; an add-on calls it for a manual retry. In the browser, `registerCrmService` and the two `crm.service.*` slots work as they do for email marketing. A control that needs the service should stay disabled until `connected` is true.

## Capabilities

`subtleforms/capabilities` filters the capability map. This plugin never switches its own code off through the map and does not check add-on keys: an extension, field type, action or template an add-on registers is used. Keys an add-on adds belong to that add-on, and only that add-on reads them.

## Moved to Pro in 2.7.0

Picture choice, several files per upload field, advanced conditional logic and form analytics are provided by an add-on. This plugin holds no code for them and shows no placeholders, badges or upgrade links for them. It keeps the extension points below and a plain fallback for forms that already use them.

`SubtleForms\Support\ExtensionPoints` names the four points (`picture_choice`, `multi_file_uploads`, `advanced_logic`, `analytics`) and its `LEVEL` constant (3) is the contract version. The level changes only when an existing hook changes or is removed, because a released add-on refuses a level above the highest it knows. Additions are detected instead: since 2.7.5 `window.SubtleFormsExtend` has `ServiceTileGrid`, `ServiceDetailHeader`, `SectionPanel`, `SectionHeader`, `queryClient`, `useQuery`, `useMutation`, `useQueryClient`, `QueryClientProvider`, `useRestQuery` and, since 2.8.1, `ConnectionSteps` (check `typeof SubtleFormsExtend.ConnectionSteps === 'function'`; props `steps: [{ text, href, hrefLabel, code }]`, `intro`, `note`, `title`), and the `subtleforms/email/marketing/skipped` action is available. Level 2 adds the logic, upload and add-on feature hooks of 2.7.0 and the `FeatureGate` setters. An add-on checks `ExtensionPoints::has( $name )` before it registers, so it never registers twice against an older plugin that still ships the feature. It reports what it runs through:

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/addon/features` | filter `( string[] $names )` | Return the extension point names the add-on runs. The admin script reads them as `subtleformsAdmin.addonFeatures`. |
| `subtleforms/extensions/enabled` | filter `( bool $enabled, string $slug )` | Whether an extension (for example `analytics`) is available in Settings. |

### Field types and uploads (PHP)

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/fields/register` | action `( FieldRegistry $registry )` | Register `picture_choice` with a `FieldDefinition`. Existing hook. |
| `subtleforms/fields/validate_value` | filter | Validate the type. Existing hook. Since 2.9.0 it also runs for `name_group` and `address_group`, so an add-on can check its own parts. |
| `subtleforms/fields/composite_parts` | filter `( array $parts, string $type )` | Add parts to the Name (`name_group`) or Address (`address_group`) field. Since 2.9.0. See "Parts of the Address field" below. |
| `subtleforms/uploads/max_files` | filter `( int $max, array $field )` | How many files the control drawn for an upload field sends (1 to 20). The plugin's own upload field sends one; an add-on that draws the field with its own control (`registerFieldOverride`) returns how many that control sends. |
| `subtleforms/fields/inspector_controls` | filter `( array $controls, string $type )` | Change the settings controls of a field type. Since 2.7.2 this plugin ships no `multiple` control on file uploads; an add-on adds its own toggle and `maxFiles` number here. |

Without Pro, a saved `picture_choice` is shown, checked and stored as a radio group, or as a multiple choice when `allowMultiple` is true. A saved multi-file upload accepts one file, and a request that posts more is refused with "You can attach up to 1 file". Nothing in the saved form JSON is changed.

### Country flags on the Address field (2.9.0)

This plugin holds the flag code and draws a flag beside each country in the Address field's Country sub-field, but it ships no control for it. An add-on switches it on:

- Declare the feature name `address_flags` in the `subtleforms/addon/features` filter (`ExtensionPoints::ADDRESS_FLAGS`). The plugin sends the declared names to the builder as `subtleformsAdmin.addonFeatures` and to a live form as `subtleformsFrontend.addonFeatures`, and `addonProvides( 'address_flags' )` reads them.
- Store a true boolean under the key `showFlags` on the `address_group` field (the key the Phone and Country fields already use). An add-on adds its own checkbox for it with `subtleforms/fields/inspector_controls`. A control that should show only while the Country part is drawn can use `'showWhen' => array( 'enable_country' => array( true, 1, '1', '' ) )`; the inspector resolves `enable_country` from the sub-field rows first.
- Without the declaration an address with `showFlags: true` still shows the two-letter code and loads no flag files. With it, the flag files load only for pages that have an address with the option on. Entries and exports are unchanged: the stored value stays the ISO code.

The level stays 3: this is an addition, so an add-on detects it by checking `ExtensionPoints::has( 'address_flags' )` before it declares the feature.

### Parts of the Address field (PHP and JavaScript, 2.9.0)

`subtleforms/fields/composite_parts` receives the built-in parts of `name_group` or `address_group` and the type. Return the list with your parts appended. Only appended parts are used: the built-in parts cannot be replaced, changed or removed, and a part whose `part`, `value` or `alias` is already taken is ignored. The result is read once per request.

A part is an array:

| Key | Meaning |
| --- | --- |
| `part` | Settings key in the field's `fields` map. Required, `/^[a-z][a-z0-9_]*$/`. |
| `value` | Key in the stored answer. Required, same pattern. |
| `alias` | An older answer key that is read for this part and kept as posted. |
| `label` | Name in the builder and above the input. |
| `toggleable`, `on` | Whether the builder can switch it off, and whether it starts on. |
| `optional` | Never demanded when the field is required. |
| `data` | `true` for a value the visitor does not type. See below. |
| `flags` | Older `enable_*` setting names that switch the part. |
| `auto`, `full`, `placeholder` | Browser autocomplete token, full width, placeholder. |

A part with `'data' => true` is stored with the answer and nothing else: no input is drawn for it, it is never required, the builder does not list it and it is left out of the text shown in the entry, emails, CSV and merge tags. `optional` is implied. The saved answer keeps only the `value` and `alias` keys of the field's parts; any other key posted is dropped.

```php
add_filter( 'subtleforms/fields/composite_parts', function ( $parts, $type ) {
	if ( 'address_group' === $type ) {
		$parts[] = array( 'part' => 'lat', 'value' => 'lat', 'data' => true );
		$parts[] = array( 'part' => 'lng', 'value' => 'lng', 'data' => true );
	}
	return $parts;
}, 10, 2 );

// Check them: validate_value runs for address_group.
add_filter( 'subtleforms/fields/validate_value', function ( $error, $type, $value ) {
	if ( 'address_group' === $type && isset( $value['lat'] ) && abs( (float) $value['lat'] ) > 90 ) {
		return __( 'The location is not valid.', 'subtleforms' );
	}
	return $error;
}, 10, 3 );
```

The browser needs the same list. `SubtleFormsExtend.registerCompositeParts( type, parts )` appends parts with the same shape and the same checks, so the public form, the builder's sub-field control and the check for empty required parts all see them. Register before forms mount, and feature-detect it: `typeof SubtleFormsExtend.registerCompositeParts === 'function'`. The built-in Address field keeps the other keys of the answer when a visitor types in a part, so a field override that sets `lat` and `lng` is not wiped.

Display text for an address comes from `AnswerFormatter::address( $value, $field )`: the non-empty, non-data parts in builder order (street, street line 2, city, state, postal code, country, then added parts in filter order) joined with ", ". It reads both the `value` and the `alias` key, so entries saved with `street`, `street2` or `postal` read the same. The privacy exporter still writes the raw answer.

### Conditional logic (PHP)

Free evaluates one group, all rules must match, with `equals`, `not_equals`, `contains`, `not_contains`, `empty`, `not_empty`, `greater_than` and `less_than`, on fields. Anything else (groups, "any", `starts_with`, `ends_with`, `in`, `not_in`, `between`, `before`, `after`, logic on steps, actions and confirmations) is ignored: the field is shown, the step is shown, the action runs and the default confirmation is used. The server never refuses a form because of rules it does not know.

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/logic/supports` | filter `( bool $supported, array $logic, string $scope )` | Return true when the add-on can evaluate this logic. |
| `subtleforms/logic/passes` | filter `( ?bool $result, array $logic, array $values, array $fields_by_key, string $scope, $engine )` | Return the outcome for logic Free cannot evaluate, or null to use the default. |
| `subtleforms/logic/evaluate_condition` | filter `( ?bool $result, mixed $value, string $operator, mixed $compare, mixed $compare2, array $field, $engine )` | Evaluate one operator Free does not know. |

Scopes are `field`, `step`, `action` and `confirmation`. `ConditionalLogic::logicPasses`, `hasLogic`, `isBasic`, `isSupported` and the value helpers are public for add-ons.

### Analytics (PHP)

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/submission/imported` | action `( int $id, int $formId, string $status, string $created_at )` | A submission was imported, so a counter can include it. |
| `subtleforms/form/deleted` | action `( int $id )` | A form was deleted, so the add-on removes its own rows. |
| `subtleforms/frontend/enqueued` | action | Enqueue the add-on front-end script. Existing hook. |

Counts already stored in the `subtleforms_stats` and `subtleforms_funnel` tables stay when the plugin is updated, and the add-on adopts them. `Settings::update` keeps stored keys it has no rule for, so the old `ext_analytics_*` values survive.

### JavaScript (`window.SubtleFormsExtend`)

| Function | Use |
| --- | --- |
| `registerFieldOverride( type, { applies( field, config ), component } )` | Replace the live renderer of a core type for some fields (Pro uses it for multi-file uploads). Since 2.9.0 the component gets `Fallback`, the built-in renderer of the type: render `<Fallback { ...props } />` with the props the override received to draw the built-in field and add to it (a map under the Address field). Overrides are skipped inside `Fallback`, so it cannot loop. Besides the field props the component gets `placeholder` and `valuePath`. |
| `registerCompositeParts( type, parts )` | Add parts to `name_group` or `address_group` in the browser. Same part shape and checks as the PHP filter `subtleforms/fields/composite_parts`; see "Parts of the Address field". Since 2.9.0. |
| `registerLogicExtension( { supports, passes, evaluateCondition } )` | Browser side of the logic hooks. Functions get a helpers object: `toText`, `listOf`, `norm`, `isNumeric`, `isEmptyValue`, `textEquals`, `countryEquals`, `readValue`, `today`, `evaluateCondition`. |
| `registerLogicEditor( Component )` | Replace the builder logic editor. It gets the editor props (`logic`, `availableFields`, `onChange`, `scope`, `disabled`, ...) plus `countries` (the country list for country rules) and `Fallback`, the free editor. |
| `registerSlotItem( slot, id, { component, order } )` | Add an item to a screen slot. |
| `getSlotItems( slot )` | Returns `[{ id, ...def }]` sorted by `order` then `id`, for add-ons that host their own slot. |
| `registerSettingsRedirect( from, to )` | Send an old Settings address (`#tab=...`) to its new place. |
| `registerAdminPage( slug, { component, title, description } )` | Draw an add-on submenu page inside the SubtleForms frame. |
| `SectionPanel`, `SectionHeader` | Components for a list of sections with a header each (see "Section panel and section header"). |
| `PageHeader`, `PageHeaderActions`, `DataTable`, `RowActions` | The page header every admin page uses, the table All Forms uses and its row actions (see "Page header, menu order and screens"). |
| `queryClient`, `useQuery`, `useMutation`, `useQueryClient`, `QueryClientProvider`, `useRestQuery( { key, path, staleTime } )` | The admin app's TanStack Query client and hooks, so an add-on caches its REST reads in the same cache and bundles no copy of its own (see "Shared data layer"). |
| `registerEmailMarketingService( slug, { label, icon, settingsComponent, formComponent } )` | Add a tile to Settings > Integrations > Email marketing, or replace the one of the same slug. `icon` is a component, `settingsComponent` draws the service's screen and `formComponent` its block in a form's panel. |
| `registerCrmService( slug, { label, icon, settingsComponent, formComponent } )` | Add a tile to Settings > Integrations > CRM, or replace the one of the same slug. The arguments are those of `registerEmailMarketingService`. Since 2.8.1; check `typeof SubtleFormsExtend.registerCrmService === 'function'` before calling it. |
| `registerFormMountHook( fn )` | `fn( { container, formId, config } )` runs when a form mounts on a page (view beacon, funnel tracker). |
| `registerFieldType`, `registerInspectorControl`, `registerCanvasPreview` | Existing. |

Slots: `reports.panels` and `dashboard.panels` (props: `forms`), `forms.list.column` (`{ component( form ), header, order }`), `footer.meta` (props: `version`), `settings.extensions` (id is the extension slug), `settings.tools` and `settings.logs` (id is the section id), `form.integrations` (props: `schema`, `integrations`, `patch`, `isReadOnly`, `fieldOptions`), `form.confirmations` (props: `schema`, `onMetadata`, `isReadOnly`), `form.settings.sections` (`{ component, title, description, icon, order, appliesTo( schema ) }`; props: `schema`, `onChange`, `onMetadata`, `isReadOnly`, `fields`), `builder.canvas.notes` (props: `schema`), `submission.panels` (props: `submission`, `meta`), `submission.actions` (props: `submission`), `entry.answer.after` (props: `fieldKey`, `value`, `field`, `fieldType`, `submission`), `email_marketing.service.settings` (props: `service`, `connected`), `email_marketing.service.form` (props: `service`, `connected`, `schema`, `config`, `patch`, `isReadOnly`, `fieldOptions`), `crm.service.settings` (props: `service`, `connected`) and `crm.service.form` (props: `service`, `connected`, `schema`, `config`, `patch`, `isReadOnly`, `fieldOptions`).

The front end dispatches the `subtleforms:submitted` event on `document` with `detail.formId` after a successful send. Field wrappers carry `data-sf-key` and steps carry `data-sf-step`, which Pro reads for the funnel.

## Script translations from a .mo file (PHP, 2.15.1)

WordPress reads script translations only from JSON files named after the script file. A site that translates an add-on with a plain .mo (Loco Translate without its JSON option) gets PHP texts translated and JavaScript texts in English. `\SubtleForms\Support\ScriptTranslations::fallback( string $handle, string $domain, string $path = '', array $strings = array() ): void` reads the .mo of your text domain and adds its texts to your script as locale data, before the script runs. The extension level stays 3.

| Argument | Use |
| --- | --- |
| `$handle` | A registered script handle. Call it after `wp_set_script_translations()`. |
| `$domain` | Your text domain. |
| `$path` | Your languages folder. `WP_LANG_DIR/plugins` is checked first, like `load_textdomain()`. |
| `$strings` | Msgids to send: strings, or arrays with `msgid` and optional `context`. Empty sends every entry of the domain. A list keeps the page small, so pass the texts the script uses. |

It does nothing on an en_US site, when WordPress finds a JSON file for the script, or when the domain has no .mo. A handle is served once per request. Feature-detect with `class_exists` or `is_callable`, because older versions do not have it:

```php
wp_set_script_translations( 'my-addon-admin', 'my-addon', MY_ADDON_DIR . 'languages' );
if ( is_callable( array( '\SubtleForms\Support\ScriptTranslations', 'fallback' ) ) ) {
	\SubtleForms\Support\ScriptTranslations::fallback( 'my-addon-admin', 'my-addon', MY_ADDON_DIR . 'languages' );
}
```

## Add-on boot and gate (PHP)

`SubtleForms\Support\FeatureGate` is the one gate in the container. An add-on sets its own pieces on it instead of replacing the container entry, so every service that already holds the gate sees them.

| Method | Use |
| --- | --- |
| `FeatureGate::setCapabilities( Capabilities $caps )` | Swap the capability map, for example after the add-on has added its `subtleforms/capabilities` filter. Since 2.7.1. |

Since 2.7.2 the gate only reads the capability map. It has no other setter, and an extra constructor argument is ignored. A `Capabilities` map rebuilds itself when callbacks are added to `subtleforms/capabilities` after it was built, so services that hold the gate see an add-on's keys. An add-on decides for itself which of its features are available.

## Submission store hooks (PHP, 2.7.2)

The submit route lets an add-on take part around storing the entry. The plugin reads only the generic keys named here and does nothing else with the add-on's data.

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/submit/before_store` | filter `( array\|WP_REST_Response $hold, int $formId, mixed $schema, array $payload, WP_REST_Request $request, ?array $logicValues )` | The last word before the entry is stored. Return a `WP_REST_Response` to refuse the submission, or an array (the "hold") that is handed back on the hooks below. The plugin reads `defer_actions` (bool: run only the Save step until `after_store` asks for the rest) and `context_meta` (array: values put on the SubmissionContext before the actions run). |
| `subtleforms/submit/after_store` | action `( int $submissionId, array $submission, array $hold, SubmissionContext $context )` | The entry with a hold is stored. Report with `$context->setMeta( 'store_result', array( ... ) )`: `status` (the entry status to store, default `completed`), `response` (a `WP_REST_Response` to answer the visitor with), `run_deferred` (run the actions that waited) and `context_meta` (values for those actions). |
| `subtleforms/submit/store_abandoned` | action `( array $hold, int $formId, int $submissionId )` | The entry with a hold is not stored after all (ID 0), or is stored as spam. Release what the hold keeps. |
| `subtleforms/submit/response` | filter `( array $response, int $submissionId, int $formId, array $hold )` | The JSON the browser gets after a successful submit. Add `redirect` to send the visitor to another page. |
| `subtleforms/submission/request_keys` | filter `( string[] $keys )` | Keys in a submission's `data` that are request values for your add-on, not answers. They are never stored, emailed or sent, and no field can use them as its ID. |
| `subtleforms/rest/public_routes` | filter `( string[] $routes )` | Exact REST routes visitors call while filling in a form (a request with a stale nonce is let through as a visitor). |

Deprecated since 2.7.2: `subtleforms/submit/price_order` (fired after `before_store` with the same arguments) and `subtleforms/submit/finish_order` (fired after `after_store` with status `saved` and after `store_abandoned` with status `abandoned`). They carry the same generic hold and nothing else; use the new names.

Entry statuses `payment_pending` and `payment_failed` stay valid stored values, so entries saved with them keep their labels and filters. The entry screen shows a payment an entry recorded (`meta.payment`) as it was saved when no add-on panel is registered in `submission.panels`.

A form with a saved `payment_*` field and no add-on that registers it is not shown to visitors ("This form is not available right now.") and does not accept entries.

## Delete notices (PHP, 2.12.0)

An add-on can add a warning to the confirm that opens before a permanent delete of forms, entries or the Trash. Since 2.18.0 it can also warn before entries move to the Trash: with a notice, a confirm opens first; without one, the entries move at once and can be restored with Undo.

| Item | Type | Use |
| --- | --- | --- |
| `subtleforms/delete/notices` | filter `( string[] $notices, array $context )` | Return the notices to show. `$context` is `type` (`forms`, `entries`, `trash`, or since 2.18.0 `move_to_trash`), `ids` (int[], empty for `trash`) and `form_id` (int or null, only for `trash` and for a view filtered by form). `forms`, `entries` and `trash` are deleted for good; `move_to_trash` entries can be restored, so check the type before you word a notice. Non-string and empty entries are dropped. Strings are plain text and are escaped on output. Since 2.12.0. |
| `POST subtleforms/v1/delete-notices` | REST route | Body `{ type, ids, form_id? }`. With `move_to_trash`, `match: true` and the filters of the entries list take the place of `ids` (up to 20,000 entries; since 2.18.0). Needs the same permission as deleting: an administrator with a valid REST nonce. Ids are cast to positive integers and capped at 500. Returns `{ data: { notices: string[] } }`. The admin app calls it with a 2 second limit; on a failure or a timeout the confirm opens without notices. Since 2.12.0. |
| `subtleforms/submissions/purged` | action `( array $context )` | The retention cleanup deleted entries in bulk. `$context['before']` is the UTC cutoff (`Y-m-d H:i:s`): entries created before it are gone. Not fired when no row was deleted. Per-entry hooks do not fire for this bulk delete, so an add-on that keeps an index of entries reconciles on this action. Since 2.12.0. |

```php
add_filter( 'subtleforms/delete/notices', function ( array $notices, array $context ) {
	if ( 'forms' === $context['type'] && my_addon_has_records( $context['ids'] ) ) {
		$notices[] = 'These forms have saved records. A copy is kept for your accounts.';
	}
	return $notices;
}, 10, 2 );

add_action( 'subtleforms/submissions/purged', function ( array $context ) {
	my_addon_reconcile( $context['before'] );
} );
```

## Spam time token (PHP)

The page carries a render ticket (`t1.<time>.<form id>.<signature>`), the same for every visitor of a cached page. It is never accepted for a submission. On first interaction the browser trades it with `POST /forms/{id}/spam-token` (rate limited per client address) for a single-use submit token (`s1.<time>.<form id>.<nonce>.<signature>`) that keeps the render time, so the minimum-time check still applies. `s2` is the same for a visitor whose page was open longer than two hours. A submit token is claimed on use; a replay is dropped like any other spam.

## Visitor IP (PHP and settings)

`SubtleForms\Security\ClientIp::get()` is the only place that reads `REMOTE_ADDR`. The rate limiter, the CAPTCHA check, uploads and the address stored on an entry all call it, so they agree. By default it returns `REMOTE_ADDR` and ignores forwarding headers, because a visitor can send any header. Two settings (Settings, Advanced, Visitor IP behind a proxy) let the site owner say which proxies to believe:

| Setting | Type | Use |
| --- | --- | --- |
| `trusted_proxy_cidrs` | array of strings | IP addresses or CIDR ranges (for example `10.0.0.0/8`). Only a request from one of these may name the visitor in `X-Forwarded-For`; the header is read from the right and skips trusted hops. Invalid entries are refused when saving. Default: empty. |
| `trust_cloudflare` | bool | Trust Cloudflare's published ranges and read `CF-Connecting-IP` from them. Default: false. |

| Hook | Type | Use |
| --- | --- | --- |
| `subtleforms/client_ip/trusted_proxies` | filter `( string[] $trusted )` | Change the trusted addresses and ranges, for example to read them from a host's configuration. |

## Time token route

A form page that stays open or is cached for hours holds an expired time token. The front end trades it for a fresh one just before it submits.

`POST /wp-json/subtleforms/v1/forms/{id}/spam-token` with `token` (the old token). It is public and rate limited. It answers `{ "data": { "spam_token": "..." } }` only for a validly signed token of that published form; a missing or forged token, or an unknown or unpublished form, gets 404, so a token can never be created from nothing.
