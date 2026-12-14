# StudySprint+ v2.2.4 verification

296 passed, zero failed, one skipped. Node passed 53, jsdom UI 47, jsdom data reliability 100 and Chromium 96. Headless Chromium did not expose the native install prompt. The local HTTP server logged three aborted connections during the browser run.

Navigation checks cover persisted widths, edge reveal, pinning, Escape, keyboard focus, reduced motion, rapid route changes and mobile navigation. Separate Chromium checks verified mobile spotlight alignment after the welcome panel closes.

## v2.2.3 (15 December 2026)

- **Scope.** First-launch onboarding polish (sample/fresh choice), sample discoverability, small readability/empty-state tweaks. No new features, storage schema, algorithm, dependency, theme, or navigation changes.
- **Unit tests.** `npm test` - 53 passed, 0 failed.
- **UI smoke (jsdom).** `npm run test:ui` - passed.
- **Data reliability (jsdom).** `npm run test:data` - 100 passed, 0 failed.
- Chromium passed 88 checks, failed one deep-link assertion and skipped native installation in headless mode. The new failed-save test reloaded Today before the deep-link test. Restoring the original Reports entry URL in the fixture yielded 30/30 walkthrough checks on targeted rerun. No application change followed the full run.
- Across suites, 289 distinct checks passed after correction, including 47 jsdom UI checks. The full suite ran once.

## v2.2.2 (14 December 2026)

- **Scope.** Demo/sample data replaced with a fictional CBSE Class 9 (2026-27) workspace; no UI, storage schema, algorithm or dependency changes.
- **Unit tests.** `npm test` - 53 passed, 0 failed.
- **UI/data smoke (jsdom).** Skipped in this environment (jsdom not installed).
- **Chromium release harness.** `python tests/release_check.py http://127.0.0.1:8123/` - 86 passed, 0 failed, 1 skipped (native install prompt).
- **Stale harness fixed.** `tests/release_check.py` version expectation updated from v2.2.1 to v2.2.2 (cache-name assertions).

## v2.2.1 verification (13 December 2026)

| Suite | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Node unit | 53 | 0 | 0 |
| jsdom UI | 47 | 0 | 0 |
| jsdom data reliability | 100 | 0 | 0 |
| Chromium release, walkthrough and integration | 86 | 0 | 1 |
| **Total** | **286** | **0** | **1** |

The full regression ran once on Windows with Node 26.7.0, Python 3.12.10, jsdom 31.2.0 and Playwright 1.66.0 against a loopback static server. The only skip is the native install prompt, which headless Chromium never fires. No application logic changed in this release candidate; targeted checks confirmed the version strings, manifest, service worker cache name and storage schema before the full run.

The Chromium integration checks exercised manual edit rejection and rollback, locked rescheduling, linked reminders, task completion, study logging, offline reload, cross-tab delivery with Web Locks, snooze, cancellation and reopening the same saved data in a different timezone. Unit tests also cover midnight boundaries, recurrence, touching intervals and floating ICS fields. All seven themes and the walkthrough passed. Native installation remains a manual check. OS notification display and exact-once delivery without Web Locks were not verified.

## Archived v2.2 verification

The full regression run passed 286 checks with zero failures. Unit tests passed 53, UI tests passed 47, data reliability passed 100 and Chromium passed 86. One browser install-prompt check was skipped. Responsive checks covered six routes at 390, 768 and 1440 pixels.

The historical v2.1-D report lists 100 data checks, but the available history does not identify six removed tests. v2.2 adds six explicit checks for legacy task reminders, failed plan saves, retry deduplication, failed lock writes, locked-plan JSON round trips and reset/restore of linked tasks and blocks.

## Archived v2.1-E verification

The top table of this report previously listed 279 checks for v2.1-E. The supplied data-reliability script emitted 94 passing checks at that time; v2.2 restored the six missing checks above. The Chromium integration coverage described above is unchanged.

## Archived v2.1-D verification (13 December 2026)

Scope: v2.1-D intelligent daily scheduling (conflict-free timeline in Today/Planner, fixed timetable commitments, available window/break prefs, ranking by deadline/priority/exam proximity/revision urgency, unscheduled reasons, lock/reschedule, focus/log/complete-task links) plus regression.

- Node unit: 47 passed, 0 failed (	ests/*.test.js, includes schedule tests).
- jsdom UI smoke: 47 passed, 0 failed.
- jsdom data reliability: 100 passed, 0 failed.
- Real Chromium release check: 73 passed, 0 failed, 1 skipped (headless install prompt).

Total: 267 passed, 0 failed, 1 skipped.

Notes: uildSchedule/alidatePlan remain pure/testable in js/intelligence.js; old plan shape still validates. No new runtime dependencies.

## Archived v2.1-B verification (12 December 2026)

Targeted walkthrough check: `tests/browser_walkthrough.py` (Playwright Chromium, isolated context, reduced motion) — 27 passed, 0 failed. Covers first-launch auto-open, spotlight/calendar practice, Back/Next, Escape pause + deep-link restore, Resume after reload, keyboard Tab cycle, mobile viewport fit, full Workspace completion, Replay, Skip persistence, contextual Planner tour, no workspace/snapshot mutation during demos, missing-target continuation, compact mode + all seven themes, focus restore, and legacy `tourSeen` migration.

Full regression: Node unit 36 passed; jsdom UI smoke 47 passed; jsdom data reliability 94 passed; real Chromium release check 73 passed, 1 skipped (install prompt). Total 250 passed, 0 failed, 1 skipped.

## Archived v2.1-A verification

36 Node unit tests, 47 jsdom UI checks, 94 data-reliability checks and 46 Chromium checks passed. The headless native install prompt was skipped. All 13 legacy views and seven themes passed. Nine new Chromium checks cover the six destinations, deep links, Planner tabs, back navigation, persistent desktop collapse, mobile navigation, Zen mode and Help.

## Archived v2.0.2 verification

Verified on Windows using Node 26.7.0, jsdom 31.2.0, Python 3.12.10 and Playwright 1.66.0 with its matching Chromium headless shell. The tests used fictional data, a temporary loopback server and disposable browser storage.

| Suite | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Node unit | 36 | 0 | 0 |
| jsdom UI | 47 | 0 | 0 |
| jsdom data reliability | 94 | 0 | 0 |
| Real Chromium | 37 | 0 | 1 |

Use the commands in [AGENTS.md](../AGENTS.md). The browser harness starts its own second loopback server for worker upgrades. It still takes the main app URL as an argument. Missing jsdom prints a skip and exits successfully, so verify the check output.

**Write failures.** The data harness rejects writes to one storage key at a time. It submits real create and edit forms for sessions, tasks, exams, cards, chapters and toolkit records. It compares form values and saved data after failure and checks retry, delete and undo. Additional assertions cover timer and goal fields, plan generation, dashboard and chapter controls, flashcard grading, snapshot deletion and workspace replacement. An import retries using the file already selected.

**Recovery.** Each of four standalone preferences goes through a failed reset, successful snapshot and reset, and restoration from history. An oversized valid workspace keeps its contents and exposes the JSON export option.

**Worker lifecycle.** Chromium exercises a failed required-asset fetch, continued offline use of the previous shell and activation of a complete replacement. The fixture checks the message recipient, a single reload, persisted workspace, current cache, legacy cleanup and survival of unrelated caches. The ordinary browser suite also saves a record offline and reads it back after a second offline reload. All 13 routes and all seven themes passed.

**Remaining checks.** The native install prompt is the sole automated skip. Safari/iOS, Firefox, real device quota exhaustion, deployed headers and visual PDF pagination remain unverified. Storage failures in automated tests are injected. The historical report below describes the earlier release.

## Archived v2.0.1 testing report

Four layers, from cheapest to most realistic:

| Layer | What it proves | Count |
|---|---|---|
| Node unit tests | Pure logic: dates, validation, calculations, snapshot limits | 36 |
| jsdom UI smoke | Script wiring, forms, routes, themes, restore, CSP markup | 47 |
| jsdom data-reliability smoke | Migration, corrupted storage, restore, import rejection, quota failure | 19 |
| Real Chromium (Playwright) | PWA, service worker, offline, real LocalStorage, print/PDF, CSP, layout | 28 checks (2 skipped) |

Everything below was run on Windows 11 with Node 26.7, Python 3.12 and Chrome Headless Shell 160.0.8195.19.

## 1. Node unit tests

```sh
npm test
```

Result at v2.0.1: **36 passed, 0 failed** (~0.5 s). No `npm install` is needed.

| File | Covers |
|---|---|
| `tests/core.test.js` | dates, session validation, rolling-week summary, filtering, ordering |
| `tests/plus.test.js` | planner records, calendar, revision intervals, flashcard grades, timer math, analytics, workspace migration |
| `tests/intelligence.test.js` | chapter CRUD rules, daily plan budget/priority/subject filter, plan validation |
| `tests/toolkit.test.js` | notes, Markdown safety, resources (http/https only), timetable, subjects, marks |
| `tests/backup.test.js` | snapshot size/ID rules, rejection of non-workspaces, five-snapshot retention, 1.2 MB budget in `fit()`, automatic-capture throttling, malformed snapshot JSON |
| `tests/report.test.js` | 7-day and 30-day windows, totals, shares, goal percentage, confidence means, syllabus and exam counts, revision buckets, insight determinism, future-entry exclusion, boundary inclusion |

All JS files also pass `node --check` (syntax).

## 2. jsdom UI smoke tests

These boot the real `index.html`, load every script in order, and drive the real event handlers. They need a running server and a temporary jsdom install:

```sh
python -m http.server 8123
npm i --no-save jsdom
npm run test:ui      # 47 checks
npm run test:data    # 19 checks
```

They print `skip: jsdom is not installed` and exit 0 if jsdom is absent, so they never break `npm test` in CI. Pass a URL as an argument to test another server (`node tests/ui-smoke.js https://example.com/`).

Result at v2.0.1: **47/47** and **19/19**.

`ui-smoke.js` (47): dashboard stats, empty-state history, a session submitted through the real form is saved and listed, an automatic snapshot is written, retention is five, automatic snapshots are throttled inside five minutes, backup history is not built while Settings is hidden, all 13 routes, weekly and monthly reports with real numbers, print handler, all seven themes, sample-data alerts, newest-first history, command palette open/filter, manifest and service worker served, 192/512/maskable icons, CSP meta present, `script-src` without `unsafe-inline`/`unsafe-eval`, no inline `<script>` blocks, external theme bootstrap.

`ui-data-smoke.js` (19): a version-4 record loads with missing v2 slices filled, corrupted JSON falls back with a warning and the app still boots, an empty workspace is not snapshotted, Restore confirms and reverts, the restore itself is snapshotted, five malformed imports are rejected, a mocked `QuotaExceededError` blocks a reset, that failure offers **Export JSON**, cancelling changes nothing, and the backup path succeeds again once storage allows writes.

## 3. Real-browser checks (Playwright + Chromium)

```sh
python -m http.server 8123 --bind 127.0.0.1
pip install playwright
python -m playwright install chromium
python tests/release_check.py            # defaults to http://127.0.0.1:8123/
```

The script exits non-zero on any failure, prints `SKIP` with a reason for anything it cannot assert, and writes the generated PDF to the system temp directory. Result at v2.0.1: **28 passed, 0 failed, 2 skipped**.

What the browser actually asserted:

- **Boot and navigation** — dashboard renders with four stat cards; all 13 views switch and set a breadcrumb (13/13); every view has exactly one `h1`.
- **Themes** — all seven themes apply to `<html data-theme>`; the choice survives a reload; reset to light afterwards.
- **Sessions** — a session saved through the real dialog form appears in history, and the record is in LocalStorage after a reload.
- **PWA** — the manifest loads, every declared icon returns 200 including the maskable one; the service worker registers, reaches `activated`, controls the page, leaves only `studysprint-v2.0.1` in `caches.keys()`, and has `js/theme-boot.js` precached.
- **Offline** — with the browser set offline the app reloads from cache, still shows its stats, and saves a new session; the Offline pill appears and clears when back online.
- **Backups** — a manual backup appears in history; restoring it confirms first and completes; a mocked `QuotaExceededError` blocks a reset, shows **Safety backup failed** with **Export JSON**, and leaves the workspace byte-identical until cancelled.
- **Reports and print** — weekly and monthly reports render their real headings and summary; print media hides the sidebar and topbar; Chromium produces a valid A4 PDF with `/Type /Page` (78,529 bytes in this run).
- **Keyboard and accessibility** — Ctrl+K opens the command palette, typing `report` + Enter navigates to Reports; no visible button or form field lacks an accessible name.
- **Responsive** — no horizontal overflow at 1280×900, 768×1024 or 390×844 on Overview, Settings and Reports.
- **Security** — the CSP meta forbids inline scripts; no console errors, page errors or CSP violations across the whole run (including the offline and quota paths).

### Skips (not passed, not counted)

| Check | Why it cannot run here |
|---|---|
| Service-worker update banner | Requires serving a *changed* `sw.js`; needs a real deployment. Mitigated by `Cache-Control: no-cache` on `sw.js` and activate-time cache cleanup, which are covered. |
| Install prompt | Headless Chromium never fires `beforeinstallprompt`. |

## 4. Still needs a human (not verified here)

These are genuinely outside what the harness can prove. Do not mark them as tested.

- **Other browsers.** Only Chromium was exercised. Firefox and Safari/iOS are untested.
- **Installation.** Installing from the address bar or the Install app button into a standalone window, and launching it offline, is a manual check.
- **Live deployment.** No deploy was performed. After deploying, confirm headers (`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`), HTTPS service-worker registration, and the update banner after a version bump.
- **PDF appearance.** A file is generated and has pages; the visual A4 pagination (no split table rows, footer at the end) was not inspected by a human.
- **Screen-reader announcement.** Automated checks only prove every control has an accessible name; they do not prove the reading order or announcements are pleasant.
- **Real quota exhaustion.** Quota failure is simulated by making `localStorage.setItem` throw `QuotaExceededError`; filling an origin to its actual limit on a low-storage device is untested.
- **Low-end performance.** Lighthouse scores and perceived speed on a slow phone are unmeasured.
- **Screenshots.** The two `docs/v2.2-today-*.png` captures were regenerated for v2.2.1. Other images in `docs/` remain v1.7 design references and do not show later additions such as the Install button, Reports or backup history.

## Fixtures removed in v2.0.1

`tests/browser_fixture.py`, `tests/experience_fixture.py` and `tests/toolkit_fixture.py` were deleted. They inlined every script into the HTML (a pattern the new CSP now forbids) and targeted the v1.x UI, so they could not run against v2.0.1. Their coverage is replaced by `tests/release_check.py`, which drives the shipped files over HTTP exactly as a user's browser does.

Use fictional data only in every check.
