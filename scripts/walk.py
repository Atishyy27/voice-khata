# Walks the live app as a visitor would, on five screen sizes, and saves pictures: python scripts/walk.py <url> <folder>
import json, os, sys, time
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].split()[0].rstrip("/"), sys.argv[2]
errs = []
# The security headers Vercel will send, so a policy that breaks the page fails here first.
HEADERS = {h["key"].lower(): h["value"] for h in json.load(open("vercel.json"))["headers"][0]["headers"]}
def local(route):
    # Page files from this checkout, voice from the deployed server: python scripts/walk.py <url> <folder> public
    path = route.request.url[len(base):].split("?")[0].split("#")[0].strip("/") or "index"
    f = os.path.join(sys.argv[3], path if "." in path else path + ".html")
    if path == "api/scan":
        # The deployed server may be older than this checkout: answer with a reply recorded from the real reader.
        rows = [["Ramesh Sharma", 340, "credit", False, "2026-12-02", ""], ["Sunita", 1250, "credit", False, "2026-12-05", "chai patti"], ["Ramesh Sharma", 200, "credit", False, "2026-12-09", ""], ["Mohan", 480, "credit", False, "2026-12-14", "aata"], ["Kamal bhai", 75, "credit", False, "2026-12-15", ""], ["Iqbal", 225, "credit", False, "2026-12-22", "cheeni 5kg"]]
        return route.fulfill(status=200, content_type="application/json", body=json.dumps({"rows": [dict(zip(["name", "amount", "direction", "sure", "date", "note"], r)) for r in rows]}))
    if path.startswith("api/") or not os.path.isfile(f): return route.continue_()
    kind = {"html": "text/html", "css": "text/css", "svg": "image/svg+xml", "jpg": "image/jpeg"}.get(f.rsplit(".", 1)[1], "text/javascript")
    route.fulfill(path=f, headers={**HEADERS, "content-type": kind if kind == "image/jpeg" else kind + "; charset=utf-8"})
def until(p, js, arg=None, ms=15000):
    # Playwright's own wait uses eval, which our policy forbids.
    for _ in range(ms // 100):
        if p.evaluate(js, arg): return
        p.wait_for_timeout(100)
    raise TimeoutError("still false after %d ms: %s" % (ms, js[:80]))
def ready(p): until(p, "() => /Ready|तैयार/.test(document.getElementById('status').textContent)")
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--password-store=basic", "--mute-audio", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    def page(w, h, locale="en-IN"):
        c = b.new_context(viewport={"width": w, "height": h}, locale=locale)
        if len(sys.argv) > 3: c.route(base + "/**", local)
        p = c.new_page()
        p.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        p.on("pageerror", lambda e: errs.append("PAGEERR " + str(e)))
        return p
    wide = lambda p: p.evaluate("document.documentElement.scrollWidth - innerWidth")
    B = base + "/app?shop=demo"
    AUDIT = """() => { const bad = []; const vis = e => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width && r.height && c.visibility !== 'hidden' && c.opacity !== '0' && !e.closest('[inert]') };
      if (/undefined|NaN|\\[object/.test(document.body.innerText)) bad.push('broken text');
      const over = document.documentElement.scrollWidth - innerWidth; if (over > 0) bad.push('page scrolls sideways ' + over);
      for (const e of document.querySelectorAll('button, a, select, input')) { if (!vis(e) || e.type === 'file') continue; const r = e.getBoundingClientRect(); if (r.height < 40 && !e.matches('.col, .cell')) bad.push('small ' + (e.className || e.id || e.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
      for (const e of document.querySelectorAll('.tile *, .top *')) { if (vis(e) && e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && !e.closest('.ink, .brand')) bad.push('cut ' + (e.className || e.tagName) + ': ' + e.textContent.slice(0, 24)); }
      for (const w of document.querySelectorAll('.tile')) { const r = w.getBoundingClientRect(); for (const e of w.querySelectorAll('*')) { const q = e.getBoundingClientRect(); if (vis(e) && q.right > r.right + 3 && !e.closest('.strip, .seg, .book, .pile, svg')) { bad.push('spills ' + (e.className || e.tagName) + ' in ' + w.className); break; } } }
      return [...new Set(bad)].slice(0, 8) }"""
    def shot(p, n, **k): p.screenshot(path=f"{out}/{n}.png", **k)
    def audit(p, name):
        r = p.evaluate(AUDIT); print("audit", name, r or "clean"); errs.extend(f"{name}: {x}" for x in r)
    def ask(p, line):
        if not p.locator("#textIn").is_visible(): p.click("#talk"); p.wait_for_selector("#textIn", state="visible"); p.wait_for_timeout(400)
        n = p.locator(".turn").count(); p.fill("#textIn", line); p.press("#textIn", "Enter")
        until(p, "n => { const r = document.querySelectorAll('.turn .bubble.bot > div:first-child'); return r.length > n && r[n].textContent !== '-' }", n)
        print(line, "=>", p.locator(".bubble.bot > div:first-child").last.inner_text()); p.wait_for_timeout(900)
    m = page(390, 844)
    m.goto(base + "/"); m.wait_for_selector("#live li"); m.wait_for_timeout(900); shot(m, "land-390"); audit(m, "land 390")
    m.goto(B); m.wait_for_selector(".w-deck"); ready(m); m.wait_for_timeout(1300); shot(m, "home-390"); shot(m, "homefull-390", full_page=True); audit(m, "home 390")
    top = m.locator(".ask-card h3").last.inner_text(); m.click(".w-deck .pill"); m.wait_for_timeout(500); print("deck", top, "->", m.locator(".ask-card h3").last.inner_text())
    m.locator(".key").nth(3).click(); m.wait_for_timeout(300); print("ring 60+ shows", m.locator(".w-people .row").count(), "people")
    m.locator(".tog").first.click(); m.wait_for_timeout(900); m.evaluate("scrollTo(0, 0)"); shot(m, "dark-390"); m.locator(".tog").nth(1).click(); m.wait_for_timeout(300); shot(m, "hide-390"); m.locator(".tog").nth(1).click(); m.locator(".tog").first.click()
    ask(m, "मोहन ने पाँच सौ दिए"); shot(m, "talk-390"); audit(m, "talk 390"); m.click("#hideTalk"); m.wait_for_timeout(400)
    due = m.locator(".w-say strong").inner_text(); m.click(".w-scan .pill"); m.wait_for_selector(".scanrows li"); m.wait_for_timeout(500); shot(m, "scan-390"); audit(m, "scan 390")
    m.locator(".side").nth(2).click(); m.click("#scanBody .main"); m.wait_for_timeout(1500); print("scan", due, "->", m.locator(".w-say strong").inner_text()); m.click("#scanBody .pill"); m.wait_for_timeout(1500); print("scan undone ->", m.locator(".w-say strong").inner_text()); ready(m)
    m.click(".w-deck .main"); m.wait_for_selector(".remind blockquote", timeout=20000); m.wait_for_timeout(1200); shot(m, "remind-390"); shot(m, "person-390", full_page=True); audit(m, "person 390")
    st = m.get_attribute(".w-log a.pill", "href"); m.go_back(); m.wait_for_selector(".w-deck"); print("back ok")
    m.click("#tabMine"); m.wait_for_selector(".w-where"); m.wait_for_timeout(900); shot(m, "mine-390", full_page=True); audit(m, "mine 390")
    m.goto(st); m.wait_for_selector(".khata"); shot(m, "statement-390"); audit(m, "statement 390")
    d = page(1440, 900)
    d.goto(base + "/"); d.wait_for_selector("#live li"); d.wait_for_timeout(900); shot(d, "land-1440")
    d.goto(B); d.wait_for_selector(".w-deck"); ready(d); d.wait_for_timeout(1300); shot(d, "app-1440"); shot(d, "appfull-1440", full_page=True); audit(d, "home 1440")
    ask(d, "मोहन ने पाँच सौ दिए"); shot(d, "talk-1440"); audit(d, "person 1440"); d.click("#tabMine"); d.wait_for_selector(".w-where"); d.wait_for_timeout(900); shot(d, "mine-1440"); audit(d, "mine 1440")
    for w, h, loc in [(320, 640, "hi-IN"), (360, 740, "hi-IN"), (820, 1180, "en-IN"), (1100, 760, "en-IN"), (1920, 1080, "en-IN")]:
        t = page(w, h, loc); t.goto(B); t.wait_for_selector(".w-deck"); t.wait_for_timeout(1300); shot(t, f"app-{w}", full_page=w < 900); audit(t, f"home {w}"); t.click("#tabMine"); t.wait_for_selector(".w-where"); t.wait_for_timeout(300); audit(t, f"mine {w}")
        t.close()
    b.close()
print("problems:", errs)
sys.exit(1 if errs else 0)
