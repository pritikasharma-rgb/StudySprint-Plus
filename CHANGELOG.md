# Changelog

## v2.2.4 · Motion and workspace polish

- Simplified the welcome banner and added keyboard dismissal and pinning to desktop auto-hide.
- Unified transitions across navigation, study controls and dialogs. Reduced motion disables animations.

## v2.2.3 - Final experience polish (15 December 2026)

- First-launch onboarding now offers two clear choices: **Explore CBSE Class 9 sample workspace** (fictional data) or **Start fresh**. The interactive tour remains skippable and available from Help/Settings.
- Sample workspace is discoverable from the empty state and still uses backup/confirmation before replacing existing records.
- Calendar shows the month before the timeline. Help offers sample access, failed saves keep the welcome choices available and long reminder text wraps on phones. No new features, storage schema, algorithm, dependency, theme, or navigation changes.

## v2.2.2 - CBSE Class 9 sample workspace (14 December 2026)

- Replaced the demo workspace with a fictional CBSE Class 9 (2026-27 curriculum) sample: Mathematics, Science, Social Science, English and Hindi sessions, syllabus chapters, tasks, exams, flashcards, notes, formulas, mistakes, timetable and resources.
- Demo dates are generated relative to the current local date so the sample stays current; the sample includes a neglected subject (3+ days), partial weekly-goal progress, overdue revisions, upcoming work and planner-ready candidates.
- Sample loading remains optional and still goes through backup protection + confirmation before replacing existing records. No UI, storage schema, algorithm or dependency changes.

## v2.2.1 — Release candidate cleanup (13 December 2026)

- Aligned the release version across `package.json`, the service worker cache, the footer and the Chromium harness (`v2.2.1`).
- Removed temporary development artefacts (`_tmp_*` patch scripts, logs) and refreshed the architecture map, data model and test counts.
- Corrected the Settings reset wording: a recovery snapshot is kept before reset, so the action is recoverable while snapshots remain.
- Confirmed the v2.2 baseline: 53 unit, 47 UI, 100 data-reliability and 86 Chromium checks passed, with the headless install prompt skipped.
- No new features, dependencies, schema changes, theme changes or navigation changes.

## v2.2 — Premium Experience Update

Updated Today, calendar cells, timeline rows, notifications, walkthrough controls, focus timer, analytics and toolkit styling. Dashboard charts and shortcuts use shared dividers. Six new data-reliability checks exercise legacy task migration, schedule generation and lock failures, retry, JSON round-trip and restore.


## v2.1-E — Final integration

Linked schedule reminders, calendar export, manual edits, conflict reporting and duplicate-log guards share the existing planner and reminder engine. Notification delivery and snooze/dismiss writes use the same Web Lock. The Today and Settings page tours explain scheduling and reminders.


## v2.1-D - Intelligent daily scheduling

- Extended the existing plan engine (`js/intelligence.js`) with pure `buildSchedule(...)` and backward-compatible `validatePlan(...)` for timed, conflict-free daily schedules.
- Today/Planner generate a chronological schedule (today/tomorrow, start time, break, subject focus), show fixed timetable commitments, breaks, unscheduled items with reasons, and lock/focus/log/complete-task actions.
- Reschedule regenerates unlocked unfinished items; generate/replace asks confirmation when a plan already has done/locked items. Deadlines are not changed silently.
- Focus preset from schedule preloads focus timer duration/context when idle; logging a plan item asks confirmation before opening the session form.
- Added `tests/schedule.test.js`; full regression 47 unit + 47 UI smoke + 100 data smoke + 73 release checks passed, 1 skipped (headless install prompt).

## v2.1-C — Smart reminders and notifications

- Extended tasks with optional start time, duration, recurrence and reminder offsets (backward-compatible defaults for existing tasks).
- Added `js/reminder-core.js` (pure scheduling/dedupe/quiet-hours/summary/ICS) and `js/reminders.js` (local engine, bell notification centre, in-app popups, daily summary, optional browser notifications with explicit permission request, snooze/dismiss, missed-reminder recovery).
- Added `reminderSettings` to the workspace schema (validated/defaulted) and a separate `studysprint.reminders.v1` runtime state key for delivery dedupe across reloads/tabs.
- Added `.ics` export, reminder walkthrough step, and UI/CSS for bell, centre and popups. Bumped version refs/service worker cache to `2.1.0-c`.
- Tests: 6 reminder unit tests added; full regression 42 unit + 47 UI smoke + 94 data smoke + 73 Chromium release checks passed, 1 skipped (headless install prompt).

## v2.1-B — Interactive guided walkthrough

- Added `js/tour.js`: auto-launching first-visit Workspace tour, contextual page tours, spotlight/arrow indicators, practice steps (safe UI-only interaction), Next/Back/Skip/Pause/Finish/Resume/Replay, and local progress in `studysprint.walkthrough.v1`.
- Added tour dialog/ring markup in `index.html` and styles in `css/navigation.css` (reduced-motion and mobile viewport handling).
- Tour restores previous control values and blocks form submits while active so demonstrations do not mutate student records; legacy `layout.tourSeen` is honored.
- Verification: 36 unit + 47 UI smoke + 94 data smoke + 73 Chromium release checks passed; 1 skipped (headless install prompt). Fixed `tests/browser_walkthrough.py` theme assertion to compare against a normal panel.

## v2.1-A — Modern UI and navigation

Six destinations share one responsive navigation. Planner groups tasks, exams, calendar and timetable. Section links preserve browser history and the original view hashes. Today, forms and calendar use updated spacing and the existing theme tokens.

All notable changes to StudySprint+. The app version lives in `package.json` and is shown in the sidebar footer.

## v2.0.2 — Reliability Hotfix (December 2026)

- Workspace validation and persistence finish before forms close, success messages appear or undo and review state change. Failed edits retain drafts. Failed confirmations, including JSON import, retain their pending action for retry.
- Safety snapshots cover all non-default workspace slices, including goal, layout, saved plan and idle timer settings. A failed or oversized snapshot blocks replacement and offers JSON export. Snapshot deletion reports a failed write.
- Each worker installs the required shell in one cache batch. The update banner messages the waiting worker. The requesting tab reloads once when that worker takes control. Cache cleanup is limited to the app's scope and recognizable legacy shell caches.
- Regression checks cover all six record collections, preference-only reset and restore, failed imports, offline persistence and a real multi-version Chromium update. Release results are in [TESTING.md](docs/TESTING.md).

## v2.0.1 — Stability & Security Patch (December 2026)

### Fixed

- Destructive actions no longer snapshot twice. Import, restore, reset and sample-data loading all call one `StudyBackup.protect()` path, and a forced snapshot suppresses the automatic one for five minutes.
- A destructive action no longer proceeds when its safety snapshot cannot be stored. The app shows **Safety backup failed** and offers **Export JSON** or Cancel, leaving the workspace untouched.
- Backup storage now retries after evicting the oldest snapshot instead of failing on the first quota error, and honours a 1.2 MB total budget.
- Automatic snapshots no longer waste slots on an empty workspace.
- Focus-timer ticks stop doing work while the timer is idle or paused, and re-sync on tab return. Backup history is no longer rebuilt on dashboard commits while Settings is hidden.

### Security

- Added a Content Security Policy with `script-src 'self'` (no `unsafe-inline`, no `unsafe-eval`) via `<meta>` and `vercel.json` headers, plus `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` and `frame-ancestors 'none'`.
- Moved the inline theme bootstrap into `js/theme-boot.js`; it is precached by the service worker. No inline `<script>` blocks remain.
- Re-audited import validation and escaped rendering; no new HTML injection path was found.

### Changed

- Snapshot retention reduced from eight to five; old snapshots stay readable.
- App version, service-worker cache (`v2.0.1`), README, CHANGELOG, ARCHITECTURE, DEPLOYMENT, AI disclosure and testing notes updated.

### Tests

- 36 unit tests (new: `fit()` count and byte-budget behaviour).
- 47 jsdom UI checks (new: retention, throttle, hidden-Settings guard, CSP meta, external theme bootstrap).
- 19 data-reliability checks (new: mocked `QuotaExceededError` blocks a reset, offers export, cancels safely, and the backup path recovers).
- Real Chromium checks recorded in `docs/TESTING.md` (28 passed, 2 skipped with reasons); failures or untestable items are listed there, not marked as passed.

## v2.0.0 — Production Release (December 2026)

### Added

- **Progressive Web App.** `manifest.webmanifest`, original 192/512/maskable PNG icons, Apple touch icon, and a versioned service worker (`sw.js`) that precaches the app shell, serves navigations network-first and assets cache-first, removes old caches on activate, and only updates when the user confirms.
- **Install button** in the top bar when the browser fires `beforeinstallprompt`; hidden when already installed.
- **Offline indicator** and online/offline toasts. The app keeps working from cache with no network.
- **Safe update notice.** When a new service worker is waiting, a non-blocking banner offers Reload and Dismiss.
- **Automatic backup snapshots.** The workspace is snapshotted before it is overwritten (throttled to one every five minutes), plus forced snapshots before imports, restores, resets and sample-data loads. Eight newest are retained; older ones are pruned.
- **Backup history UI** in Settings: restore, download or delete a snapshot, with a confirmation dialog. Restoring first snapshots the current state, so a restore is itself undoable.
- **Printable academic report** (`#reports`): weekly (7-day) and monthly (30-day) summaries covering study time, active days, subject-wise duration and share, goal completion, confidence analysis, syllabus completion, revision progress, upcoming examinations and deterministic written insights.
- **Print stylesheet** (`css/report.css`) with A4 page rules; **Print / Save PDF** uses the browser's own dialog. No PDF library.
- **Quota-aware saving.** A full or blocked LocalStorage now produces an actionable message instead of a generic failure, and a failed write leaves the in-memory state untouched.
- **New pure modules and tests:** `js/backup-core.js`, `js/report-core.js`, `tests/backup.test.js`, `tests/report.test.js`.

### Changed

- Import/export format is **version 5**. Imports still accept versions 1–5 and fill missing fields with defaults.
- Destructive actions (reset, import, sample data, restore) explicitly snapshot first and say so in their confirmation text.
- Sidebar and footer show v2.0.
- `commit()` no longer throws out of event handlers when storage write fails; it shows a toast and keeps the previous state.
- Report rendering is skipped while the page is hidden, so dashboard commits stay cheap.

### Preserved

- All v1.7 features: sessions, planner, today's plan, syllabus, focus/zen, revision, flashcards, analytics, insights, toolkit (notes, formulas, mistakes, resources, timetable, subjects, marks), settings, command palette, undo, dashboard layout, tour.
- The seven themes and the original visual identity.
- The `studysprint.v1` storage key, so existing workspaces load unchanged.
- No activity heatmap, no accounts, no backend, no paid APIs, no analytics beacons.

### Known limitations

- Backup snapshots live in the same LocalStorage origin as the workspace. They protect against mistakes and imports, not against clearing site data or a lost device; export JSON for that.
- The service worker requires HTTPS or `localhost`. It is intentionally not registered on `file://`.
- Service worker behaviour, install prompts and print output were verified in a DOM harness and by asset checks, not in a real browser session in this environment. See `docs/TESTING.md`.

## v1.7.0 — Student Toolkit & Refinement

Notes, formula book, mistake notebook, resource library, weekly timetable, subject library, marks calculator, selectable analytics chart, Zen mode refinements. Activity heatmap removed.

## v1.5.0 — Experience & Intelligence

Seven themes, command palette, dashboard customisation, undo, Today's Plan, syllabus tracker, smart revision queue, JSON version 4.

## v1.0.0 — Core workspace

Sessions, history, filtering, dashboard, goal, insight alerts, LocalStorage persistence.

## v0.1.0

Initial prototype: single-page study dashboard with Sage & Ivory and Woodland themes.
