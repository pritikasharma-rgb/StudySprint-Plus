"""Browser integration checks using isolated fictional workspaces and controlled local time."""
from datetime import datetime, timezone


def check_schedule(browser, base, check):
    ctx = browser.new_context(timezone_id="UTC")
    try:
        page = ctx.new_page()
        page.goto(base)
        if page.locator("#welcome-strip").is_visible():
            page.locator("#welcome-fresh").click()
        page.locator("#tour-skip").wait_for(state="visible", timeout=10000)
        page.click("#tour-skip")
        page.evaluate("""() => {
          const s=StudyStorage.defaults(), date=StudyCore.today();
          s.layout.tourSeen=true;
          s.tasks=[{id:'task',title:'Practice',subject:'Math',date,priority:'high',done:false}];
          s.chapters=[{id:'chapter',subject:'Physics',topic:'Light',status:'learning'}];
          StudyStorage.write(s);
        }""")
        page.goto(base+"index.html#daily")
        page.reload()
        page.fill('#plan-form [name=budget]', "100")
        page.fill('#plan-form [name=breakMinutes]', "0")
        page.click('#plan-form button[type=submit]')
        rows=page.locator('#plan-list')
        times=rows.locator('[data-plan-time]')
        check("schedule offers optional reminder only on independent study block", times.count()==2 and rows.locator('[data-plan-remind]').count()==1)
        old=times.nth(1).input_value()
        times.nth(1).fill(times.first.input_value())
        check("manual overlap refused and previous time restored", times.nth(1).input_value()==old and "overlaps" in page.locator("#plan-error").inner_text())
        times.nth(1).fill("17:00")
        rows.locator('[data-plan-remind]').click()
        rows.locator('[data-plan-lock]').last.click()
        page.click('#plan-reschedule'); page.click('#confirm-action')
        plan=page.evaluate("StudyStorage.read().data.dailyPlan")
        locked=next(x for x in plan['items'] if x.get('locked'))
        check("reschedule retains manual time, stable reminder and lock", locked["start"]=="17:00" and locked["reminderOffsetMin"]==10)
        rows.locator('[data-plan-log]').last.click(); page.click('#confirm-action')
        page.click('#session-form button[type=submit]')
        check("block log is atomic and repeat control disabled", rows.locator('[data-plan-log]').last.is_disabled() and page.evaluate("StudyStorage.read().data.entries.length")==1)
        rows.locator('[data-plan-task-done]').click(); page.click('#confirm-action')
        check("linked task completion is idempotent", rows.locator('[data-plan-task-done]').is_disabled() and page.evaluate("StudyStorage.read().data.entries.length")==1)
        page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
        ctx.set_offline(True); page.reload()
        check("offline reload retains edited block and saved session", page.evaluate("StudyStorage.read().data.dailyPlan.items.some(x=>x.logged && x.locked && x.start==='17:00')"))
        page.click('.nav a[href="#today"]')
        card=page.locator('#daily-widget')
        check("Today omits completed activities from next focus shortcut", card.locator('[data-plan-focus]').count()==0 and card.locator('a[href="#daily"]').is_visible())
    finally:
        ctx.close()


def check_reminder_delivery(browser, base, check):
    ctx=browser.new_context(timezone_id="UTC")
    try:
        a=ctx.new_page(); b=ctx.new_page()
        for page in (a,b):
            page.clock.set_fixed_time(datetime(2026,12,14,0,5,tzinfo=timezone.utc))
            page.goto(base)
            if page.locator('#tour-dialog').is_visible(): page.click('#tour-skip')
        a.evaluate("""() => {
          const s=StudyStorage.defaults();
          s.layout.tourSeen=true;s.reminderSettings.dailySummary=false;
          s.tasks=[{id:'weekly',title:'Practice',subject:'Math',date:'2026-12-07',startTime:'00:10',
            reminderOffsets:[10],priority:'normal',recurrence:'weekly',done:false}];
          StudyStorage.write(s);
        }""")
        a.reload(); b.reload()
        count=lambda: sum(p.locator('[data-reminder-id]').count() for p in (a,b))
        a.wait_for_timeout(250)
        check("two tabs claim one recurring reminder with Web Locks", a.evaluate("!!navigator.locks") and count()==1)
        owner=next(p for p in (a,b) if p.locator('[data-reminder-id]').count())
        owner.locator('[data-reminder-id] [data-reminder-snooze]').first.click()
        owner.wait_for_timeout(100)
        check("snooze releases popup and persists wake time", count()==0 and owner.evaluate("Object.keys(JSON.parse(localStorage.getItem('studysprint.reminders.v1')).snoozed).length===1"))
        for p in (a,b):
            p.clock.set_fixed_time(datetime(2026,12,14,0,16,tzinfo=timezone.utc))
            p.evaluate("StudyReminders.sync()")
        a.wait_for_timeout(200)
        check("snoozed reminder redelivers once across tabs", count()==1)
        owner=next(p for p in (a,b) if p.locator('[data-reminder-id]').count())
        owner.locator('[data-reminder-id] [data-reminder-dismiss]').first.click()
        owner.wait_for_timeout(100)
        travel=browser.new_context(timezone_id="America/New_York",storage_state=ctx.storage_state())
        owner=travel.new_page()
        owner.clock.set_fixed_time(datetime(2026,12,14,0,16,tzinfo=timezone.utc))
        owner.goto(base)
        check("floating ICS keeps wall time after timezone change",owner.evaluate("""() => {
          const t=StudyStorage.read().data.tasks[0];
          return StudyReminderCore.toIcs([t]).includes('DTSTART:20261207T001000') &&
            StudyReminderCore.localDateTime('2026-12-14','00:10').toISOString()==='2026-12-14T05:10:00.000Z';
        }"""))
        check("dismissal retained after timezone change",owner.evaluate("Object.keys(JSON.parse(localStorage.getItem('studysprint.reminders.v1')).dismissed).length===1"))
        travel.close()
        # Cancel in the other tab while a recurring reminder is snoozed.
        a.evaluate("""() => {
          const s=StudyStorage.read().data;
          s.tasks[0].done=true;
          StudyStorage.write(s);
          const k='studysprint.reminders.v1', r=JSON.parse(localStorage.getItem(k));
          const id=Object.keys(r.dismissed)[0]; delete r.dismissed[id]; delete r.delivered[id];
          r.snoozed[id]=Date.now();localStorage.setItem(k,JSON.stringify(r));
        }""")
        for p in (a,b):
            p.clock.set_fixed_time(datetime(2026,12,14,0,18,tzinfo=timezone.utc))
            p.evaluate("StudyReminders.sync()")
        a.wait_for_timeout(200)
        check("cancelled task cannot redeliver an outstanding snooze", count()==0)
    finally:
        ctx.close()
