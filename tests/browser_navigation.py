"""Navigation checks use the shipped shell and a fresh browser context."""
def check_navigation(browser, base, check):
    context = browser.new_context(viewport={"width": 1360, "height": 900})
    try:
        page = context.new_page()
        page.goto(base + "index.html#reports")
        if page.locator("#welcome-strip").is_visible():
            page.locator("#welcome-fresh").click()
        page.locator("#tour-skip").wait_for(state="visible", timeout=10000)
        page.click("#tour-skip")
        page.goto(base + "index.html#reports")
        primary = page.locator(".nav [data-nav]")
        check("six primary destinations", primary.all_text_contents() == ["Today","Planner","Study","Revision","Progress","Toolkit"])
        check("legacy report opens Progress", page.locator("#reports").is_visible()
              and page.locator(".nav [aria-current]").inner_text() == "Progress")
        page.click(".nav a[href='#planner']")
        page.click("#section-tabs a[href='#calendar']")
        page.locator("#calendar-grid").wait_for(state="visible")
        check("calendar tab shows calendar and day details", page.locator("#calendar-grid").is_visible()
              and page.locator("#day-detail").is_visible() and page.locator("#task-list").is_hidden())
        page.click("#section-tabs a[href='#timetable']")
        page.locator("#toolkit").wait_for(state="visible")
        check("planner timetable uses existing toolkit editor", page.locator("#tool-add").inner_text() == "+ New class"
              and page.locator("#tool-tabs").is_hidden())
        page.go_back()
        page.locator("#calendar-grid").wait_for(state="visible")
        check("back restores calendar tab", page.locator("#calendar-grid").is_visible())
        page.click("#compact-toggle")
        page.reload()
        check("collapsed desktop navigation persists", page.locator("html.compact").count() == 1
              and page.locator(".nav a").first.get_attribute("aria-label") == "Today")
        page.click("#auto-hide")
        page.mouse.move(600, 400)
        page.reload()
        sidebar = page.locator(".sidebar")

        def wait_for_sidebar(visible):
            for _ in range(40):
                box = sidebar.bounding_box()
                if (box["x"] >= 0 if visible else box["x"] + box["width"] <= 9):
                    return
                page.wait_for_timeout(50)
            raise AssertionError(f"Expected sidebar visible={visible}, got {box}")


        wait_for_sidebar(False)
        check("auto-hide persists in compact mode", page.get_attribute("#auto-hide", "aria-pressed") == "true")
        page.mouse.move(2, 300)
        wait_for_sidebar(True)
        check("left edge reveals compact sidebar", sidebar.bounding_box()["width"] == 76)
        page.mouse.move(600, 400)
        wait_for_sidebar(False)
        page.keyboard.press("Tab")
        page.locator(".sidebar .brand").focus()
        wait_for_sidebar(True)
        check("keyboard focus reveals sidebar", page.locator(".brand:focus").count() == 1)
        page.set_viewport_size({"width":390, "height":844})
        nav = page.locator(".nav").bounding_box()
        check("mobile bottom navigation fits six labeled links", abs(nav["y"] + nav["height"] - 844) < 2
              and all(link.is_visible() for link in primary.locator("span").all())
              and page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        page.click(".nav a[href='#study']")
        page.click("#section-tabs a[href='#focus']")
        page.click("#zen-toggle")
        page.locator(".zen #focus").wait_for(state="visible")
        check("Zen mode hides both navigation levels", page.locator(".nav").is_hidden() and page.locator("#section-tabs").is_hidden())
        page.keyboard.press("Escape")
        page.click(".utility-nav a[href='#help']")
        page.locator("#help").wait_for(state="visible")
        check("Help is separately reachable", page.locator("#help").is_visible())
    finally:
        context.close()
