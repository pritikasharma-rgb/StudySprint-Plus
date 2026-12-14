# StudySprint+ handover · 15 December 2026

## v2.2.4 motion and workspace

Auto-hide uses the existing browser preference and remembers the expanded or compact width. Keep the welcome panel out of layout immediately when a tour starts so the spotlight measures the correct target. Motion tokens live in css/navigation.css.

## v2.2.3 experience polish

Start Fresh opens the skippable walkthrough. Sample loading uses the existing protected replacement path and dismisses the introduction only after saving. Help and empty session lists offer sample access. The Calendar tab places the month above the timeline. See [verification](TESTING.md) for the corrected deep-link fixture.

## v2.2.1 release candidate

The feature set is frozen. This pass verified the v2.2 baseline and prepared the repository for deployment; it did not add features, dependencies, schema fields or architecture changes.

- **Baseline confirmed.** 53 Node unit, 47 jsdom UI, 100 jsdom data-reliability and 86 Chromium checks passed; the native install prompt was the only skip. Total 286 passed, 0 failed, 1 skipped.
- **Release consistency.** `package.json`, `sw.js`, the footer, README, changelog and the Chromium cache assertion now agree on `v2.2.1`. The worker precache list already contains every shell file; only the version changed.
- **Repository cleanup.** Removed `debug.log` and the `_tmp_*` patch scripts and scratch notes. No test, fixture or documentation file was removed.
- **Copy correction.** Settings described Reset as irreversible, although a recovery snapshot is written first. The wording now matches the guarded backup path; no behaviour changed.
- **Documentation.** `ARCHITECTURE.md` now maps the reminder, tour and navigation modules and the current data model. `README.md`, `CHANGELOG.md`, `AI_ASSISTANCE.md` and this file record the current results.
- **Screenshots.** The two Today captures were regenerated from the v2.2.1 build with fictional sample data. Older v1.7 images remain design references.
- **Archive reservations.** The official screening guide was not present in the snapshot and could not be fetched during this pass, so submission dates, video length and links remain reported instructions to confirm. No commit, push or deployment was performed.

Outstanding manual checks are unchanged: native installation, Safari/iOS and Firefox, screen-reader reading order, OS notification display, real quota exhaustion, visual A4 pagination and deployed response headers.

## v2.2 experience handover

Today shows the first unfinished study block in today’s plan with a direct focus shortcut. Without a plan it can surface the earliest due task. The daily widget continues to respect the saved layout. Sample data is available in Settings. Notification Centre presents due alerts before its collapsible preferences. Shared screen styles live in css/navigation.css.


## v2.1-E integration handover

Independent study blocks use stable date/source/reference IDs and an optional reminder offset. Timed calendar tasks own their reminders. Study logs carry an optional block link, and focus presets retain that link on reload. Old workspaces default to unlinked records. Dedicated Chromium scenarios live in tests/browser_integration.py and run with the release harness.


## v2.1-D scheduling handover

v2.1-D extends the existing Today plan (js/intelligence.js + js/experience.js) instead of adding a second planner.

- Engine: pure uildSchedule(...) ranks due tasks/revisions/chapters (deadline, priority, exam proximity, revision urgency), preserves fixed timetable blocks from Toolkit timetable records, avoids overlaps, respects available window/break prefs, and returns unscheduled items with reasons. alidatePlan(...) accepts old and new plan shapes.
- UI: Today/Planner show a chronological timeline (today/tomorrow, start time, available minutes, break), fixed/locked/break/study blocks, unscheduled list, and actions: lock, focus, log session (confirmation), complete task (confirmation), reschedule unfinished.
- Safety: generate/replace confirms when existing plan has done/locked items; locked items preserved by id; no deadlines changed silently; no duplicate records (logging opens existing session form).
- Limits: focus preset preloads timer duration/context (not an auto-start); reminders are still task-time based (schedule uses same task records, no separate reminder records); no drag-drop/manual time editor.

## v2.1-C reminders handover

v2.1-C adds local task reminders. Core scheduling is pure in `js/reminder-core.js`; UI/engine is `js/reminders.js` (bell, notification centre, popups, daily summary, browser notification permission, .ics export).

- Task model (`js/plus-core.js`): optional `startTime` (`HH:MM` or empty), `duration` (5-240, default 30), `recurrence` (`none|daily|weekdays|weekly`), `reminderOffsets` (sorted unique minutes from allowed set). Old tasks default safely.
- Workspace settings: `reminderSettings` slice (`enabled`, `browser`, `sound`, `quietEnabled`, `quietStart`, `quietEnd`, `snoozeMinutes`, `dailySummary`) with defaults/validation. Included in normal workspace export/import.
- Runtime state: separate `studysprint.reminders.v1` key (`delivered`, `snoozed`, `dismissed`, `lastSummaryDate`, `lastSeenDay`) for dedupe/recovery; not part of workspace export. Dedupe uses stable occurrence IDs (`taskId|day|time|offset`).
- Engine: checks on init, 30s interval, focus/visibility, and storage events; 24h lookback recovers missed reminders; quiet hours suppress firing; snooze/dismiss persisted. Browser notifications are optional and permission is requested only from the explicit settings control. No closed-browser alarm guarantee (UI states "while this app is open").
- UI: top-bar bell + badge, notification centre dialog, in-app popups, daily summary popup (once/day when enabled), .ics export. Walkthrough Settings tour includes a reminder step.
- Files added to shell/precache: `js/reminder-core.js`, `js/reminders.js`. Version refs bumped to `2.1.0-c` / `v2.1.0-c`.

## v2.1-B guided walkthrough handover

v2.1-B is implemented in `js/tour.js` (new module, loaded after `plus.js` and before `experience.js`) with styles in `css/navigation.css` and markup in `index.html`. `StudyTour.init({navigate, legacySeen})` runs after the first render/navigation in `js/app.js`.

- First launch: no `studysprint.walkthrough.v1` record auto-starts the Workspace walkthrough at Today.
- Tracks: Workspace (one anchor per destination) plus contextual page tours (Today, Planner, Study, Revision, Progress, Toolkit, Settings) launched from Help.
- Controls: Next, Back, Skip, Pause, Finish, Resume (Help/welcome strip) and Replay (`data-tour` / page tour buttons). Escape pauses and restores the origin hash.
- Spotlight: fixed ring + dialog, arrow indicator, pulse animation; reduced-motion disables animations. Dialog repositions on resize/scroll/visual viewport.
- Practice steps: selected controls (calendar next, task filter, session search, revision filter, card search, analytics range, toolkit search) stay interactive; the tour isolates other UI with `inert`, prevents form submit, and restores the control's previous value on step change/close so demonstrations do not mutate student records.
- State: `localStorage` key `studysprint.walkthrough.v1` stores per-track `{step,status}` (`active|paused|skipped|completed`). Legacy `layout.tourSeen` maps to a completed Workspace record. Missing storage is handled in memory (`#tour-storage` note).
- Compatibility: no workspace schema change, no new dependencies, CSP-safe (no inline handlers/styles added), worker precache includes `js/tour.js`.

## v2.1-A navigation handover

The route map in js/app.js groups existing views and reuses the toolkit timetable editor. Desktop collapse still uses the existing layout preference. Mobile uses a fixed six-link bottom bar.

## v2.0.2 reliability release

The four high-priority findings from the v2.0.1 review below have fixes and regression coverage. The workspace commit validates, persists and then publishes the new state. Write failures reach the originating operation. A pending confirmation can be retried with the original input. Before a destructive replacement, the app checks each workspace slice against the defaults and validates the snapshot. The worker installs a complete, scope-specific shell and targets the waiting worker on update.

All four suites passed with 36 unit, 47 UI, 94 data-reliability and 37 Chromium checks. Chromium skipped the native install prompt. See [the release test report](TESTING.md). Workspace writes remain last-writer-wins across tabs. Existing snapshot size limits still apply. A tab already running v2.0.1 has its original update-button code. Closing all old tabs allows a fully installed waiting worker to take over on reopening.

v2.1-A/B/C/D are implemented (see sections above). The original observations and roadmap below are retained as the v2.0.1 audit record.

## Independent baseline

The supplied directory is a source snapshot with no Git metadata. Package and service-worker versions agree on 2.0.1. The inventory includes the app shell, 17 browser JavaScript files, seven CSS files including the Tailwind input, the manifest and worker, static host configuration, icons, licence, 20 historical screenshots, project documentation and nine test files. Repository history and the relationship to a published release could not be verified.

| Existing suite | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Node unit tests | 36 | 0 | 0 |
| jsdom UI | 47 | 0 | 0 |
| jsdom data reliability | 19 | 0 | 0 |
| Real Chromium | 28 | 0 | 2 |

Ran the shipped tests on Windows with Node 26.7.0, Python 3.12.10, jsdom 31.2.0 and Playwright 1.66.0. Used existing test tools outside the project and a temporary loopback HTTP server. All suites exited successfully. Node syntax checks passed for app scripts, JavaScript tests and the worker. Chromium exercised 13 routes, seven themes, persistence, offline reload and save, the backup-quota guard and a 78,541-byte A4 PDF. The run matches the historical suite counts.

The harness explicitly skips the worker update banner and native install prompt. PDF generation was verified programmatically. Visual pagination, native installation, Safari/iOS, Firefox, screen-reader behavior and deployed headers remain unverified. The heading assertion tests presence, the accessible-name scan covers visible controls on the current view, and overflow testing covers three routes. Treat the screenshots in docs as v1.7 design references.

## How the workspace fits together

The module ownership and development commands are in [AGENTS.md](../AGENTS.md). The hash router shows one of thirteen existing sections. Navigation state spans sidebar links, palette commands, breadcrumbs, shortcuts and links embedded inside views. The early theme script and the later theme picker share the same seven IDs. Most visual design lives in the handcrafted stylesheets. The compiled Tailwind file supplies a few layout utilities.

StudyStorage.read validates the saved workspace at boot. A normal edit goes through the bridge, normalizes subject names, writes the whole workspace synchronously, attempts a throttled snapshot of the previous state, then replaces in-memory state and renders. A storage event reloads state in other tabs. A forced snapshot precedes import, reset, restore or sample replacement when the backup module recognizes content. Snapshots keep up to five copies, throttle automatic captures for five minutes, and use serialized string length for the 256 Ki single-snapshot and 1,200 Ki aggregate limits. These are counts of UTF-16 code units. External JSON export is the recovery path if site storage is cleared.

Sessions supply date, topic, subject, duration, confidence, ID and creation order. Tasks and exams use local dates. Cards store review level and due date. Timer state stores focus/rest mode, durations, status, remaining seconds, end timestamp and logging status. Chapters store subject, topic and status. The daily plan stores its date, budget and individually checkable items with source references and reasons. Layout stores widget order, hidden widgets, compact mode and tour status. The toolkit uses tagged records for six kinds, including weekday/time intervals and saved subjects. The separate timetable and subject arrays illustrated in ARCHITECTURE.md are absent from the actual validator.

The current planner ranks unfinished due tasks, due or low-confidence revisions and incomplete chapters. A same-subject exam within seven days boosts priority. It deduplicates subject/topic pairs and fits estimated minutes to a 0–180 minute budget. For example, a 25-minute task can fill a 15-minute budget, while a four-minute remainder stays unused. A plan currently has no start/end times, reserved breaks or fixed-commitment intervals.

## Findings and proposed regression checks

These are source-review findings. The baseline above measures the existing tests.

| Priority | Finding and consequence | Regression check for the fix |
|---|---|---|
| High | In js/app.js, commit catches a workspace write failure and returns without signaling it to callers. Session submission then closes the form and shows success. Delete can also offer undo for an unsuccessful write. | Make only the workspace key reject writes. Verify the form retains input, the error stays visible, and saved data and undo state agree. |
| High | In js/backup.js, hasContent overlooks a saved plan on its own, custom goal, layout and idle timer settings. A reset can erase these without a recoverable snapshot. A large valid workspace can also exceed the snapshot limit and block protected actions even after export. | Round-trip each non-default slice alone, exercise the cap and check the recovery instructions against what the user can actually do. |
| High | In sw.js, activation deletes every other cache on the origin. Install suppresses each precache failure, so a new worker can activate with essential files missing. Cache-first hits stay stale until invalidation. | Seed an unrelated cache, serve two worker versions locally and simulate a missing essential shell asset. Verify isolation and complete offline boot. |
| High | In js/pwa.js, Reload sends SKIP_WAITING to the active controller while the update waits in a different worker. A fixed delay then reloads without establishing activation. | Keep a client open during a two-version local upgrade. Accept the banner and verify the new controller, loaded shell version and saved workspace. |
| Medium | storage.js reconstructs known fields on read, while write serializes without whole-workspace validation. UI growth beyond collection limits can create a record that fails validation on the next boot. Concurrent tabs can overwrite each other's entire workspace. | Exercise the limit through the final permitted append and next rejected append. Test two simultaneous edits and stale-tab writes during upgrades. |
| Medium | app.js invokes six renderers after a successful commit. Several rebuild hidden sections. DOM IDs and route names are repeated across markup, feature scripts, tests and manifest. | Keep deep links and focus stable across rerenders. Measure a large fictional workspace before narrowing redraws to affected views. |

The HTML CSP restricts scripts to the same origin. Inline styles support dynamic charts. The Vercel configuration adds header-only framing protection, nosniff, permissions and referrer policies. Local HTTP tests exercise the meta policy. Preserve the script restrictions, template escaping, HTTP(S) resource validation and CSV formula escaping through the redesign.

## Competition evidence

The repository maps F1–F6 to validated entry, saved newest-first history, edit/delete, combined search and filters, a rolling dashboard with weakest subject and adjustable goal, and date/goal-based alerts. Keep these reachable and demonstrable in each phase. The organizer confirms an individual screening stage using preset problem statements and describes evaluation for originality, ethical AI use, clarity, scalability and impact. [Official Ignite AI Buildathon overview](https://sot.upgrad.com/events/iaib)

The StudySprint screening guide itself was absent from this snapshot and could not be located publicly in this review. The README's submission links, video length and deadline are reported instructions pending confirmation from the participant guide. Preserve genuine development history and AI disclosure. The handover authorizes no publishing.

## Proposed v2.1 sequence

1. **Stability before navigation.** Add targeted regressions for the two storage keys and the two-version worker lifecycle. Fix confirmed recovery failures in a separately authorized change. Capture a fictional version-5 workspace and a route/command matrix as compatibility fixtures.
2. **A · Navigation and UI.** Done in v2.1-A. Grouped destinations, section tabs, legacy hash/manifest compatibility, mobile bottom nav and desktop collapse preserved.
3. **B · Guided experience.** Done in v2.1-B. `js/tour.js` provides the auto-launch Workspace tour, page tours, spotlight/arrow, practice steps, resume/replay/pause/skip/back/next/finish, localStorage progress, legacy `tourSeen` mapping, reduced-motion and focus handling. No student records are mutated during demonstrations.
4. **C · Reminders.** Done in v2.1-C (local reminders, notification centre, dedupe/missed recovery, quiet hours, snooze/dismiss, optional browser notifications, .ics export). No closed-browser delivery guarantee.
5. **D · Conflict-aware scheduling.** Not started. Reuse candidate ranking. Collect available periods and explicit timed commitments. Date-only exams supply urgency until a time is provided. Merge busy periods, subtract them and breaks from availability, then place ranked items in remaining intervals. Preserve fixed records, source IDs and explicit regeneration. Show the constraint that placed or deferred each item. Test touching and overlapping intervals, insufficient time, recurring timetable rows, breaks, deterministic ties and legacy checklists. A fully booked day must produce a clear explanation with zero overlapping suggestions.

Do not implement D without an explicitly authorized assignment.

For each phase, exercise old JSON import, new export/restore, mixed persisted state, all four test suites and the affected manual browser paths. Record actual results, exceptions and AI contributions alongside the change.
