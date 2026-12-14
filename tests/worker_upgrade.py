"""Serve successive worker versions on a disposable origin; production files stay intact."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
from threading import Thread


def check_upgrade(browser, check):
    root = Path(__file__).resolve().parents[1]
    worker = (root / "sw.js").read_text(encoding="utf-8")
    stage = "initial"
    versions = {"initial": "v90.0.1", "broken": "v90.0.2", "fixed": "v90.0.3"}

    class Handler(SimpleHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/sw.js":
                body = re.sub(r"const VERSION = '[^']+'", f"const VERSION = '{versions[stage]}'", worker).encode()
                self.send_response(200)
                self.send_header("Content-Type", "text/javascript")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            elif stage == "broken" and self.path == "/js/theme-boot.js":
                self.send_error(503)
            else:
                super().do_GET()

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

        def log_message(self, *args):
            pass

        def copyfile(self, source, outputfile):
            try:
                super().copyfile(source, outputfile)
            except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
                pass  # Chromium can cancel the remaining requests of a rejected install.

    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()
    context = browser.new_context()
    try:
        page = context.new_page()
        origin = f"http://127.0.0.1:{server.server_port}"
        page.goto(origin + "/assets/logo.svg")
        page.evaluate("""async () => {
          await caches.open('unrelated-app');
          const legacy = await caches.open('studysprint-v2.0.1');
          await legacy.addAll(['/index.html', '/js/app.js']);
          const sibling = await caches.open('studysprint-v2.0.0');
          await sibling.put('/sibling/index.html', new Response('Other app'));
        }""")
        page.goto(origin + "/index.html")
        if page.locator("#welcome-strip").is_visible():
            page.locator("#welcome-fresh").click()
        page.locator("#tour-skip").wait_for(state="visible", timeout=10000)
        page.click("#tour-skip")
        page.evaluate("""async () => {
          if (!navigator.serviceWorker.controller) await new Promise(resolve =>
            navigator.serviceWorker.addEventListener('controllerchange', resolve, {once:true}));
        }""")
        check("initial activation preserves unrelated cache", "unrelated-app" in page.evaluate("caches.keys()"))
        keys = page.evaluate("caches.keys()")
        check("upgrade cleans legacy app cache and preserves sibling cache",
              "studysprint-v2.0.1" not in keys and "studysprint-v2.0.0" in keys)
        page.evaluate("""async () => {
          await caches.open('unrelated-app');
          localStorage.setItem('studysprint.v1', JSON.stringify({entries: [], goalHours: 7}));
        }""")
        update = """async () => {
          const reg = await navigator.serviceWorker.ready;
          const outcome = new Promise(resolve => reg.addEventListener('updatefound', () => {
            const w = reg.installing;
            w.addEventListener('statechange', () => {
              if (['installed', 'redundant'].includes(w.state)) resolve(w.state);
            });
          }, {once:true}));
          await reg.update();
          return outcome;
        }"""
        stage = "broken"
        result = page.evaluate(update)
        check("missing required asset rejects worker installation", result == "redundant")
        context.set_offline(True)
        page.reload()
        check("previous complete shell boots offline after rejected update", page.locator("#stats .stat").count() >= 4)
        context.set_offline(False)
        stage = "fixed"
        page.evaluate(update)
        page.wait_for_selector("#update-banner:not([hidden])")
        page.evaluate("""() => {
          const send = ServiceWorker.prototype.postMessage;
          ServiceWorker.prototype.postMessage = function (...args) {
            sessionStorage.setItem('activationTarget', this.state);
            return send.apply(this, args);
          };
        }""")
        navigations = []
        page.on("framenavigated", lambda frame: navigations.append(frame.url) if frame == page.main_frame else None)
        with page.expect_navigation(wait_until="load", timeout=10000):
            page.click("#update-reload")
        check("Reload messages the waiting worker", page.evaluate("sessionStorage.activationTarget") == "installed")
        page.wait_for_timeout(1800)
        keys = page.evaluate("caches.keys()")
        check("activation preserves unrelated same-origin cache", "unrelated-app" in keys)
        check("activation replaces just the old shell", any("v90.0.3" in k for k in keys)
              and not any("v90.0.1" in k or "v90.0.2" in k for k in keys))
        check("accepted update reloads once and retains workspace", len(navigations) == 1
              and page.evaluate("StudyStorage.read().data.goalHours") == 7
              and page.locator("#update-banner").is_hidden())
    finally:
        context.close()
        server.shutdown()
        server.server_close()
