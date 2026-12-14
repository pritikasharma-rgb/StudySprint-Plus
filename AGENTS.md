# Working on StudySprint+

StudySprint+ is a static, local-first student workspace. Extend the existing app in small increments. Use fictional records for development, demos and screenshots. The student should be able to explain each calculation and change it. Document AI contributions in AI_ASSISTANCE.md. Commits, pushes and deployment each need explicit user permission.

## Start and test

Run the following from the project root. The app runs from the shipped HTML, CSS and JavaScript. Python serves those files during development.

```sh
python -m http.server 8123 --bind 127.0.0.1
```

Open http://127.0.0.1:8123/. Keep the server running for the last three suites. Use a disposable browser profile for destructive checks. On Windows, `py` and `npm.cmd` are alternatives to `python` and `npm`.

```sh
npm test
npm run test:ui
npm run test:data
python tests/release_check.py
```

Unit tests use Node built-ins. The two UI suites require a resolvable test-only jsdom install. An isolated npm prefix with NODE_PATH pointing to its node_modules works. Read the output because missing jsdom prints a skip and exits successfully. The release harness needs the Python playwright package and its matching browser (`python -m playwright install chromium`). All three HTTP harnesses accept a base URL argument. Save actual counts and skip reasons. For major changes run all four suites and add coverage for the changed behavior. Use real Chromium for CSP, offline reload and print. Check changed layouts on phone, tablet and desktop, with keyboard navigation and all seven themes.

Tailwind 4.1.10 and its CLI are development tools. Run `npm install` and `npm run build:css` only when regenerating the checked-in utilities from css/tailwind.input.css. Retain the Tailwind licence.

## Where changes belong

| Responsibility | Entry points and conventions |
|---|---|
| Boot and routes | index.html holds the shell, view IDs, links and dialogs. theme-boot.js runs early. Deferred classic scripts run in document order with app.js last. The app owns state, hash navigation, title, breadcrumb, confirmations and the bridge passed to feature modules. |
| Domain rules | core.js handles sessions, local calendar dates, goals and summaries. plus-core.js handles planner records, calendar, revision, cards, analytics and timer transitions. intelligence.js handles syllabus, layout and plan ranking. toolkit-core.js validates toolkit records and computes marks. backup-core.js and report-core.js handle retention and report calculations. Keep these modules callable from Node and the browser. |
| Rendering and events | render.js owns overview, history and insights. plus.js handles planner, focus, review, cards, analytics and import. experience.js owns the palette, layout, tour, undo, chapters and plan. toolkit.js owns toolkit tabs, subject normalization, Zen mode and the selectable time chart. report.js, backup.js and pwa.js own their respective UI. icons.js paints local SVGs. |
| Styling | Layer the bundled utilities, styles.css, plus.css, experience.css, toolkit.css and report.css in the existing order. Reuse theme tokens, original icons, native controls, keyboard focus and reduced-motion styles. Preserve A4 print rules and the handcrafted visual identity. |

## Persistence and compatibility

- Keep the origin-local workspace key `studysprint.v1`. Its actual slices are entries, goalHours, tasks, exams, cards, timer, chapters, dailyPlan, layout and toolRecords. Timetable rows and saved subjects are kinds of toolRecords alongside notes, formulas, mistakes and resources. Marks calculations and single-record undo are transient.
- Use the bridge to mutate state. storage.js validates reads and reconstructed data using the domain validators. Writes serialize the whole workspace. Preserve stable record IDs, local date strings, case-insensitive subject matching and optional defaults for older data. Add new fields to defaults, validators, round-trip tests and both export paths together. Preserve JSON import versions 1–5 and the current version-5 export until a deliberate format change.
- Keep the theme under `studysprint.theme` and recovery history under `studysprint.backups.v1`. Snapshots and theme are outside workspace exports. Route destructive replacements through the existing confirmation and StudyBackup.protect path. Exercise quota failures on both the workspace and the history key. Preserve retryable drafts and confirmations when persistence throws. See the handover for release verification and remaining limitations.
- Preserve all thirteen existing view entry points, including legacy hashes, palette commands and manifest shortcuts as navigation evolves. Maintain all seven theme IDs (light, dark, midnight, mocha, ocean, paper, rosewood). Activity heatmaps were deliberately removed.
- Keep the rolling seven-local-date goal, session history and filters, weakest-subject ties and inactivity alerts. Keep plan checkmarks independent of session logs and task completion. Explain new algorithms with an example and a boundary case in ARCHITECTURE.md.

## Security, offline and submission

Use local scripts and assets. Preserve the HTML CSP and corresponding Vercel headers, including the header-only framing protection. Escape untrusted template values, validate resource URLs and preserve CSV formula escaping. Keep all functionality client-side without accounts, paid APIs or runtime packages.

When shipping shell changes, update the precache list and worker version together. Check an offline reload and save after a controlled online visit. Exercise upgrades from an older shell. Keep notification permissions optional and describe closed-browser delivery accurately.

The README maps six StudySprint requirements to features. Preserve that mapping and verify submission details against the organizer's actual screening guide. The December handover records the available evidence and proposed work in [the audit](docs/HANDOVER.md).
