# Architecture

## Schedule and reminder integration

The planner retains locked study intervals, rebuilds fixed intervals from the current timetable, and fits unlocked work into the remaining gaps. A manual edit preserves duration and rejects intersections before committing. A 10:00–10:25 block allows another block to start at 10:25. Moving it to 10:24 is rejected. An out-of-window locked block keeps its time and reports a conflict. A single-day schedule stops at 23:59.

Each optional block alarm derives its occurrence ID from the plan date, stable block ID and offset. Task-linked blocks defer to the task occurrence. Workspaces store the optional association on sessions and focus timers. Calendar export writes floating local DTSTART and DTEND values and a UTC DTSTAMP.

Tabs acquire the same origin-local Web Lock for delivery, snooze, dismiss and history clearing. The holder rereads durable reminder state before claiming an occurrence, saves the claim, then displays it. Without Web Locks the same read/check/write runs synchronously in each tab. Simultaneous fallback claims can race. Runtime state is local to the browser, and delivery requires an open app.


StudySprint+ is a single-page, static, offline-capable application. There is no server, no build step at runtime, and no third-party JavaScript at runtime. Everything is loaded from this folder.

```
index.html ── css/*.css
     │
     └── js/ (classic <script defer> files, one global namespace each)
          icons.js
          core.js            pure: dates, validation, summary, filtering, sample data
          plus-core.js       pure: tasks, exams, cards, timer, revision, analytics
          reminder-core.js   pure: occurrence IDs, recurrence, quiet hours, ICS
          intelligence.js    pure: chapters, layout, schedule building, block moves
          toolkit-core.js    pure: notes, resources, timetable, marks
          backup-core.js     pure: snapshot limits and pruning
          report-core.js     pure: report + insight calculations
          storage.js         read/write/validate the one workspace record
          render.js          dashboard, history, insights markup
          plus.js            planner/focus/revision/cards/analytics markup + events
          reminders.js       reminder engine, bell, notification centre, popups
          tour.js            first-launch walkthrough, page tours, practice steps
          experience.js      layout, command palette, syllabus/plan markup + events
          toolkit.js         toolkit views + events
          backup.js          snapshot storage + backup history UI
          report.js          report page markup
          pwa.js             install prompt, connection, updates
          app.js             state, routing, dialogs, boot
css/navigation.css         shared navigation, tour and responsive layout
sw.js     service worker (cache only, no data access)
manifest.webmanifest
```

The seven domain modules (core, plus-core, reminder-core, intelligence, toolkit-core, backup-core and report-core) are independent of the DOM, which is why Node can test them directly (`tests/*.test.js`). The UI modules take a small `bridge` object from `app.js` (`getState`, `commit`, `replace`, `remove`, `toast`, `confirm`, …) instead of importing global state. That is the only coupling between views. `index.html` loads one deferred classic script per module in dependency order, with `app.js` last.

## Data model

One LocalStorage key holds the entire workspace:

`studysprint.v1` → JSON object

```js
{
  entries:   [{ id, date:'YYYY-MM-DD', subject, topic, minutes, confidence, createdAt, planLink? }],
  goalHours: 10,                    // 0.5–168, half-hour steps
  tasks:     [{ id, title, subject, date, priority:'low|normal|high', done,
                startTime?, duration, recurrence:'none|daily|weekdays|weekly', reminderOffsets:[min] }],
  exams:     [{ id, title, subject, date }],
  cards:     [{ id, subject, question, answer, due, level 0–5 }],
  timer:     { mode:'focus|rest', focus, rest, status, remaining, end, logged, blockLink? },
  chapters:  [{ id, subject, topic, status:'unstarted|learning|completed' }],
  dailyPlan: null | { date, budget, startTime, endTime, breakMinutes,
                items:[{ id, start, end, minutes, subject, topic, reason, source, ref, done,
                         locked?, logged?, reminderOffsetMin? }],
                unscheduled:[…], conflicts:[{a,b}] },
  layout:    { order, hidden, compact, tourSeen },
  reminderSettings: { enabled, browser, sound, quietEnabled, quietStart, quietEnd, snoozeMinutes, dailySummary },
  toolRecords: [...notes, formulas, mistakes, resources, timetableRows, savedSubjects]
}
```

Four keys live outside the workspace export:

- `studysprint.theme` — appearance, kept separate so importing someone else's JSON does not change yours.
- `studysprint.backups.v1` — the snapshot ring buffer.
- `studysprint.reminders.v1` — transient delivery/dismissal state for reminders.
- `studysprint.walkthrough.v1` — per-track walkthrough progress.

`studysprint.report.period` stores the weekly/monthly report preference. `files` are not stored; the toolkit keeps text and links only.

## Validation and migration

`storage.validate()` is the single gate for anything entering the app — a LocalStorage read, an imported JSON file, or a restored snapshot. It:

1. requires an object with an `entries` array of at most 10 000 rows;
2. requires unique string IDs and re-runs `core.validateSession` on every row (dates, lengths, 1–1440 minutes, 1–5 confidence);
3. delegates the other slices to plus/intelligence/toolkit validators, each of which validates or supplies it;
4. throws a readable message on the first problem.

The validators fill fields absent in older exports. Normal edits pass through the same workspace validator after subject normalization. The bridge writes the candidate before publishing it. A write failure throws to the caller. Forms show the error beside the draft, while confirmed operations retain their action for retry. Undo, review counts and success messages follow a successful write.

Destructive replacement compares each workspace slice with its default. For example, a student with a 12-hour goal and zero sessions still has a workspace to protect. The guard validates and stores its snapshot before replacement. A completely default workspace needs no preimage. A snapshot above the existing size limit blocks replacement even after a JSON export. The export is a portable copy.

## Algorithms

All of these are deterministic rules, evaluated in the browser from your own records. There is no model, no network call and no hidden weighting.

- **Rolling week** (`core.summary`): today plus the previous six local dates. `percent = totalMinutes / (goalHours × 60) × 100`.
- **Weakest subject** (`core.groups`): lowest mean of recorded confidence, grouped case-insensitively; ties shown together.
- **Neglected subject**: last recorded date is ≥ 3 calendar days before today.
- **Revision interval** (`plus.revision`): latest confidence 1–5 → 1, 2, 3, 7, 14 days. Due date = last session date + interval.
- **Today's plan** (`intelligence.buildSchedule`): ranks unfinished tasks due today or earlier, due or low-confidence revisions, and incomplete chapters, then places them into the free intervals between fixed timetable rows and the chosen break pattern. A manually moved block keeps its duration and rejects intersections; touching endpoints are allowed. Unscheduled items are returned with a reason.
- **Reminder occurrences** (`reminder-core`): a stable `taskId|day|time|offset` ID makes delivery idempotent across reloads and tabs; recurrence expands through the same helper, quiet hours suppress delivery, and `.ics` export uses floating local times.
- **Report** (`report-core.build`): the same groups and windows as the dashboard, plus a previous-period comparison and six written insights chosen by a fixed priority order (goal, confidence, neglect, share, syllabus, exam, revision, trend).
- **Flashcards**: level 0–5 with intervals 1, 2, 4, 7, 14, 30 days; `again` resets, `good` +1, `easy` +2.
- **Timer**: stores an absolute `end` timestamp, so a throttled background tab does not drift.

## Rendering and security

- All user text passes through an `esc()` helper before `innerHTML`. There is no `eval`, no inline event handler strings, no `dangerouslySetInnerHTML` equivalent beyond escaped templates.
- Resource links are restricted to `http(s)` at validation time; `javascript:` URLs are rejected.
- CSV export prefixes cells that could be read as spreadsheet formulas.
- IDs are `crypto.randomUUID()` where available, with a timestamp+random fallback.
- Icons are painted from an original SVG sprite in `icons.js` via `paintIcons(root)`, not from a CDN.

## Offline behaviour

The worker fetches the declared shell with cache reload and commits the full batch using Cache.addAll. A failed request rejects installation. The previous active worker keeps serving its complete version, including HTML. The cache name includes registration scope and release version. Activation removes obsolete caches in that namespace. For old version-only names, cleanup checks for this app's index and bootstrap and verifies the entries belong to its shell.

The page registers on HTTPS or loopback. Reload messages the registration's waiting worker. Only the tab that requested activation reloads on the corresponding controller change. An initial installation or activation requested in another tab leaves the page in place. The worker stores shell assets. Study records stay in origin-local browser storage.

## Why it is built this way

- **No framework**: the app is a few hundred KB of HTML/CSS/JS and the buildathon rules favour inspectable vanilla code. A framework would add a bundle, a build step and a dependency for no user-visible gain.
- **Pure core + thin UI**: every calculation is in a DOM-free module, which is what makes the 53 unit tests possible without a browser.
- **One storage record**: atomic-enough writes, one validation path, trivial export/import. The cost is that a cross-tab write is last-writer-wins; see limitations below.
- **Snapshots in LocalStorage**: zero dependencies, works offline, and protects the realistic failure (mistakes, bad import). It does not protect against clearing site data, so JSON export stays the portable backup.
- **One guarded path for destructive actions**: `StudyBackup.protect(state, note, run)` writes a forced snapshot, then calls `run` only if the write succeeded. On failure it opens a dialog offering export or cancel. No caller can forget the safety step.

## Security headers and CSP

The page ships a `<meta>` CSP so the policy applies on any static host, and `vercel.json` repeats it as a real header plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `X-Frame-Options: DENY` and `frame-ancestors 'none'`.

- `script-src 'self'` — no inline scripts and no `eval`; the theme bootstrap is `js/theme-boot.js`.
- `style-src 'self' 'unsafe-inline'` — needed because chart bars, progress meters and theme swatches set computed widths/heights through `style` attributes. This is the only relaxed directive; no user-controlled CSS is injected.
- `img-src 'self' data:`; `worker-src 'self'` for the service worker; `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`.
- SVG icons are inline markup from a local sprite, not `<img>` URLs, and charts are plain SVG elements, so neither needs a remote origin.

## Known limitations

- Cross-tab edits are not transactional. Two tabs editing at once can overwrite each other; a `storage` event refreshes the other tab afterwards.
- Snapshots share the origin quota. Each snapshot is capped at 256 KB, at most five are kept, and the ring is capped at 1.2 MB. A quota error evicts the oldest snapshot and retries; if the new snapshot alone cannot fit, the destructive action is blocked.
- The timer stops ticking when the tab is closed; the absolute deadline is restored on reload, but no notification fires while closed.
- Printing depends on the browser's print CSS support. The report is designed for A4; other paper sizes reflow.
