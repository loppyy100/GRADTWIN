"""Run the deployed GradTwin preload check with Python 3 and PySide6 WebEngine.

Use a fresh off-the-record Chromium profile and three fictional guest students.
This exercises the deployed data providers, consuming their normal search quota.
Guest data stays in the temporary browser. The check uploads no student files.
"""
import json
import os
import sys
import time

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
from PySide6.QtCore import QEventLoop, QTimer, QUrl
from PySide6.QtWebEngineCore import QWebEnginePage, QWebEngineProfile
from PySide6.QtWebEngineWidgets import QWebEngineView
from PySide6.QtWidgets import QApplication

SITE = "https://gradtwin.vercel.app/home"
STUDENTS = [
    ("Fine Art", "Bahamas", "University of The Bahamas", "Artist", "art"),
    ("Computer Science", "China", "Harbin Institute of Technology", "Software developer", "cs"),
    ("Nursing", "Nigeria", "University of Lagos", "Nurse", "nursing"),
]


def wait(ms):
    loop = QEventLoop()
    QTimer.singleShot(ms, loop.quit)
    loop.exec()


def js(body):
    results = []
    page.runJavaScript("JSON.stringify((()=>{" + body + "})())", results.append)
    for _ in range(200):
        if results:
            return json.loads(results[0]) if results[0] else None
        wait(15)
    raise RuntimeError("Browser script timed out")


def until(code, seconds, message):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        if js("return !!(" + code + ")"):
            return
        wait(200)
    raise RuntimeError(message)


def check(student):
    major, country, school, role, deck_key = student
    js("window.__previousDocument=true")
    view.setUrl(QUrl(SITE))
    until("!window.__previousDocument && document.readyState==='complete' && typeof prepareSubject==='function' "
          "&& typeof warmSources==='function' && local===true && !busy && !profile "
          "&& document.querySelector('#utility [data-action=sample]')",
          22, "Cannot reach the updated GradTwin release at " + SITE)
    if view.url().host() != QUrl(SITE).host():
        raise RuntimeError("Unexpected host")
    details = dict(name="Student Example", age="", school=school, country=country, major=major,
                   role=role, duration="4", year="2", goals=["study", "career", "events"])
    js("document.querySelector('#skip-intro')?.click(); guest=true; draft={...fresh(),..."
       + json.dumps(details) + ",work:{...newWork(),tourSeen:true}};finish();")
    until("profile && !busy && deskSources && route==='home'", 8, "Guest setup failed")
    until("!deskSources.pending", 52, "Preload did not finish")
    state = js("""return Object.fromEntries(Object.entries(deskSources.defaults).map(
        ([k,s])=>[k,{live:s.cached?0:s.cards.length,cached:s.cached?s.cards.length:0,
        seeded:deskResults(k,s).filter(c=>c.seeded).length,
        updated:sourceStamp(s),reason:s.reason||''}]))""")
    counts = {}
    errors = []
    if not state or len(state) != 6:
        raise RuntimeError("Preload state missing")
    for kind, info in state.items():
        if not info["updated"]:
            errors.append(kind + " · " + (info["reason"] or "no timestamp"))
    if js("return currentDeck()[0]") != deck_key:
        errors.append("Wrong deck")
    counts["cards"] = js("return currentDeck()[2].length")
    for route, label, selector in [
        ("home", "home", ".bulletins > article"),
        ("career", "jobs", "#search-results .listing"),
        ("campus", "events", "#search-results .result-card"),
        ("campus", "groups", "#search-results .result-card"),
        ("admissions", "programs", "#program-results .program-card"),
    ]:
        if label == "groups":
            js("document.querySelector('[data-action=search][data-kind=groups]').click()")
        elif route != "home":
            js("navigate(" + json.dumps(route) + ")")
        wait(120)
        counts[label] = js("return document.querySelectorAll(" + json.dumps(selector) + ").length")
        if js("return document.documentElement.scrollWidth>document.documentElement.clientWidth+2"):
            errors.append(label + " exceeds viewport")
    for label, total in counts.items():
        if total is None or total < 15:
            errors.append(label + " below 15")
    # Verify a real reload before removing this fictional guest from the private browser.
    js("navigate('planner');window.__beforeReload=true")
    page.triggerAction(QWebEnginePage.WebAction.ReloadAndBypassCache)
    until("!window.__beforeReload && typeof profile!=='undefined' && !busy && "
          "profile?.major===" + json.dumps(major) + " && route==='planner'",
          22, "Guest or route lost on reload")
    if not js("return document.querySelector('.site-credit')?.innerText.includes('Tobi Adepoju')"):
        errors.append("Author credit missing")
    js("navigate('profile'); document.querySelector('[data-action=out]').click(); "
       "document.querySelector('[data-action=confirmGuestEnd]').click();")
    until("!profile && !localStorage.getItem(guestKey)", 5, "Ending the guest session failed")
    print(json.dumps(dict(major=major, country=country, counts=counts, sources=state, issues=errors),
                     ensure_ascii=False), flush=True)
    return not errors


if __name__ == "__main__":
    app = QApplication([])
    view = QWebEngineView()
    browser = QWebEngineProfile(app)
    page = QWebEnginePage(browser, view)
    view.setPage(page)
    view.resize(int(sys.argv[1]) if len(sys.argv) > 1 else 1366, 900)
    view.show()
    failed = False
    try:
        for person in STUDENTS:
            if not check(person):
                failed = True
    except RuntimeError as exc:
        print(str(exc), file=sys.stderr)
        failed = True
    finally:
        view.close()
        page.deleteLater()
        wait(50)
    sys.exit(1 if failed else 0)
