# StudySprint+ · v2.2.4

Plan a study day, focus on one topic and see what needs revision. StudySprint+ runs locally in your browser with seven themes, offline access and JSON backups.

## Try it in two minutes

- **Explore demo** loads fictional lessons, tasks, exams and study records. Open **Today** to see the next task and compare study time with the weekly goal.
- **Start fresh** opens a skippable walkthrough without adding records. Press Escape to pause. **Help** lets you resume, replay or load the sample later. Loading samples replaces existing records after confirmation and a safety snapshot.

On desktop, use the menu button to switch between expanded and compact navigation. Unpin to auto-hide the sidebar. Move to the left edge or use the menu button to reveal it, and press Escape to dismiss it. Pin to return to the previous width.

![Desktop welcome](docs/v2.2.4-desktop.png)

| First launch | Planner calendar |
| --- | --- |
| ![First launch choices](docs/v2.2.4-mobile.png) | ![Class 9 tasks and exams](docs/v2.2.3-calendar.png) |

## From a task to a review

1. Open **Planner → Calendar** to check deadlines. Add a timed task and choose a reminder. Keep the app open for delivery.
2. In **Today → Daily plan**, choose your available time and generate a schedule. Lock blocks you want to keep when rescheduling.
3. Start **Focus** from a block. Log the completed session and rate your confidence to set the next review date in **Revision**.
4. Check **Progress** for subject totals and trends. **Toolkit** keeps your timetable, notes and formulas together.

## Start the website

Extract the ZIP, open the `StudySprint-Plus` folder in VS Code, and open a terminal there. Run:

```sh
python -m http.server 8000
```

On Windows, use `py -m http.server 8000` if `python` is not recognised. Open `http://localhost:8000`. Python only serves the static files during local development; it is not a backend. Node.js is not required to run the app. All CSS and icons are bundled. On first open, choose **Explore demo** or **Start fresh**. You can also load the sample later from the empty state or Settings.

### Install it as an app (PWA)

On `localhost` or any HTTPS host, an **Install app** button appears in the top bar when the browser supports installation. Installed, it opens in its own window and works offline: the service worker caches the app shell on first visit. A small **Offline** pill appears in the top bar when the connection drops — records still save locally. When a new version is deployed, a banner offers Reload; nothing updates silently mid-session. The service worker is never registered on `file://`, where the rest of the app still works.

### Deploy as a static Vercel site

If eligible to use the hosting provider, create a public GitHub repository with the contents of this folder (not the ZIP itself). Import that repository in Vercel. Use the **Other** framework preset, disable the build command or leave it empty, use `.` as the output directory, and leave the install command blank/override it with no install if available. There are no serverless functions. Verify the result from a private browser window and on a phone. Hosting and account eligibility are subject to provider terms. No live deployment was performed for this starter.

Browser storage is per origin and browser profile. Data from localhost does not automatically appear on Vercel or another device. Use the JSON backup to transfer fictional records. On the same origin, existing v0.1/v1.0/v1.5 workspace records are automatically preserved; export a backup before upgrading. Clearing site data removes the workspace.

## What's inside

| View | Purpose |
|---|---|
| Overview | Rolling seven-day totals, study chart, subject breakdown, weakest subject, goal, smart alerts and useful shortcuts |
| Study sessions | Create, validate, edit, delete, filter and search recorded sessions |
| Planner | Task priorities, completion, edit/delete, exam countdowns, interactive monthly calendar with day details |
| Today’s plan | Budget-limited suggested tasks, revision and chapters, optional subject focus, saved checklist and prefilled logging |
| Syllabus | Chapter CRUD, completion status, latest matching confidence, exam preparation and weekly review |
| Focus room | Custom focus/break durations, start, pause, resume, reset, finished-session logging with subject/topic and confidence |
| Revision | Topic-specific review dates calculated from the latest recorded confidence |
| Flashcards | Create, edit, delete, search and review due Q&A cards; grade recall to schedule the next review |
| Analytics | 7/30/90-day totals, current streak, selectable study-time chart, subject time, confidence trend, weekly recap, CSV export |
| Insights | Explainable date-based and goal-based alerts, subject confidence breakdown |
| Reports | Printable weekly/monthly academic summary: study time, subjects, goals, confidence, syllabus, exams, revision and written insights |
| Student toolkit | Notes, formula book, mistake notebook, resources, weekly timetable, subject library and marks calculator |
| Settings | Goal, theme, demo workspace, backup history with restore, JSON import/export, reset |

The app has seven matching themes, responsive layouts, native dialogs, keyboard focus styles, reduced-motion support, no external CDN assets, and original SVG icons. The six main destinations form a bottom bar on mobile. No notifications or sounds are promised while the browser is closed.

## v2.0.1: Stability & Security Patch

- **One guarded backup path.** Import, restore, reset and sample-data loading all go through `StudyBackup.protect()`. The action only runs after its safety snapshot is stored; if storage refuses the snapshot, the dialog stops the action and offers **Export JSON** or Cancel instead of proceeding. Forced snapshots suppress the automatic one, so each destructive action writes at most one snapshot.
- **Five snapshots, bounded by size.** Retention is five. A 1.2 MB budget drops the oldest snapshots first, and a quota error retries after evicting the oldest rather than failing immediately. Existing snapshots and the workspace key are unchanged.
- **Content Security Policy.** `script-src 'self'`, no `unsafe-inline` or `unsafe-eval`; the one inline theme bootstrap moved to `js/theme-boot.js`. The CSP is enforced both by a `<meta>` tag (works locally and on any static host) and by `vercel.json` headers. `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` and `frame-ancestors 'none'` are also sent.
- **Less wasted rendering.** Backup history only renders while Settings is visible; the focus-timer tick exits immediately unless a timer is running and re-syncs on tab return.
- **Tests.** Node unit tests and jsdom UI and data-reliability checks, including a mocked `QuotaExceededError` that proves a destructive action is blocked when its backup cannot be saved.

## v2.0: Production Release

- **Installable PWA.** Web app manifest with 192, 512 and maskable icons, a versioned service worker, offline access to every feature (LocalStorage is the only data store), an install button, an offline indicator and a non-blocking update banner. Old caches are deleted on activation; nothing updates without a Reload.
- **Backups that protect you from yourself.** A snapshot of the workspace is stored automatically as you work (throttled to one every five minutes) and forced before imports, restores, resets and sample-data loads. Settings → **Backup history** lists the newest five with Restore, Download and Delete, inside a 1.2 MB budget. Restoring confirms first and snapshots your current state, so a restore can itself be undone by restoring the newer snapshot. If a safety snapshot cannot be stored, the destructive action stops and offers an export instead.
- **Printable academic report.** New **Reports** page with weekly (7-day) and monthly (30-day) summaries: study time, active days, average session, subject-wise duration and share, goal completion, confidence analysis, syllabus completion, revision progress, upcoming exams and six deterministic written insights. **Print / Save PDF** uses the browser's print dialog with an A4 stylesheet that hides the app chrome.
- **Storage reliability.** Saving is quota-aware: a full or blocked LocalStorage produces an actionable message and the in-memory workspace is left untouched. JSON exports are version 5; imports accept versions 1–5 and fill missing fields. Corrupted LocalStorage falls back to a clean workspace with a visible warning instead of a blank screen. Every destructive action keeps a snapshot first.
- **Unchanged by design.** The `studysprint.v1` key, the seven themes, the editorial layout, all v1.7 modules and the absence of accounts, backends and network calls.
- New files: `manifest.webmanifest`, `sw.js`, `js/backup-core.js`, `js/backup.js`, `js/report-core.js`, `js/report.js`, `js/pwa.js`, `css/report.css`, `tests/backup.test.js`, `tests/report.test.js`, `vercel.json`, and the docs listed at the end. See `CHANGELOG.md` for the full list.

## v1.7: Student Toolkit & Refinement

- Removes the activity heatmap completely. Analytics instead has an accessible, selectable daily time bar chart with exact date and duration. The 7/30/90-day period controls and other analytics remain.
- Student Toolkit adds subject-filtered notes (basic Markdown headings, bold, code and bullets), formulas, mistake records, resource bookmarks (HTTP(S) only), and a weekly timetable grouped by weekday. Record creation, editing, deletion and single-record undo work across the toolkit.
- A shared subject suggestion library includes common subjects, explicitly saved subjects, and names discovered in existing records. Matching names are canonicalised case-insensitively. Removing a saved subject does not delete study records or prevent its rediscovery. Renaming a saved subject does not rename unrelated existing records.
- Marks calculator combines earned marks divided by combined maximum marks. Calculations are transient and not part of the backup.
- Focus Zen mode hides navigation and preferences; exit with the visible toggle or Escape. Recent study session history is shown outside Zen mode (not a timer-only history).
- Flashcard answer reveal animates with reduced-motion support. Review counts are for the current page visit (not permanent analytics).
- Forms retain native browser controls for keyboard and mobile accessibility; no custom date-picker dependency. Updated spacing, input styling and desktop sidebar scrolling.
- New modules: `js/toolkit-core.js`, `js/toolkit.js`, `css/toolkit.css`, `tests/toolkit.test.js`. All records share the existing LocalStorage key. Backups include toolkit records and older backups migrate with an empty toolkit.

![Student toolkit with fictional records](docs/v2.2.3-toolkit.png)

## v1.5: Experience & Intelligence

- Seven themes: original Sage & Ivory and Woodland, plus Midnight, Mocha, Ocean, Paper and Rosewood. Theme selection persists independently of the workspace backup.
- Ctrl+K / Command+K opens the command palette for navigation and quick actions. Keyboard arrows and Enter work in the search input. A desktop compact sidebar and horizontally scrolling mobile navigation keep the workspace manageable.
- Dashboard customisation: move six groups up/down, hide/show groups, or reset their order. The introductory tour can be dismissed or reopened in Settings. Layout, compact preference and tour status are saved in the workspace.
- Undo restores the most recently deleted session, task, exam, flashcard or chapter during the current visit. It restores only that record, not the entire prior state, so unrelated edits remain. Undo does not survive reload, a cross-tab data change, demo replacement, reset or import. Duplicate chapter names are rejected on undo.
- Today’s Plan is generated explicitly from unfinished tasks due today or earlier, due or low-confidence revisions, and incomplete syllabus chapters. Upcoming exams within seven days add urgency; explanations accompany each suggestion. Subject filtering can narrow the plan for an exam. Default estimated blocks are 25 minutes for tasks, 20 for revision, and 30 for chapters; final blocks can be shortened. Plans never exceed the selected 0–180 available minutes; spare time can remain unused. Breaks are not counted. The date-specific checklist is saved until regenerated, and its checkmarks are independent of task status and study logs. A completed suggestion does not automatically complete a source task or log time. Use its Log session button and confirm the form. Rebuild the plan to account for changed records; saved checklists are snapshots, not live predictions.
- Syllabus status is manually set to unstarted, learning or completed. Confidence uses the latest matching subject/topic entry (case insensitive), not a prediction of mastery. Unrated chapters remain unrated. Exam progress shows completed chapters for that exam’s subject. Weekly review shows recorded time, active days, topics due and known subjects without entries in the rolling seven-day window.
- Existing flashcard review intervals already adapt to recall grades and are preserved. All intelligence is transparent local heuristics, not generative AI.
- JSON exports now use version 4. Imports accept versions 1, 2, 3 and 4, with defaults for newly added fields. The existing `studysprint.v1` storage key is unchanged. Export before updating; a different localhost port is a different browser origin. Use only fictional data in this learning prototype.

New source modules: `js/intelligence.js` (pure rules, validation and tests), `js/experience.js` (UI interactions), `css/experience.css` (theme tokens and new layouts) and `tests/intelligence.test.js`.

## Required competition features (guide pages 2–3)

| Requirement | Implementation |
|---|---|
| F1 Add entry | Date, subject, topic, whole minutes (1–1440), confidence (1–5); reject blanks, invalid/future dates and invalid numbers |
| F2 Saved history | LocalStorage; latest study date first, then creation order |
| F3 Edit/delete | All study sessions editable and removable; totals and alerts update immediately |
| F4 Search/filter | Subject plus keyword and inclusive start/end dates |
| F5 Dashboard | Rolling seven-day time, chart by subject, weakest subject and adjustable weekly goal |
| F6 Smart alerts | Subject last studied at least three calendar days ago; remaining time to chosen weekly goal; confidence suggestion |

## Understand the calculations

- Weekly window includes today and the previous six local calendar dates, not a Monday–Sunday week. Default goal is a fictional 10 hours. Goal progress is `totalMinutes / (goalHours * 60) * 100`; progress bar caps at 100%, remaining minutes never go below zero. This is a flexible demo target, not a prescribed study schedule.
- Weakest subject = lowest mean confidence across recorded past/current sessions. Case-insensitive subject grouping; tied subjects shown together. Inactivity alert only applies to previously recorded subjects. A three-day gap is based on calendar dates.
- Revision queue groups subject and topic case-insensitively. Latest confidence 1/2/3/4/5 maps to 1/2/3/7/14 days. Adding a new session changes the due date. These are transparent heuristics, not a generative AI model or scientifically personalised recommendations.
- Flashcards use levels 0–5. `Again` resets to level 0 and schedules tomorrow; `Good` advances one level; `Easy` advances two. Intervals at levels 0–5 are 1, 2, 4, 7, 14, 30 days. The current implementation reviews due cards only.
- Timer uses an absolute end timestamp instead of counting interval ticks, so a delayed browser tick does not change the intended finish time. Paused time is saved in seconds. A finished focus session offers a prefilled study-log form; the timer and session are saved together when confirmed. It does not silently add a record. It is not a background notification service, and uses the device clock.
- Streak is consecutive recorded study dates ending today (or yesterday if nothing has been logged today). No reward or penalty is attached. Confidence chart uses average rating per recorded day; missing days are not zero. CSV export includes all study sessions, not just the selected analytics period.
- Backups are validated before replacing the workspace. The theme is stored separately and is not in the JSON export. CSV cells that could be interpreted as spreadsheet formulas are escaped. Simultaneous writes from two tabs are not transactional; avoid editing the same workspace in multiple tabs at exactly the same time.

### Known sample values for verification

On the default 10-hour target, click **Load sample data**. The demo is a fictional CBSE Class 9 workspace (2026–27 syllabus names) with dates relative to the current local day. Expected: 480 minutes (8h) in the last 7 days, 9 weekly sessions, 10 total sessions, 7 active days, Hindi weakest/neglected (2/5, last studied 10 days ago), 120 minutes remaining (80%), 6 tasks (one complete), 3 exams, 4 flashcards, 10 syllabus chapters, and toolkit records (notes, formulas, mistakes, resources, timetable, subjects). Demo loading replaces the current workspace after confirmation and preserves the chosen goal and theme.

## Project structure

```text
StudySprint-Plus/
  index.html               # Accessible app shell, views and dialogs
  manifest.webmanifest     # PWA identity, icons and shortcuts
  sw.js                    # Versioned offline cache
  vercel.json              # Cache + security headers for static hosting
  assets/logo.svg          # Original logo
  assets/icon-*.png        # 192/512/maskable app icons
  css/styles.css           # Original design system and layout
  css/plus.css             # Planner, focus, revision and analytics styles
  css/experience.css       # Theme tokens and experience layouts
  css/toolkit.css          # Student toolkit styles
  css/report.css           # Report layout and A4 print rules
  css/navigation.css       # Navigation, tour and responsive shell
  css/tailwind.css         # Bundled Tailwind utilities
  css/tailwind.input.css   # Optional Tailwind compilation input
  js/core.js               # Pure session validation, dates, goal and stats
  js/plus-core.js          # Pure planner, timer, revision, flashcard and analytics logic
  js/reminder-core.js      # Pure reminder occurrences, recurrence, quiet hours and ICS
  js/intelligence.js       # Pure chapters, layout, schedule building and block moves
  js/toolkit-core.js       # Pure toolkit record validation
  js/backup-core.js        # Pure snapshot limits, budget and pruning
  js/report-core.js        # Pure report and insight calculations
  js/storage.js            # Shared persistence, migration and validation
  js/theme-boot.js         # Saved theme before first paint (no inline script)
  js/render.js             # Core dashboard/history/insights rendering
  js/plus.js               # Additional workspace rendering and events
  js/reminders.js          # Reminder engine, bell, notification centre and popups
  js/tour.js               # First-launch walkthrough and page tours
  js/experience.js         # Layout, command palette, syllabus and plan
  js/toolkit.js            # Toolkit views and events
  js/backup.js             # Backup snapshots and history UI
  js/report.js             # Report page
  js/pwa.js                # Install prompt, connection status, updates
  js/app.js                # App state, shared dialogs, routes and event handlers
  js/icons.js              # Original SVG icon set
  tests/*.test.js          # 53 Node unit tests (pure logic)
  tests/ui-smoke.js        # Optional jsdom UI check (needs a local server)
  tests/ui-data-smoke.js   # Optional migration/restore/quota check (needs a local server)
  tests/release_check.py   # Real Chromium (Playwright) release checks
  docs/                    # Screenshots (fictional data), testing notes
  CHANGELOG.md             # Release history
  ARCHITECTURE.md          # Layers, data model, algorithms, limitations
  DEPLOYMENT.md            # Local, Vercel, GitHub Pages, release steps
  AI_ASSISTANCE.md         # Honest AI disclosure and human review list
  package.json             # Optional test and CSS build commands
  TAILWIND-LICENSE.txt     # Tailwind MIT licence
```

### Tools, libraries and AI disclosure

This starter and its test code were generated with ChatGPT, using HTML5, CSS3, vanilla JavaScript, Tailwind CSS 4.1.10 (MIT licence included), built-in browser APIs, Node's built-in test runner, and Python/Playwright/Chromium for development checks and screenshot capture. The charts are native CSS/SVG, not Chart.js. Icons and logo are original SVG paths, not a third-party icon library. No React, npm runtime dependencies, Python application backend, or AI model API. Add any tools you personally use to this list before submitting. Do not claim that AI-generated code was entirely written by you without assistance.

## Tests and next steps

Run `npm test` for the 53 Node unit tests. With a loopback server on port 8123 and test-only jsdom available, run `npm run test:ui` and `npm run test:data`. Then run `python tests/release_check.py` with Python Playwright and Chromium installed. The testing report covers v2.2.4 sidebar and motion checks. The Chromium suite serves successive worker versions locally to test both a rejected update and an accepted update. See [testing instructions and limitations](docs/TESTING.md).

**Competition note:** This is an AI-assisted starter, not a finished submission on your behalf. Read and follow the official Screening Round Guidelines & Rules of Participation, which take precedence over the uploaded summary. Use fictional data, understand and develop the code yourself, disclose tools, and keep genuine commit history. The guide asks for three links (public GitHub repository, live website, 2–3 minute explanation video) by 19 December 2026 at 11:59 PM IST. Verify the official deadline and eligibility before submission, and obtain parent/guardian permission as required. Do not include personal details in public code, screenshots, or videos. Do not change submitted material after the deadline if the official rules prohibit it.
