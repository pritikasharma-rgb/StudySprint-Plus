"""Exercise the shipped walkthrough with isolated browser storage."""
def check_walkthrough(browser, base, check, screenshots=False):
    context = browser.new_context(viewport={"width":1280,"height":820}, reduced_motion="reduce")
    try:
        page = context.new_page()
        page.goto(base + "index.html#reports")
        dialog = page.locator("#tour-dialog")
        raw = lambda: page.evaluate("localStorage.getItem('studysprint.v1')")
        check("first launch opens welcome at Today", page.locator("#welcome-strip").is_visible() and page.url.endswith("#overview"))
        if screenshots:
            page.screenshot(path="docs/v2.1-b-desktop.png")
        page.evaluate("""() => {
          const write = Storage.prototype.setItem;
          Storage.prototype.setItem = function(key, value) {
            if (key === 'studysprint.v1') throw new DOMException('Full', 'QuotaExceededError');
            return write.call(this, key, value);
          };
        }""")
        page.click("#welcome-sample")
        check("failed sample save keeps both choices available", raw() is None and
              page.is_visible("#welcome-sample") and page.is_visible("#welcome-fresh"))
        page.goto(base + "index.html#reports")
        page.reload()
        page.click("#welcome-fresh")
        check("Start fresh opens the tutorial", dialog.is_visible() and page.url.endswith("#overview"))
        page.click("#tour-next")
        month = page.locator("#calendar-label").inner_text()
        page.click("#cal-next")
        check("spotlight permits real calendar practice", page.locator("#calendar-label").inner_text() != month)
        page.click("#tour-back")
        check("Back navigates to the previous target", page.url.endswith("#overview"))
        page.click("#tour-next")
        page.keyboard.press("Escape")
        check("Escape pauses and restores deep link", dialog.is_hidden() and page.url.endswith("#reports"))
        page.reload()
        page.click(".utility-nav a[href='#help']")
        page.click("#tour-resume")
        check("Resume restores saved step after reload", page.url.endswith("#calendar"))
        page.set_viewport_size({"width":390,"height":844})
        page.click("#tour-next")
        page.fill("#search", "Geometry")
        page.keyboard.press("Tab")
        check("keyboard cycles from practice control into tooltip", page.evaluate("document.querySelector('#tour-dialog').contains(document.activeElement)"))
        box = dialog.bounding_box()
        check("mobile tooltip fits viewport", 0 <= box['x'] and box['x']+box['width'] <= 390 and 0 <= box['y'] and box['y']+box['height'] <= 844)
        if screenshots:
            page.screenshot(path="docs/v2.1-b-mobile.png")
        for route in ["revision","analytics","toolkit","settings"]:
            page.click("#tour-next")
            check("walkthrough opens " + route, page.url.endswith("#"+route))
        page.get_by_role("button",name="Finish",exact=True).click()
        page.reload()
        check("completion survives reload", dialog.is_hidden() and page.url.endswith("#help"))
        page.click("#help [data-tour]")
        check("Replay starts at first step", page.url.endswith("#overview"))
        page.click("#tour-skip")
        page.reload()
        check("Skip suppresses automatic reopening", dialog.is_hidden())
        page.click('[data-guide="Planner"]')
        page.click("#tour-next")
        check("contextual Planner tour visits task filter", page.url.endswith("#planner") and page.locator("#task-filter").is_enabled())
        page.click("#tour-next")
        check("demonstrations leave workspace and snapshots untouched", raw() is None and page.evaluate("localStorage.getItem('studysprint.backups.v1')") is None)
        page.evaluate("document.querySelector('#stats').hidden=true")
        page.click("#help [data-tour]")
        check("missing target allows continuation", "hidden" in page.locator("#tour-copy").inner_text() and page.locator("#tour-next").is_enabled())
        page.click("#tour-pause")
        page.evaluate("document.querySelector('#stats').hidden=false")
        page.set_viewport_size({"width":1280,"height":820})
        page.click("#compact-toggle")
        for theme in ["light","dark","midnight","mocha","ocean","paper","rosewood"]:
            page.click(".utility-nav a[href='#settings']")
            page.select_option("#theme-select", theme)
            page.click(".utility-nav a[href='#help']")
            page.click('[data-guide="Settings"]')
            check(theme + " supports anchored tour in compact mode", page.locator("html.compact").count() == 1
                  and page.locator("#tour-ring").is_visible()
                  and page.evaluate("getComputedStyle(document.querySelector('#tour-dialog')).backgroundColor === getComputedStyle(document.querySelector('#settings .settings-panel')).backgroundColor"))
            page.click("#tour-pause")
        check("pause restores keyboard focus to Help launcher", page.evaluate("document.activeElement.dataset.guide") == "Settings")
        page.evaluate("""() => {
          localStorage.removeItem('studysprint.walkthrough.v1');
          localStorage.setItem('studysprint.v1', JSON.stringify({entries:[],goalHours:14,layout:{compact:true,tourSeen:true}}));
        }""")
        before = raw()
        page.reload()
        check("legacy tour dismissal is respected", dialog.is_hidden())
        page.click("#help [data-tour]")
        page.click("#tour-next"); page.click("#tour-skip")
        check("existing workspace survives replay byte-for-byte", raw() == before)
        sample = browser.new_page(viewport={"width":390,"height":844})
        sample.goto(base)
        sample.click("#welcome-sample")
        sample.reload()
        check("Class 9 sample persists and welcome closes", sample.is_hidden("#welcome-strip")
              and sample.evaluate("StudyStorage.read().data.tasks.some(t => t.title.includes('Polynomials'))"))
        sample.context.close()
    finally:
        context.close()
