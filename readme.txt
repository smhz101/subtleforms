=== SubtleForms – Contact Form, Multi-Step & Conversational Form Builder ===
Contributors: subtleforms, smhz101
Tags: form builder, contact form, conversational form, multi-step form, conditional logic
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 8.1
Stable tag: 2.17.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Subtle Forms is a drag and drop form builder for contact forms, multi-step forms and conversational forms, with every entry in a clean inbox.

== Description ==

SubtleForms (Subtle Forms) is a drag and drop form builder for WordPress. You build on a canvas that looks like the live form, publish with a shortcode or the SubtleForms block, and read every entry in an inbox inside wp-admin. One builder makes regular, multi-step and conversational forms, and everything described here is in this plugin and works without an account or a licence.

https://www.youtube.com/watch?v=NBc4yT3h7NQ

More tutorials on the [SubtleForms YouTube channel](https://www.youtube.com/@subtleforms).

= Everything in the free plugin =

* Visual drag and drop builder with a live canvas and undo
* Regular, multi-step and conversational (one question at a time) forms
* 40 field types, including file and image uploads, tabs and accordions
* 12 ready-made templates, plus a blank form
* Field widths to place fields side by side
* Conditional logic: show or hide a field based on other answers
* Appearance presets, or custom colours and fonts that start from your theme
* Desktop, tablet and mobile preview
* The SubtleForms block and a shortcode
* Entries inbox with search, filters, stars, flags, notes and a Trash
* Reports with a chart of recent submissions
* Email notifications with merge tags, plain text or HTML
* Confirmation message or redirect after submit
* Open and close dates, entry limits and logged-in-only forms
* CSV export of entries, JSON export and import of forms and entries
* Honeypot, minimum time and rate limiting on every form
* Optional Google reCAPTCHA, hCaptcha or Cloudflare Turnstile
* Full integration support for Mailchimp, Brevo, Kit, MailPoet, HubSpot and webhooks
* Import forms from Contact Form 7, Gravity Forms, Fluent Forms, WPForms and Ninja Forms
* Data retention settings and WordPress personal data export and erase support
* Translation ready, with an RTL stylesheet

= Three form types, one builder =

Start with a regular form that shows every field on one page. Add a Page Break and the same form becomes multi-step, with progress shown to the visitor. Switch to conversational and visitors answer one question at a time, full screen, then review their answers before they send. You change the type in the form settings and keep your fields.

= Drag and drop builder =

The field library is on the left, the canvas in the middle and the settings for the selected field on the right. The canvas shows the form as visitors see it, so there is no separate preview step to trust. Drag a field from the library, click it to add it after the current one, or press the slash key to search the library. Undo is in the header, and the Preview tab shows the form at desktop, tablet and mobile widths.

= Fields included =

* **Basic:** Text, Paragraph, Email, Number, Phone, Website, Name, Address and Password
* **Choices:** Dropdown, Radio buttons, Checkboxes, Single checkbox, Toggle, Country, Chained select and Consent
* **Date and time, and more:** Date, Time, Date and time, Rating, Opinion scale, NPS, Slider, Matrix, Colour picker, Rich text and Hidden
* **Uploads:** File and image uploads, with allowed types and size limits, kept private and downloaded by admins only
* **Layout:** Section heading, Custom HTML, Notice, Page Break, Repeater, Tabs and Accordion
* **Spam protection:** reCAPTCHA, hCaptcha and Turnstile fields

= Ready-made templates =

Start from a template and change what you need: Contact Form, Simple Contact, Contact + Attachment, Lead Capture, Newsletter, Newsletter Sign-Up, Free Resource Download, Product Feedback, Website Feedback, Customer Satisfaction (CSAT), RSVP and Bug Report. Or start with a blank form.

= Conditional logic =

Show or hide a field when other answers match. Hidden fields are not validated or saved, in the browser and on the server, so a hidden required field never blocks a submission.

= Entries inbox and reports =

Entries arrive in an inbox with tabs, search, filters and a reading pane. Mark entries read or unread, star or flag them, add notes, resend notifications, and move them to the Trash, one at a time or in bulk. The SubtleForms menu shows how many entries are unread, and Reports show a chart of recent submissions. Export entries as CSV whenever you need them.

= Notifications and integrations =

Send an email after each entry to the people you choose, with merge tags such as {all_fields} and {field:email}, in plain text or HTML. After submit, show a confirmation message or send visitors to another page. SubtleForms has full integration support for Mailchimp, Brevo, Kit, MailPoet, HubSpot and webhooks, set up under Settings, Integrations and switched on per form.

= Looks like your site =

Pick an appearance preset, or switch to custom mode and set colours, fonts, fields and buttons with controls that start from your theme. Or let the form inherit the look of your active theme. You get a warning when text and background colours do not have enough contrast.

= Fast and light =

SubtleForms adds its scripts and styles only to pages that contain a form, and loads the code for bigger fields such as date pickers, uploads and conversational forms only when a form uses them. For a simple contact form, the plugin's own JavaScript is about 35 KB and its stylesheet about 11 KB, both gzip-compressed.

= Spam protection and privacy =

Every form has a honeypot, a minimum time check and rate limiting, with no setup. You can add Google reCAPTCHA, hCaptcha or Cloudflare Turnstile under Settings, Security and privacy. Choose how long entries are kept, and use the WordPress personal data export and erase tools for a person's entries. SubtleForms sends no usage data or telemetry.

= Move from another form plugin =

Under Settings, Tools, Migrate, copy forms you made with Contact Form 7, Gravity Forms, Fluent Forms, WPForms or Ninja Forms. Forms arrive as drafts with their fields, rules, choices, notifications and thank-you message, and your original forms are not changed.

= Accessible and translation ready =

Fields have labels, errors are announced and tied to their fields, and dropdown, country, phone and date fields work with the keyboard. The plugin loads an RTL stylesheet for right-to-left sites and includes a translation template.

= SubtleForms Pro =

SubtleForms Pro is a separate plugin sold at [subtleforms.com/pro](https://subtleforms.com/pro/). It adds more fields, advanced conditional logic, form analytics, payments, more integrations, entry PDFs and more templates.

= Documentation, tutorials and support =

* Documentation: [subtleforms.com/docs](https://subtleforms.com/docs/)
* Video tutorials: [youtube.com/@subtleforms](https://www.youtube.com/@subtleforms)
* Support forum: [wordpress.org/support/plugin/subtleforms](https://wordpress.org/support/plugin/subtleforms/)

== Installation ==

1. In wp-admin, go to Plugins, Add New, search for "SubtleForms", then click Install Now and Activate.
2. Go to SubtleForms, Add New, and start from a template or a blank form.
3. Build the form on the canvas, set where notifications go, and click Publish.
4. Add the form to a page with the SubtleForms block, or paste the shortcode `[subtleforms id="123"]` where you want it.

The video at the top of this page shows these steps.

== Frequently Asked Questions ==

= Do I need to know how to code? =

No. You build forms by dragging fields onto a canvas and setting options in panels.

= Will SubtleForms slow down my site? =

No. It loads its scripts and styles only on pages that contain a form, and the code for bigger fields only when a form uses them.

= How do I add a form to a page? =

Publish the form, then add the SubtleForms block in the block editor, or paste the shortcode shown in SubtleForms, All Forms, for example `[subtleforms id="123"]`.

= Does it work with my theme and page builders? =

The block works in the block editor, and the shortcode works anywhere WordPress runs shortcodes. A form can follow its own appearance preset or inherit your theme's colours and fonts.

= Can I build multi-step or conversational forms? =

Yes. Add a Page Break between fields for a multi-step form, or choose Conversational as the form type to ask one question at a time.

= Can I connect my email marketing or CRM tool? =

Yes. Mailchimp, Brevo, Kit, MailPoet and HubSpot are supported, and webhooks send entries to any other service. Connect them under SubtleForms, Settings, Integrations.

= Can I import my forms from another plugin? =

Yes, from Contact Form 7, Gravity Forms, Fluent Forms, WPForms and Ninja Forms, under SubtleForms, Settings, Tools, Migrate.

= How do I stop spam? =

Every form has a honeypot, a minimum time check and rate limiting. You can also turn on one CAPTCHA provider under SubtleForms, Settings, Security and privacy.

= Does SubtleForms contact any outside server? =

Not by default. It only contacts the services you turn on yourself, listed under External services. It sends no usage data or telemetry.

= Are uploaded files private on nginx? =

Files are saved under a folder with a random name and served to admins only. Apache and IIS also get rules that deny direct access. On nginx, add `location ~* /wp-content/uploads/subtleforms-uploads { deny all; }` to your server block.

= Where can I get help? =

Watch the tutorials on [YouTube](https://www.youtube.com/@subtleforms), read the [documentation](https://subtleforms.com/docs/), or ask in the [support forum](https://wordpress.org/support/plugin/subtleforms/).

== External services ==

SubtleForms works without any external service. Each service below is used only after a site administrator turns it on, and only for that site's forms.

= Google reCAPTCHA =

Spam check. The form page loads the script from google.com, and on submit the site sends the response token and the visitor's IP address to https://www.google.com/recaptcha/api/siteverify. [Terms of Service](https://policies.google.com/terms), [Privacy Policy](https://policies.google.com/privacy).

= hCaptcha =

Spam check. The form page loads the script from js.hcaptcha.com, and on submit the site sends the response token and the visitor's IP address to https://hcaptcha.com/siteverify. [Terms of Service](https://www.hcaptcha.com/terms), [Privacy Policy](https://www.hcaptcha.com/privacy).

= Cloudflare Turnstile =

Spam check. The form page loads the script from challenges.cloudflare.com, and on submit the site sends the response token and the visitor's IP address to https://challenges.cloudflare.com/turnstile/v0/siteverify. [Terms of Use](https://www.cloudflare.com/website-terms/), [Privacy Policy](https://www.cloudflare.com/privacypolicy/).

= Mailchimp, Brevo and Kit =

After an entry is saved, the site sends the email address, the answers the administrator mapped, tags and subscription status to the connected service: https://<data center>.api.mailchimp.com, https://api.brevo.com or https://api.kit.com. Mailchimp [Terms of Use](https://mailchimp.com/legal/terms/), [Privacy Policy](https://www.intuit.com/privacy/statement/); Brevo [Terms of Use](https://www.brevo.com/legal/termsofuse/), [Privacy Policy](https://www.brevo.com/legal/privacypolicy/); Kit [Terms of Service](https://kit.com/terms), [Privacy Policy](https://kit.com/privacy).

= HubSpot =

After an entry is saved, the site sends the email address and the answers the administrator mapped to https://api.hubapi.com to create or update a contact. [Terms of Service](https://legal.hubspot.com/terms-of-service), [Privacy Policy](https://legal.hubspot.com/privacy-policy).

= Webhooks =

Each entry is sent as JSON only to the URL the administrator enters.

== Screenshots ==

1. The form builder with the field library, canvas and field settings.
2. Conditional logic for a field.
3. A multi-step form on the live site.
4. A conversational form on the live site.
5. The submissions inbox with an entry open in the reading pane.
6. The form preview with appearance presets.

== Changelog ==

= 2.17.0 - 2026-12-28 =
* Change: The update adds a unique index to the form versions table and a small table for used submit tokens. No saved form or entry is removed.
* Fix: Every saved version of a form now has its own version number, also when the form is saved twice at the same moment, and the update gives versions that shared a number a new one without removing any saved form or entry.
* Fix: Entry limits and the per-visitor submission limit now hold when several entries arrive at the same moment, and a form sent twice at the same moment is stored once.
* Fix: With the delete behaviour set to Hard, deleting an entry or a form now says it is permanent and asks first, and the builder follows the autosave settings.
* Fix: Messages at the bottom of the admin screens, with their Undo button, are inside the window again.

= 2.16.3 - 2026-12-22 =
* Security: The no-JavaScript submit path no longer keeps sensitive field values.
* Security: Imported rich text is now sanitised the same way as submitted text.

= 2.16.2 - 2026-12-11 =
* Fix: Export CSV on an empty, fully loaded Submissions tab shows the "Nothing to export" dialog at once, without a trip to the server.

= 2.16.1 - 2026-12-10 =
* Change: Admin screens have softer corners and a clearer focus ring, and use your admin colour scheme throughout.
* Change: Settings > Display is grouped into clear cards.
* Change: Settings > Email is grouped into clear cards.
* Change: Settings > General is grouped into clear cards.
* Change: Settings > Integrations is a hub of tiles that open each connection on its own screen, made of full-width cards like the other Settings tabs. The webhook signing secret is a row with a status badge and is never shown after saving, and disconnecting a service asks first.
* Change: Settings > Logs shows each log as a tab with one card: filters, the table and the pages together, and a detail view for each entry. Add-on log sections get the same card, with padding, or edge to edge with `flush`.
* Change: Settings > Security and privacy is grouped into clear cards, and saved secret keys stay hidden until you choose Replace, so password managers no longer fill them.
* Change: Settings > Tools is rebuilt as a row of tabs with full-width cards: a scrolling forms list with Select all and a live count, a plugin chooser with a scrolling forms list, and a centred drop zone for export files.
* Fix: The label of a field with an error is red again, on WordPress 7.2.
* Fix: Text on SubtleForms accent buttons is pure white again, so it is readable on every admin colour scheme.
* Fix: The focus ring on admin fields, checkboxes, radios and switches looks the same on WordPress 7.2 as on earlier versions.

= 2.16.0 - 2026-12-05 =
* New: Add-on settings tabs can use the shared save bar, and Settings warns before leaving unsaved changes. The Settings header and section list stay in view while you scroll.
* New: The design system shares the WordPress buttons and form controls with add-ons, so add-ons look the same as SubtleForms.
* New: A dismissible request to rate SubtleForms on WordPress.org, shown to admins on the Dashboard and Forms list after 14 days and 10 entries. It stays until they rate, say they already did or pick Maybe later, and Maybe later brings it back at most twice, 30 days apart. A site can turn it off with the subtleforms_review_prompt_enabled filter.
* Change: Add-ons can use the same Modal, ConfirmModal, useConfirm and useNotices as SubtleForms, and the admin now has one notice system.
* Security: Updated react-router and joi to patched versions, plus development tool updates.

= 2.15.1 - 2026-12-04 =
* Fix: Add-ons can use the .mo fallback for JavaScript translations: `\SubtleForms\Support\ScriptTranslations::fallback()` adds the texts of their own text domain to a script when no JSON file exists. Free uses it for its own scripts with no change in output.

= 2.15.0 - 2026-12-03 =
* New: Add-on views can draw the same list as Submissions: the table, toolbar, footer, selection bar, entry panel, avatar, status chip, relative time and empty state are on `window.SubtleFormsExtend.ui`, and the Submissions list uses them too.
* New: The add-on UI kit has PanelHeader and PanelActions, the heading and action bar of the Submissions entry panel, and SplitPanel takes `meta` and `toolbar`. SearchInput is as wide as the Submissions search box.
* New: Add-ons can add a block under the confirmation message after a form is sent, with the form, the entry and the answers (without sensitive fields).

= 2.14.0 - 2026-12-02 =
* New: Add-ons can listen to a published form, prefill it before it is drawn, add buttons beside Submit and Next, add a notice or panel below them, and add a tab to the Submissions screen.

= 2.13.0 - 2026-12-01 =
* New: SubtleForms now ships a Loco Translate bundle config, and the admin app and block editor texts are translated from the site .mo file (for example one made with Loco Translate) when no JavaScript translation file exists.
* New: The visitor's receipt is sent in the language the form was submitted in, also when the email is queued and sent later. The entry keeps the language when it differs from the site language, and the entry detail shows it.
* New: Add-ons can add badges and columns to each entry in the Submissions list, through the `subtleforms/submissions/list_items` filter and the `submissions.row.badges` and `submissions.columns` slots.
* Change: The Submissions screen no longer loads every form when it opens. The form names load in one light request when you open the filters.
* Change: The File upload and Image upload settings now show Max file size as a number with a KB, MB or GB unit, with your server limit under it and a warning above it, and Allowed file types as a picker with suggestions and quick buttons for all images or all documents. An empty max size now means the server limit. Saved forms are unchanged.
* Change: Upload fields have clearer drop zone states, check size and type before sending, show progress with cancel and retry, and preview each file with a thumbnail or icon.
* Change: The uploads privacy notice now shows only when a live form has a File upload or Image upload field, in plainer words. The builder adds a short note in the upload field settings on a server where uploaded files are not private. Site Health is unchanged.
* Fix: Texts that a translation could not reach now translate: required marks, name and address part labels, the form preview in the block editor, pipeline step names, saved default messages and email subjects, and the language of emails sent from cron.
* Fix: A single-file upload field now replaces its file when a new one is picked or dropped, says "Drop a file here" when it takes one file, and shows whole sizes without ".0".

= 2.12.1 - 2026-11-30 =
* Change: WPML and Polylang support is included in the Pro plan.
* Fix: Front-end form texts are now translated from the site .mo file (for example one made with Loco Translate) when no JavaScript translation file exists.

= 2.12.0 - 2026-11-30 =
* New: Add-ons can add notices to the confirm before a permanent delete, and hear when the retention cleanup deletes entries.
* New: Add-ons can list an email marketing service with a client class and this plugin connects, sends and logs it like Mailchimp or Kit.
* New: The Extensions page shows the extension image from the catalog on each card, falling back to the icon.
* New: New Extensions page lists what each plan adds to SubtleForms.
* Change: The Extensions page shows extensions as cards with search, tabs and filters.
* Change: Help sections on connection screens now start closed, show a lightbulb and span the full width, and an add-on email service can give a `logo` address that is shown in its tile.
* Fix: A wrong account URL for an email marketing service is reported even when the API key is also wrong.
* Fix: The uploads privacy notice and Site Health result now show their steps in the right order (explain, fix, then check again) and give the fix for the server in use: an nginx rule, an Apache or LiteSpeed .htaccess note, or both when the server is unknown.
* Security: API keys and secrets are now stored encrypted, including a CAPTCHA field's own secret key, which is also left out of form exports, and a saved secret that can no longer be read is treated as missing and asked for again.

= 2.11.1 - 2026-11-27 =
* Fix: Editing a phone number in the middle no longer moves the cursor to the end.
* Fix: Password fields with Require confirmation now work inside a repeater.
* Fix: The Upgrade to Pro menu item fills the menu width with its label centred.

= 2.11.0 - 2026-11-26 =
* New: The form block settings have an "Edit this form" link under the form picker that opens the builder in a new tab, and the picker has more space above the toggles.
* New: The Password field can require an uppercase letter, a lowercase letter, a number or a symbol, and a minimum strength. The strength meter is now a coloured four-step bar, with a checklist of the rules.
* New: The Phone field has ready-made input masks: US and Canada, 999-999-9999, UK, Australia, India and international. "Phone" is now called "Automatic (by country)" on Phone fields.
* Change: With Require confirmation on, "The passwords do not match." now shows under the confirm password input while the visitor types, and goes away as soon as the two match.
* Fix: Checkbox, radio and multiple choice options in the builder canvas are tighter and match the frontend: 16px controls, 14px text and a 6px gap between rows.
* Fix: A password field with "Require confirmation" now sends the confirmation with the form, so matching passwords go through and a mismatch or an empty confirmation is blocked.
* Fix: The time, date and time, and colour fields now look finished: labelled hour and minute columns with Now and Done buttons, and a colour field that matches the other inputs.
* Fix: A form block written as a self-closing comment, for example by hand, with WP-CLI or from a pattern, no longer shows "Block contains unexpected or invalid content" in the editor.

The full history is in changelog.txt in the plugin folder.

== Upgrade Notice ==

= 2.11.1 =
Fixes Password fields with Require confirmation inside a repeater and keeps the cursor in place when editing a phone number. Recommended for everyone.

= 2.11.0 =
Password rules with a strength meter, ready-made phone masks and finished time and colour pickers. Fixes Password fields with Require confirmation, which could not be sent. Recommended for everyone.

= 2.10.0 =
Spam no longer counts in All, Read and Unread, bulk actions can cover every matching entry, answers survive a page reload, and a Site Health check flags uploaded files that can be opened from the web, for example on nginx. Recommended for everyone.

= 2.9.0 =
Adds Tabs and Accordion layout fields, new appearance themes and a typed date and time picker.

= 2.8.1 =
Fixes lost or cut-off answers (a "<" in an answer, very long browser user agents), emails that could be dropped when WP-Cron ran late, duplicate entries from double clicks and large CSV exports, and includes a security fix for the Rich Text field. Recommended for everyone.
