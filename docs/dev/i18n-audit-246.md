# Translation audit (#246)

Method: a pseudo-German .mo (every msgstr is "ÄÖ " plus the English text) built from a fresh POT, site and admin in de_DE, then every screen read for English text without the marker. Static grep of PHP and JS for texts outside `__()`, concatenated pieces and defaults saved at creation. Strings that belong to Pro and the add-ons are not listed here.

## Fixed in this change

| File:line | Text | Cause | Fix |
| --- | --- | --- | --- |
| resources/frontend/components/FieldRenderer.jsx:430, 555 | ", required" (screen reader label) | Literal, no `__()` | Wrapped |
| resources/shared/compositeParts.js (LABELS use) | First name, Street address, City, State, Postal code | Builder saves the English default label into the form; the stored value won over the translated one | A saved label equal to the English default shows translated; an edited one stays |
| resources/blocks/form/index.js | Block description in the inspector | Client copy of block.json is English and replaces the translated server copy | `_x()` with the block description context |
| src/Blocks/SubtleFormsBlock.php | Form preview texts in the block editor (Next, Form steps, Leave this field empty, indicates required fields) | Preview script got no .mo fallback strings | `translationFallback()` for the preview script, also when it is loaded later by the loader |
| resources/admin/pages/SubmissionDetailPage.jsx:32-40, 86-93 | Store Submission, Send Email, Call Webhook, Succeeded, Failed, Skipped, Started, Completed | Literals in lookup maps | Wrapped |
| src/Engine/Actions/EmailAction.php:22, WebhookAction.php:22, SaveAction.php:41 | Action labels | Literals | Wrapped |
| src/Support/Settings.php:49-50 via src/Frontend/FrontendAssets.php:147 | Success and error message | English default stored in settings, sent to the form as is | `DefaultTexts::render()` |
| src/Engine/Actions/EmailAction.php:60 | Email subject "New entry: {form_title}" and "Form submission" | English default stored in the form action | `DefaultTexts::render()`; creation paths use `DefaultTexts::translated()` (FormTemplates.php:705, Import/SchemaBuilder.php:353, 371) |
| src/Engine/Actions/EmailAction.php, src/Async/AsyncDispatcher.php, src/Api/OnboardingApi.php | Email text built and sent in whatever locale the request had (cron, REST, admin re-run) | No locale switch | `EmailLocale::run()` around building and sending; site locale, or the locale the form was submitted in for the visitor receipt when the context carries `submission_locale` |
| src/Api/SettingsApi.php:434, 438, 479, 483 | Validation errors for autosave interval and submission limit | Literals | Wrapped |
| resources/frontend/components/StepNavigation.jsx:15, ConversationalFormRenderer.jsx:685, fields/PhoneField.jsx:167, admin HeadersEditor.jsx:134, OptionsInspectorControl.jsx:43 | Step N, Question N, Country code, Remove header, Option N | Translated word glued to a number or name | `sprintf()` with translators comment |
| resources/admin/components/builder/inspector/controls/SubfieldInspectorControl.jsx:159, 187, 196; resources/admin/ui/ContextualTip.jsx:58 | Expand sub-field settings, Label, Placeholder, Dismiss tip | Literals | Wrapped |
| resources/admin/ui/feedback/normalizeError.js:40, 68; resources/admin/hooks/useDraftAutosave.js:255 | Request failed, unexpected error, changed somewhere else | Literals shown in notices | Wrapped |

## Left as is

- Log rows (`Step action:email:1: succeeded`, level names): data written by the pipeline, not interface text.
- Dates and month names drawn by the browser or WordPress date functions: follow the core language pack, not the plugin .mo.
- Texts drawn by Pro and the add-ons (dashboard and Reports panels, templates, payments, licence): their own packages. They reuse Free's text domain, so they translate once their scripts get the same .mo fallback.
- Form titles, field labels and answers typed by the owner or visitors.
- Strings the stored-default rule cannot see: a default that the owner edited by one character.

## Found by the German pass, fixed in the build

- bin/build-frontend-strings.js: the front-end strings list left out `resources/shared`, so texts used by the form from there (name and address part labels, required marks) never reached a site that has only a .mo. Fixed by reading `shared` for the front end too.
