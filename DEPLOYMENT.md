# Deployment

StudySprint+ is a static site: plain HTML, CSS, JavaScript, image and manifest files. Any host that serves files over HTTPS works. No build command, no environment variables, no server code.

## 1. Run it locally

From this folder:

```sh
python -m http.server 8123
```

Windows alternative if `python` is not on PATH: `py -m http.server 8123`. Then open <http://127.0.0.1:8123/>.

Use `localhost`/`127.0.0.1` rather than `file://` if you want the service worker and install prompt to work — browsers only allow service workers on HTTPS or localhost. The app itself works from `file://`; only offline caching and installation are disabled.

Ports matter for data: LocalStorage is per origin, so `localhost:8000` and `localhost:8123` are different stores. Export JSON before switching ports.

Before releasing, run `python tests/release_check.py` against this server: it drives the real app in Chromium (one-time `pip install playwright` and `python -m playwright install chromium`) and prints PASS/FAIL/SKIP. See `docs/TESTING.md`.

## 2. Deploy to Vercel

1. Push the contents of this folder (not the ZIP, not the parent folder) to a GitHub repository.
2. In Vercel: **Add New → Project → Import** the repository.
3. Framework preset **Other**. Build command: empty. Output directory: `.` (or leave the default). Install command: none.
4. Deploy. `vercel.json` adds long-lived caching for `assets/` and `no-cache` for `sw.js` and `index.html`, so a new release is picked up immediately.
5. Open the URL in a private window; confirm the page loads with no console errors, then use DevTools → Application to check the manifest, service worker and cache storage.

No rewrites are needed because navigation is hash-based (`#reports`). The manifest `start_url` is `./index.html`, which works at a domain root or a subpath.

## 3. Deploy to GitHub Pages

1. Push this folder's contents to the repository (root, or a `docs/` folder if you prefer).
2. Settings → Pages → Source: **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. `.nojekyll` is included; keep it. It stops Jekyll from processing the static files.
4. Project sites are served from `/<repo>/`, which matches the relative paths used throughout. Wait for the Pages build, then hard-reload.

GitHub Pages sends `Cache-Control: max-age=600` for most files. After deploying a new build, the service worker's versioned cache plus that 10-minute window means an old shell can survive up to ten minutes; the update banner appears as soon as the new worker is fetched.

## 4. Releasing an update

1. Bump `version` in `package.json`, `VERSION` in `sw.js`, and the version labels in `index.html` (sidebar and footer).
2. Add a `CHANGELOG.md` entry.
3. Commit and deploy.

The service worker fetches its own new version on load, installs the new shell, then waits. Users get a "new version is ready" banner; on Reload the old cache is deleted on activate. Existing LocalStorage data is untouched because the storage key and schema are unchanged (only additive fields).

**Never** change the LocalStorage key casually. If a schema change is unavoidable, accept the old version in `storage.validate()` and add a migration test in `tests/`.

## 5. Post-deploy checklist

- [ ] Site loads over HTTPS with no console errors and no CSP violations in DevTools.
- [ ] Response headers include `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` and `X-Frame-Options`.
- [ ] DevTools → Application → Manifest: name, icons, maskable icon, installability warning absent.
- [ ] DevTools → Application → Service Workers: activated, then tick **Offline** and reload — the app still boots and records sessions.
- [ ] Install prompt/button appears in Chrome/Edge; installed window opens without browser chrome.
- [ ] Log a session, reload, confirm it persists.
- [ ] Settings → Create backup → Restore it; confirm the confirmation dialog appears.
- [ ] Reports → Print / Save PDF produces a clean A4 page without the sidebar.
- [ ] Seven themes switch and persist across reload.
- [ ] Mobile width: navigation, dialogs and report remain usable.

## 6. What not to do

- Do not add a `_headers`, `netlify.toml` or similar unless that host is actually used; extra configs confuse reviewers about the stack.
- Do not enable a build step that rewrites `js/` or `index.html`. Tailwind is already compiled into `css/tailwind.css`.
- Do not deploy with real personal data in LocalStorage or screenshots. The competition entries use fictional data only.
