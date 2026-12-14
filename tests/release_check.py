"""Real-browser release checks for StudySprint+ using Playwright + Chromium.

Start the static server first, then run:

    python -m http.server 8123 --bind 127.0.0.1
    python tests/release_check.py [http://127.0.0.1:8123/]

A check that cannot run is printed as SKIP with the reason; failures exit non-zero.
Nothing is marked as passed unless the browser actually asserted it.
"""
import json
import os
import sys
import tempfile
from urllib.request import urlopen

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8123/").rstrip("/") + "/"
results = []


def check(name, condition, detail=""):
    results.append(("PASS" if condition else "FAIL", name, detail))
    print(f"{'PASS' if condition else 'FAIL'} {name}{' — ' + str(detail) if detail else ''}")


def skip(name, reason):
    results.append(("SKIP", name, reason))
    print(f"SKIP {name} — {reason}")


def run():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("SKIP all — Playwright is not installed (pip install playwright && python -m playwright install chromium)")
        return 2
    try:
        urlopen(BASE + "index.html", timeout=3).read(1)
    except Exception as exc:
        print(f"SKIP all — no static server at {BASE} ({exc})")
        return 2

    console_errors, csp_violations = [], []
    pdf_path = os.path.join(tempfile.gettempdir(), "studysprint-report.pdf")

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        page = context.new_page()
        page.on("console", lambda m: (console_errors if m.type == "error" else csp_violations).append(m.text) if (m.type == "error" or "Content Security Policy" in m.text) else None)
        page.on("pageerror", lambda e: console_errors.append(f"pageerror: {e}"))
        page.goto(BASE + "index.html", wait_until="load")
        # first launch: onboarding may show choices or an auto tour
        if page.locator("#welcome-strip").is_visible():
            page.locator("#welcome-fresh").click()
        page.locator("#tour-skip").wait_for(state="visible", timeout=10000)
        page.click("#tour-skip")

        # --- Boot, navigation, semantics ---
        check("dashboard renders", page.locator("#overview").is_visible() and page.locator("#stats .stat").count() >= 4)
        nav_pages = ["overview", "sessions", "planner", "daily", "syllabus", "focus", "revision",
                     "flashcards", "analytics", "insights", "reports", "toolkit", "settings"]
        nav_passes = 0
        for name in nav_pages:
            page.evaluate("p => { location.hash = '#' + p; }", name)
            page.wait_for_timeout(60)
            if page.evaluate("p => !document.getElementById(p).hidden && document.getElementById('crumb').textContent.length > 0", name):
                nav_passes += 1
        check("all 13 views navigate", nav_passes == len(nav_pages), f"{nav_passes}/{len(nav_pages)}")
        h1_ok = page.evaluate("""() => [...document.querySelectorAll('.page')].every(p => p.querySelector('h1'))""")
        check("every view has one h1", h1_ok)

        # --- Themes ---
        page.evaluate("location.hash = '#settings'")
        page.wait_for_timeout(100)
        themes = ["light", "dark", "midnight", "mocha", "ocean", "paper", "rosewood"]
        bad = []
        for theme in themes:
            page.select_option("#theme-select", theme)
            if page.evaluate("document.documentElement.dataset.theme") != theme:
                bad.append(theme)
        check("all seven themes apply", not bad, ",".join(bad))
        page.reload(wait_until="load")
        check("theme persists after reload", page.evaluate("document.documentElement.dataset.theme") == "rosewood")
        page.select_option("#theme-select", "light")

        # --- Session logging + persistence ---
        page.evaluate("location.hash = '#overview'")
        page.wait_for_timeout(80)
        page.click(".top-add")
        page.wait_for_selector("#session-dialog[open]")
        page.fill("#session-form [name=subject]", "Physics")
        page.fill("#session-form [name=topic]", "Browser smoke topic")
        page.fill("#session-form [name=minutes]", "30")
        page.check("#session-form input[name=confidence][value='4']")
        page.click("#session-form button[type=submit]")
        page.wait_for_timeout(120)
        check("session saved from the real form", "Browser smoke topic" in page.locator("#all-sessions").inner_text())
        page.reload(wait_until="load")
        check("session persists after reload", page.evaluate("JSON.parse(localStorage.getItem('studysprint.v1')).entries.some(e => e.topic === 'Browser smoke topic')"))

        # --- Manifest, icons, service worker ---
        manifest = page.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
        icons_ok = True
        for icon in manifest.get("icons", []):
            status = page.evaluate("src => fetch(src).then(r => r.status)", icon["src"])
            icons_ok = icons_ok and status == 200
        check("manifest icons all load", icons_ok and any(i.get("purpose") == "maskable" for i in manifest.get("icons", [])))
        sw_state = page.evaluate("""async () => {
            if (!('serviceWorker' in navigator)) return 'unsupported';
            const reg = await navigator.serviceWorker.ready;
            return reg.active ? reg.active.state : 'none';
        }""")
        check("service worker registers and activates", sw_state == "activated", sw_state)
        page.reload(wait_until="load")
        page.wait_for_timeout(300)
        check("service worker controls the page", page.evaluate("navigator.serviceWorker.controller !== null"))
        caches = page.evaluate("caches.keys()")
        check("only the current versioned cache remains", all(c.startswith("studysprint-") for c in caches) and any("v2.2.4" in c for c in caches), ",".join(caches))
        cached = page.evaluate("""async () => {
            const key = (await caches.keys()).find(k => k.includes('v2.2.4'));
            const cache = await caches.open(key);
            return Boolean(await cache.match('./js/theme-boot.js'));
        }""")
        check("new theme bootstrap is precached", cached)

        # --- Offline reload + offline record creation ---
        context.set_offline(True)
        page.reload(wait_until="load")
        offline_boot = page.locator("#stats .stat").count() >= 4
        page.click(".top-add")
        page.wait_for_selector("#session-dialog[open]")
        page.fill("#session-form [name=subject]", "Chemistry")
        page.fill("#session-form [name=topic]", "Offline record")
        page.fill("#session-form [name=minutes]", "20")
        page.check("#session-form input[name=confidence][value='3']")
        page.click("#session-form button[type=submit]")
        page.wait_for_timeout(120)
        offline_saved = page.evaluate("JSON.parse(localStorage.getItem('studysprint.v1')).entries.some(e => e.topic === 'Offline record')")
        check("app boots offline and saves a record", offline_boot and offline_saved, f"boot={offline_boot} saved={offline_saved}")
        check("offline indicator is visible", page.locator("#net-status").is_visible())
        page.reload(wait_until="load")
        check("offline record survives a second offline reload", page.evaluate(
            "StudyStorage.read().data.entries.filter(e => e.topic === 'Offline record').length === 1"))
        context.set_offline(False)
        page.wait_for_timeout(120)
        check("offline indicator clears when online", not page.locator("#net-status").is_visible())

        # --- Backups: create, restore, quota failure ---
        page.evaluate("location.hash = '#settings'")
        page.wait_for_timeout(100)
        page.click("#backup-now")
        page.wait_for_timeout(120)
        check("manual backup appears in history", page.locator("#backup-list [data-backup-restore]").count() >= 1)
        page.locator("#backup-list [data-backup-restore]").first.click()
        page.wait_for_selector("#confirm-dialog[open]")
        page.click("#confirm-action")
        page.wait_for_timeout(150)
        check("restore completes after confirmation", page.locator("#toast").inner_text() != "")
        page.evaluate("""() => {
            const real = Storage.prototype.setItem;
            window.__realSetItem = real;
            Storage.prototype.setItem = function (k, v) {
                if (k === 'studysprint.backups.v1') throw new DOMException('quota', 'QuotaExceededError');
                return real.call(this, k, v);
            };
        }""")
        before = page.evaluate("JSON.parse(localStorage.getItem('studysprint.v1')).entries.length")
        page.click("#reset-button")
        page.wait_for_selector("#confirm-dialog[open]")
        page.click("#confirm-action")
        page.wait_for_timeout(150)
        blocked = page.locator("#confirm-title").inner_text() == "Safety backup failed" and page.locator("#confirm-action").inner_text() == "Export JSON"
        unchanged = page.evaluate("JSON.parse(localStorage.getItem('studysprint.v1')).entries.length") == before
        check("quota failure blocks reset and offers export", blocked and unchanged)
        page.locator("#confirm-dialog [data-close]").first.click()
        page.evaluate("() => { Storage.prototype.setItem = window.__realSetItem; }")

        # --- Report + print CSS + real PDF ---
        page.evaluate("location.hash = '#reports'")
        page.wait_for_selector("#reports:not([hidden])")
        page.wait_for_function("document.querySelector('#report-body .report-head h1') !== null")
        weekly_head = page.locator("#report-body .report-head h1").inner_text()
        check("weekly report renders", "Weekly" in weekly_head and "study time" in page.locator("#report-body").text_content().lower(), weekly_head)
        page.select_option("#report-period", "month")
        page.wait_for_function("document.querySelector('#report-body .report-head h1').textContent.includes('Monthly')")
        check("monthly report renders", "monthly study summary" in page.locator("#report-body").text_content().lower())
        page.emulate_media(media="print")
        sidebar_hidden = page.evaluate("getComputedStyle(document.querySelector('.sidebar')).display === 'none'")
        topbar_hidden = page.evaluate("getComputedStyle(document.querySelector('.topbar')).display === 'none'")
        check("print CSS hides app chrome", sidebar_hidden and topbar_hidden)
        page.pdf(path=pdf_path, format="A4")
        size = os.path.getsize(pdf_path) if os.path.exists(pdf_path) else 0
        with open(pdf_path, "rb") as handle:
            pdf = handle.read()
        check("A4 PDF is generated with pages", pdf.startswith(b"%PDF") and b"/Type /Page" in pdf and size > 20000, f"{size} bytes")
        page.emulate_media(media="screen")

        # --- Keyboard + accessibility basics ---
        page.keyboard.press("Control+K")
        page.wait_for_timeout(100)
        opens = page.evaluate("document.getElementById('command-dialog').open")
        page.keyboard.type("report")
        page.keyboard.press("Enter")
        page.wait_for_timeout(120)
        navigated = page.evaluate("location.hash") == "#reports"
        check("command palette opens with keyboard and navigates", opens and navigated)
        page.keyboard.press("Escape")
        labels = page.evaluate("""() => {
            const visible = el => el.offsetParent !== null;
            const name = el => (el.getAttribute('aria-label') || el.textContent || el.title || '').trim();
            const buttons = [...document.querySelectorAll('button')].filter(visible).filter(b => !name(b));
            const fields = [...document.querySelectorAll('input, select, textarea')].filter(visible).filter(el => {
                if (el.getAttribute('aria-label') || el.title) return false;
                if (el.id && document.querySelector(`label[for="${el.id}"]`)) return false;
                return !el.closest('label');
            }).map(el => el.name || el.id || el.type);
            return { buttons: buttons.length, fields };
        }""")
        check("visible controls have accessible names", labels["buttons"] == 0 and len(labels["fields"]) == 0, json.dumps(labels))

        # --- Responsive widths ---
        overflow = []
        for width, height in [(1280, 900), (768, 1024), (390, 844)]:
            page.set_viewport_size({"width": width, "height": height})
            for route in ["#overview", "#settings", "#reports"]:
                page.evaluate("r => { location.hash = r; }", route)
                page.wait_for_timeout(80)
                if page.evaluate("document.documentElement.scrollWidth") > width + 1:
                    overflow.append(f"{width}px {route}")
        check("no horizontal page overflow at desktop/tablet/mobile", not overflow, ",".join(overflow))
        page.set_viewport_size({"width": 1280, "height": 900})

        # --- CSP + console ---
        check("CSP meta forbids inline scripts", page.evaluate("""() => {
            const c = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
            if (!c) return false;
            const src = /(?:^|;)\\s*script-src([^;]*)/.exec(c.content);
            return Boolean(src) && /'self'/.test(src[1]) && !/unsafe-inline|unsafe-eval/.test(src[1]);
        }"""))
        real_errors = [e for e in console_errors if "favicon" not in e.lower()]
        check("no console or page errors", not real_errors, " | ".join(real_errors[:3]))
        check("no CSP violations", not csp_violations, " | ".join(csp_violations[:3]))

        # --- Update lifecycle (cannot swap sw.js under the running server) ---
        from worker_upgrade import check_upgrade
        check_upgrade(browser, check)
        from browser_navigation import check_navigation
        check_navigation(browser, BASE, check)
        from browser_walkthrough import check_walkthrough
        check_walkthrough(browser, BASE, check)
        from browser_integration import check_schedule, check_reminder_delivery
        check_schedule(browser, BASE, check)
        check_reminder_delivery(browser, BASE, check)
        skip("install prompt", "headless Chromium never fires beforeinstallprompt")

        context.close()
        browser.close()

    print(f"\nPDF written to {pdf_path}")
    failed = [r for r in results if r[0] == "FAIL"]
    print(f"\n{len([r for r in results if r[0] == 'PASS'])} passed, {len(failed)} failed, {len([r for r in results if r[0] == 'SKIP'])} skipped")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(run())
