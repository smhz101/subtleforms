# SubtleForms: standing rules

These rules apply to every change in this repository. Claude is the only author; there is no other contributor to hand packages to.

## Which workflow
- Ordinary feature and fix work: branch `fix/<slug>` or `feat/<slug>` from `main` and open the pull request into `main`, as docs/dev/RELEASING.md says. No package ID or ledger row is needed.
- Package work is work that comes from a file in docs/dev/packages/. Only package work uses the `pkg/<PACKAGE-ID>` branch, the package file, one commit per bug ID and the bug ledger, as described below.
- `release/<version>` is branched from `main` after every pull request for that version is merged.

## Package work
Before starting any package, open docs/dev/bug-ledger.csv and read the `status` and `fixed_in` columns. A bug marked `fixed` is not redone. If a package file still says "Still open" for it, the ledger is right and the package file is stale.

Work on ONE package at a time. The package file in docs/dev/packages/ is your whole task. Do not audit, refactor, rename or "improve" anything outside it.

### Read only what you need
- Your package file lists every bug with repro, expected result, actual result and likely cause (file:line from 2.3.3 or 2.3.8; line numbers may have moved, search for the function).
- Open the full QA report in docs/dev/qa/ only if a bug row is unclear. Evidence paths in those reports point to the auditor's machine and are not in this repo.
- docs/dev/bug-ledger.csv maps every bug ID to its release and package. Never work on IDs that are not in your package.

## Branch and commits
- Ordinary work: branch `fix/<slug>` or `feat/<slug>` from `main`; open the pull request into `main` when done.
- Package work: branch `pkg/<PACKAGE-ID>` from the release branch named in the package file. One commit per bug ID (or per tightly related group), message: `<ID>[, <ID>]: <what changed, plain sentence>`. Open the pull request into that branch when done.
- Never commit build/, dist/, node_modules/, vendor/ or playwright-report/. Never push to main.
- Merge only when docs/dev/MERGING.md is satisfied: every check green, no conflicts, every review comment answered. Release pull requests also need current POT files (`bin/make-pot.sh`). If any of it is not true, the pull request waits.
- No AI or tool attribution anywhere in git or GitHub: no `Co-Authored-By` lines, no "Generated with" or "Created by" lines, no tool or model names in commit messages, PR titles or PR bodies. Write them as plain notes from the team.

## Code rules
- PHP 8.1+, WordPress coding standards, namespace `SubtleForms\`, prefix `subtleforms_` for globals, options, transients, hooks (`subtleforms/...` for new hooks), handles. Text domain `subtleforms` in PHP and JS.
- Sanitize input, escape output, nonces and capability checks on every route and admin action, `$wpdb->prepare` (use `%i` for identifiers). Server checks whatever the browser checks.
- Admin UI: @wordpress/components and existing `--sf-*` tokens. Front end: `--subtleforms-*` tokens. Sentence case. Plain words. No em dashes anywhere (code comments, UI copy, readme, changelog).
- Do not add dependencies. Do not change the database schema unless the package or the owner's request says so.

## Done means
1. Every bug (for package work, every bug ID in the package) is fixed at its cause, with a regression test that failed before and passes now (PHPUnit `tests/unit` or `tests/wp`, Jest next to the file, or Playwright `tests/browser`). Pure copy or CSS fixes may use a Jest snapshot or Playwright assertion instead.
2. These pass: `vendor/bin/phpunit --testsuite unit`, `npx jest`, `npm run lint:js` if present, `npm run build:all`. Run the Playwright specs you touched or added against wp-env (`npx wp-env start`).
3. Ledger (package work only): do NOT edit docs/dev/bug-ledger.csv in a pull request. Add ONE new file `docs/dev/ledger-updates/<slug>.csv` with the full replacement row for each bug you fixed (same columns as the ledger, no header line), with `status` `fixed` and `fixed_in` set to the pull request number and release. The release pull request merges these files into the ledger with `bin/merge-ledger-updates.sh`, which replaces a row with the same ID or appends a new one.
4. Changelog: add ONE new file `docs/dev/changes/unreleased/<short-branch-slug>.md` with the first line `type: Added|Changed|Fixed|Security` and one plain sentence below it (format in docs/dev/changes/README.md). A pull request with no user-visible change adds none.

## Files only a release pull request edits
Feature and fix pull requests must NOT edit `docs/dev/bug-ledger.csv`, `readme.txt`, `changelog.txt`, `docs/dev/releases/`, the version in `subtleforms.php` or `package.json`, or `languages/*.pot`. Two pull requests that edit those lines conflict on every merge. The release pull request (`release/<version>`) bumps the version, runs `bin/compile-changes.sh <version> --apply` and regenerates the POT as its last step. The exact commands are in docs/dev/RELEASING.md. The `POT freshness check` fails a stale POT only for pull requests from a `release/*` branch; elsewhere (other pull requests, pushes to main) it only warns, and a failing extraction always fails.

## Report for package work (keep it short; this is the only thing to write back)
```
Package: <ID>   Branch: pkg/<ID>   PR: <url>
Fixed: <ID> <one line each>
Tests added: <files>  Results: unit <n>/<n>, jest <n>/<n>, playwright <specs: pass/fail>
Not fixed: <ID> <reason>   (empty if none)
Touched outside package: <files and why>   (empty if none)
```
