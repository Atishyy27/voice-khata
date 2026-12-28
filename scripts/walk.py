# Walks the live app as a visitor would, on five screen sizes, and saves pictures: python scripts/walk.py <url> <folder>
import os, sys, time
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].split()[0].rstrip("/"), sys.argv[2]
errs = []
def local(route):
    # Page files from this checkout, voice from the deployed server: python scripts/walk.py <url> <folder> public
    path = route.request.url[len(base):].split("?")[0].split("#")[0].strip("/") or "index"
    f = os.path.join(sys.argv[3], path if "." in path else path + ".html")
    if path.startswith("api/") or not os.path.isfile(f): return route.continue_()
    kind = {"html": "text/html", "css": "text/css", "svg": "image/svg+xml"}.get(f.rsplit(".", 1)[1], "text/javascript")
    route.fulfill(path=f, content_type=kind + "; charset=utf-8")
def ready(p): p.wait_for_function("document.getElementById('status').textContent.match(/Ready|तैयार/)", timeout=15000)
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--password-store=basic", "--mute-audio"])
    def page(w, h, locale="en-IN"):
        c = b.new_context(viewport={"width": w, "height": h}, locale=locale)
        if len(sys.argv) > 3: c.route(base + "/**", local)
        p = c.new_page()
        p.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        p.on("pageerror", lambda e: errs.append("PAGEERR " + str(e)))
        return p
    wide = lambda p: p.evaluate("document.documentElement.scrollWidth - innerWidth")
    B = base + "/app?shop=demo"
    def shot(p, n, **k): p.screenshot(path=f"{out}/{n}.png", **k)
    def ask(p, line):
        n = p.locator(".turn").count(); p.fill("#textIn", line); p.press("#textIn", "Enter")
        p.wait_for_function("n => { const r = document.querySelectorAll('.turn .bubble.bot > div:first-child'); return r.length > n && r[n].textContent !== '-' }", arg=n, timeout=15000)
        print(line, "=>", p.locator(".bubble.bot > div:first-child").last.inner_text()); p.wait_for_timeout(500)
    m = page(390, 844)
    m.goto(base + "/"); m.wait_for_selector("#live li"); m.wait_for_timeout(400); shot(m, "land-390", full_page=True); print("land", wide(m))
    m.goto(B); m.wait_for_selector(".first"); ready(m); shot(m, "home-390"); shot(m, "homefull-390", full_page=True); print("home", wide(m))
    m.click(".first .main"); m.wait_for_selector("#person .remind"); shot(m, "person-390"); print("person", wide(m))
    ask(m, "इसके खाते में दो सौ का आटा जोड़ दो"); shot(m, "talk-390"); m.click("#hideTalk")
    m.click(".remind .main"); m.wait_for_selector(".remind blockquote", timeout=20000); m.wait_for_timeout(700); shot(m, "remind-390")
    st = m.get_attribute(".sechead a.pill", "href"); m.go_back(); m.wait_for_selector(".first"); print("back ok")
    m.click("#tabMine"); m.wait_for_selector(".cats"); shot(m, "mine-390"); ask(m, "चाय बीस, ऑटो पचास"); print("mine", wide(m))
    m.goto(st); m.wait_for_selector(".khata"); shot(m, "statement-390")
    d = page(1440, 900)
    d.goto(base + "/"); d.wait_for_selector("#live li"); d.wait_for_timeout(400); shot(d, "land-1440")
    d.goto(B); d.wait_for_selector(".first"); ready(d); shot(d, "app-1440")
    ask(d, "मोहन ने पाँच सौ दिए"); ask(d, "इसने कहा शुक्रवार को देगा"); shot(d, "talk-1440"); d.click("#tabMine"); d.wait_for_selector(".cats"); shot(d, "mine-1440")
    t = page(820, 1100); t.goto(B); t.wait_for_selector(".first"); t.wait_for_timeout(300); shot(t, "app-820"); print("820", wide(t))
    n = page(320, 640, "hi-IN"); n.goto(B); n.wait_for_selector(".first"); n.wait_for_timeout(300); shot(n, "home-320"); print("320", wide(n))
    n.goto(base + "/app"); n.wait_for_selector(".hero"); shot(n, "empty-320")
    b.close()
print("console errors:", errs)
sys.exit(1 if errs else 0)
