# Walks the live app as a visitor would, on five screen sizes, and saves pictures: python scripts/walk.py <url> <folder>
import json, os, re, sys, time
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].split()[0].rstrip("/"), sys.argv[2]
errs, LOGS, VOICE = [], [], []
PART = os.environ.get("PART", "")  # phone, tour390, tour1440, wide or sizes; empty walks all of it
# The security headers Vercel will send, so a policy that breaks the page fails here first.
HEADERS = {h["key"].lower(): h["value"] for h in json.load(open("vercel.json"))["headers"][0]["headers"]}
def local(route):
    # Page files from this checkout, voice from the deployed server: python scripts/walk.py <url> <folder> public
    path = route.request.url[len(base):].split("?")[0].split("#")[0].strip("/") or "index"
    f = os.path.join(sys.argv[3], path if "." in path else path + ".html")
    if path == "api/log":
        LOGS.extend(json.loads(route.request.post_data)["events"])
        return route.fulfill(status=204)
    if path == "api/scan":
        # The deployed server may be older than this checkout: answer with a reply recorded from the real reader.
        rows = [["Ramesh Sharma", 340, "credit", False, "2026-12-02", ""], ["Sunita", 1250, "credit", False, "2026-12-05", "chai patti"], ["Ramesh Sharma", 200, "credit", False, "2026-12-09", ""], ["Mohan", 480, "credit", False, "2026-12-14", "aata"], ["Kamal bhai", 75, "credit", False, "2026-12-15", ""], ["Iqbal", 225, "credit", False, "2026-12-22", "cheeni 5kg"]]
        return route.fulfill(status=200, content_type="application/json", body=json.dumps({"rows": [dict(zip(["name", "amount", "direction", "sure", "date", "note"], r)) for r in rows]}))
    if path.startswith("api/") or not os.path.isfile(f): return route.continue_()
    kind = {"html": "text/html", "css": "text/css", "svg": "image/svg+xml", "jpg": "image/jpeg", "mp3": "audio/mpeg"}.get(f.rsplit(".", 1)[1], "text/javascript")
    route.fulfill(path=f, headers={**HEADERS, "content-type": kind if kind in ("image/jpeg", "audio/mpeg") else kind + "; charset=utf-8"})
def until(p, js, arg=None, ms=15000):
    # Playwright's own wait uses eval, which our policy forbids.
    for _ in range(ms // 100):
        if p.evaluate(js, arg): return
        p.wait_for_timeout(100)
    raise TimeoutError("still false after %d ms: %s" % (ms, js[:80]))
def ready(p): until(p, "() => /Ready|तैयार/.test(document.getElementById('status').textContent)")
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--password-store=basic", "--mute-audio", "--autoplay-policy=document-user-activation-required", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    def page(w, h, locale="en-IN"):
        c = b.new_context(viewport={"width": w, "height": h}, locale=locale)
        c.add_init_script("if (!location.search.includes('tour')) localStorage.setItem('vk-tour', '1')")
        if len(sys.argv) > 3: c.route(re.compile("^" + re.escape(base) + "/(?!worklet)"), local)  # a sound worklet is fetched off the page and stalls if caught
        p = c.new_page()
        p.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        p.on("response", lambda r: VOICE.append(f"{r.url.rsplit('/', 1)[1]} {r.status}") if r.url.endswith(".mp3") else None)
        p.on("pageerror", lambda e: errs.append("PAGEERR " + str(e)))
        return p
    wide = lambda p: p.evaluate("document.documentElement.scrollWidth - innerWidth")
    B = base + "/app?shop=demo"
    AUDIT = """() => { const bad = []; const vis = e => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width && r.height && c.visibility !== 'hidden' && c.opacity !== '0' && !e.closest('[inert]') };
      if (/undefined|NaN|\\[object/.test(document.body.innerText)) bad.push('broken text');
      const over = document.documentElement.scrollWidth - innerWidth; if (over > 0) bad.push('page scrolls sideways ' + over);
      for (const e of document.querySelectorAll('button, a, select, input')) { if (!vis(e) || e.type === 'file') continue; const r = e.getBoundingClientRect(); if (r.height < 40 && !e.matches('.col, .cell, [type=checkbox]')) bad.push('small ' + (e.className || e.id || e.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
      for (const e of document.querySelectorAll('.tile *, .top *')) { if (vis(e) && e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && !e.closest('.ink, .brand')) bad.push('cut ' + (e.className || e.tagName) + ': ' + e.textContent.slice(0, 24)); }
      for (const w of document.querySelectorAll('.tile')) { const r = w.getBoundingClientRect(); for (const e of w.querySelectorAll('*')) { const q = e.getBoundingClientRect(); if (vis(e) && q.right > r.right + 3 && !e.closest('.strip, .seg, .book, .pile, svg, .tries')) { bad.push('spills ' + (e.className || e.tagName) + ' in ' + w.className); break; } } }
      return [...new Set(bad)].slice(0, 8) }"""
    def shot(p, n, **k): p.screenshot(path=f"{out}/{n}.png", **k)
    def audit(p, name):
        r = p.evaluate(AUDIT); print("audit", name, r or "clean"); errs.extend(f"{name}: {x}" for x in r)
    def ask(p, line):
        if not p.locator("#textIn").is_visible(): p.click("#talk"); p.wait_for_selector("#textIn", state="visible"); p.wait_for_timeout(400)
        n = p.locator(".turn").count(); p.fill("#textIn", line); p.press("#textIn", "Enter")
        until(p, "n => { const r = document.querySelectorAll('.turn .bubble.bot > div:first-child'); return r.length > n && r[n].textContent !== '-' }", n)
        print(line, "=>", p.locator(".bubble.bot > div:first-child").last.inner_text()); p.wait_for_timeout(900)
    def tab(p, k, sel): p.locator(f"[data-tab={k}]").first.click(); p.wait_for_selector(sel); p.wait_for_timeout(1000)
    if PART in ("", "phone"):
        m = page(390, 844)
        m.goto(base + "/"); m.wait_for_selector("#board .w-deck"); m.wait_for_timeout(2600); shot(m, "land-390"); shot(m, "landfull-390", full_page=True); audit(m, "land 390")
        m.click("#asks button[lang=te-IN]"); m.wait_for_timeout(1200); shot(m, "hear-390"); print("home speaks:", [v for v in VOICE if "ask-" in v], m.locator("#asks [aria-pressed=true]").count(), "pressed"); errs.extend([] if any("ask-te-IN" in v for v in VOICE) else ["home language did not speak"])
        m.goto(B); m.wait_for_selector("#today .w-deck"); ready(m); m.wait_for_timeout(1300); shot(m, "today-390"); shot(m, "todayfull-390", full_page=True); audit(m, "today 390")
        top = m.locator(".ask-card h3").last.inner_text(); m.click(".w-deck .pill"); m.wait_for_timeout(500); print("deck", top, "->", m.locator(".ask-card h3").last.inner_text())
        due = m.locator(".w-say strong").inner_text()
        ask(m, "मोहन ने पाँच सौ दिए"); shot(m, "talk-390"); audit(m, "talk 390"); m.click("#hideTalk"); m.wait_for_timeout(400); print("due", due, "->", m.locator(".w-say strong").inner_text()); due = m.locator(".w-say strong").inner_text()
        tab(m, "customers", "#customers .w-people"); shot(m, "customers-390", full_page=True); audit(m, "customers 390")
        m.click(".w-scan .pill"); m.wait_for_selector(".scanrows li"); m.wait_for_timeout(500); shot(m, "scan-390"); audit(m, "scan 390")
        m.locator(".side").nth(2).click(); m.click("#scanBody .main"); m.wait_for_timeout(1500); m.click("#scanBody .pill"); m.wait_for_timeout(1500)
        tab(m, "today", "#today .w-deck"); print("scan and undo leaves", due, "=", m.locator(".w-say strong").inner_text()); ready(m)
        m.click(".w-deck .main"); m.wait_for_selector(".remind blockquote", timeout=20000); m.wait_for_timeout(1200); shot(m, "remind-390"); shot(m, "person-390", full_page=True); audit(m, "person 390")
        st = m.locator(".w-log a.pill").get_attribute("href"); m.go_back(); m.wait_for_selector("#today .w-deck"); print("back ok")
        tab(m, "reports", "#reports .w-notes"); shot(m, "reports-390", full_page=True); audit(m, "reports 390"); m.locator(".key").nth(3).click(); m.wait_for_selector("#reports .w-people"); print("ring 60+ shows", m.locator(".w-people .row").count(), "people")
        tab(m, "money", "#money .w-where"); shot(m, "money-390", full_page=True); audit(m, "money 390")
        m.click("#gear"); m.wait_for_selector("#settings .w-data"); m.wait_for_timeout(500); shot(m, "settings-390", full_page=True); audit(m, "settings 390")
        m.locator("#settings .tog").first.click(); m.wait_for_timeout(700); tab(m, "today", "#today .w-deck"); shot(m, "dark-390"); tab(m, "reports", "#reports .w-ring"); shot(m, "darkreports-390"); audit(m, "dark 390")
        m.locator("#today").wait_for(state="attached"); tab(m, "customers", "#customers .bar2"); m.click("#customers .bar2 .main"); m.wait_for_selector("#eName"); shot(m, "entry-390"); audit(m, "entry form 390")
        m.fill("#eName", "Naya Grahak"); m.fill("#eAmt", "0"); m.click("#form .main"); print("form refuses 0:", m.locator("#form .bad").inner_text()); m.fill("#eAmt", "125"); m.click("#form .main"); m.wait_for_timeout(1400)
        m.click("#customers .bar2 .pill"); m.wait_for_selector("#entries .w-entries .row"); m.wait_for_timeout(900); shot(m, "entries-390"); audit(m, "entries 390"); print("form wrote:", m.locator("#entries .row").first.inner_text().replace("\\n", " "))
        m.locator("#entries .row").first.click(); m.wait_for_selector("#form .danger"); m.click("#form .danger"); m.wait_for_timeout(900); print("form removed, first is now:", m.locator("#entries .row").first.inner_text().replace("\\n", " ")); m.keyboard.press("Escape")
        n = page(390, 844); n.goto(base + "/app"); n.wait_for_selector(".w-setup"); ready(n); n.wait_for_timeout(600); shot(n, "setup1-390"); audit(n, "setup 390"); n.fill(".w-setup input", "Sharma Store"); n.click(".w-setup .main"); n.wait_for_selector(".w-setup .lgrid"); n.wait_for_timeout(600); shot(n, "setup2-390"); n.click(".w-setup .main"); n.wait_for_selector(".w-scan"); n.wait_for_timeout(600); shot(n, "setup3-390"); audit(n, "setup3 390"); n.close()
        for pg in ("how", "privacy", "judges"): m.goto(base + "/" + pg); m.wait_for_timeout(1200); shot(m, pg + "-390", full_page=True); audit(m, pg + " 390")
        for k in (1, 3): m.goto(f"{B}&try={k}"); until(m, "() => { const r = document.querySelector('.turn .bubble.bot > div:first-child'); return r && r.textContent.length > 3 }"); m.wait_for_timeout(700); shot(m, f"try{k}-390"); print("judge press", k, "=>", m.locator(".bubble.bot > div:first-child").first.inner_text(), "| cards", m.locator(".turn .ecard, .turn .card").count())
        m.goto(st); m.wait_for_selector(".khata"); shot(m, "statement-390"); audit(m, "statement 390")
    # The first minute, played for real on a phone and on a laptop.
    for w, h in [s for s in ((390, 844), (1440, 900)) if PART in ("", f"tour{s[0]}")]:
        f = page(w, h); f.goto(B + "&tour=1"); f.wait_for_selector(".story .crowd"); f.wait_for_timeout(1700); shot(f, f"story1-{w}"); print("tour sound button, direct link:", f.locator(".toursound").inner_text()); [f.click(".toursound") for _ in range(1 if "on" in f.locator(".toursound").inner_text() else 2)]; f.wait_for_timeout(600); print("tour sound button after a tap:", f.locator(".toursound").inner_text()); f.click(".story .scene"); f.wait_for_timeout(1300); shot(f, f"story2-{w}"); f.click(".story .scene"); f.wait_for_timeout(1300); shot(f, f"story3-{w}")
        f.click(".story .main"); f.wait_for_selector(".coach"); ready(f); f.wait_for_timeout(900); shot(f, f"point1-{w}"); f.wait_for_timeout(2300); shot(f, f"point2-{w}"); print("tour points at:", f.locator(".ringat").count(), "buttons"); errs.extend([] if f.locator(".ringat").count() == 2 else [f"tour {w}: nothing is pointed at"]); shot(f, f"coach-{w}"); audit(f, f"coach {w}")
        for n in range(4):
            f.click(".coach .sayline"); f.wait_for_selector(".coach.ok", timeout=25000); f.wait_for_timeout(700); shot(f, f"coach{n + 1}-{w}"); print("tour step", n + 1, "done:", f.locator(".coach h2").inner_text())
            f.wait_for_selector(".coach:not(.ok) .sayline" if n < 3 else ".finish", timeout=30000)
        f.wait_for_timeout(700); shot(f, f"finish-{w}"); print("tour end:", f.locator(".finish h2").inner_text()); f.wait_for_timeout(500); f.click(".finish .main"); f.close()
        missing = [n for n in range(1, 9) if f"en{n}.mp3 200" not in VOICE and f"en{n}.mp3 206" not in VOICE]; errs.extend(f"tour {w}: line {n} never spoke" for n in missing)
    if PART in ("", "wide"):
        d = page(1440, 900)
        d.goto(base + "/"); d.wait_for_selector("#board .w-deck"); d.wait_for_timeout(2600); shot(d, "land-1440"); shot(d, "landfull-1440", full_page=True); audit(d, "land 1440")
        d.goto(B); d.wait_for_selector("#today .w-deck"); ready(d); d.wait_for_timeout(1300); shot(d, "today-1440"); audit(d, "today 1440")
        for k, sel in [("customers", ".w-people"), ("reports", ".w-notes"), ("money", ".w-where"), ("settings", ".w-data")]: tab(d, k, f"#{k} {sel}"); shot(d, f"{k}-1440", full_page=True); audit(d, f"{k} 1440")
    for w, h, loc in [] if PART not in ("", "sizes") else [(320, 640, "hi-IN"), (360, 740, "hi-IN"), (820, 1180, "en-IN"), (1100, 760, "hi-IN"), (1920, 1080, "en-IN")]:
        t = page(w, h, loc); t.goto(base + "/"); t.wait_for_selector("#board .w-deck"); t.wait_for_timeout(700); audit(t, f"land {w}")
        t.goto(B); t.wait_for_selector("#today .w-deck"); t.wait_for_timeout(1200); shot(t, f"today-{w}"); audit(t, f"today {w}")
        for k, sel in [("customers", ".w-people"), ("reports", ".w-notes"), ("money", ".w-where"), ("settings", ".w-data")]: tab(t, k, f"#{k} {sel}"); audit(t, f"{k} {w}")
        t.close()
    # One tap, a real recorded voice in the microphone, and nothing else: it must stop by itself and write the entry.
    if PART in ("", "tour390"):
        k = page(390, 844); k.goto(B + "&tour=1"); k.wait_for_selector(".story .crowd"); k.locator(".story > .quiet").last.click(); k.wait_for_selector(".coach .sayline"); k.wait_for_timeout(1200); print("after skipping the story, points at", k.locator(".ringat").count()); errs.extend([] if k.locator(".ringat").count() == 2 else ["skipping the story loses the pointer"])
        ready(k); r = k.locator("#talk").bounding_box(); k.mouse.click(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2); k.wait_for_timeout(1500); shot(k, "nomic-390"); print("tour with the mic blocked:", k.locator(".coach .small").inner_text(), "|", k.locator("#status").text_content()); errs.extend([] if "mic" in k.locator(".coach .small").inner_text() else ["a blocked mic leads nowhere"])
        k.click(".coach .sayline"); k.wait_for_selector(".coach.ok", timeout=25000); k.wait_for_selector(".coach:not(.ok) .sayline", timeout=30000)
        k.locator(".coach .quiet").last.click(); k.wait_for_timeout(300); errs.extend([] if k.locator(".ringat, .spot, .coach").count() == 0 else ["skip left the pointer behind"]); k.close()
    # Only against a deployed site: a page whose files are swapped in by the test cannot load a sound worklet.
    if PART in ("", "voice") and len(sys.argv) < 4:
        b.close()
        b = pw.chromium.launch(headless=True, args=["--password-store=basic", "--disable-audio-output", "--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + os.path.abspath("scripts/mohan-340.wav"), "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        for how in ("tap", "hold", "silent"):
            v = page(390, 844); v.goto(B); v.wait_for_selector("#today .w-deck"); ready(v); v.wait_for_timeout(500)
            if how == "silent": v.evaluate("navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream")
            r = v.locator("#talk").bounding_box(); v.mouse.move(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2); v.mouse.down(); v.wait_for_timeout(5200 if how == "hold" else 60); v.mouse.up(); v.wait_for_timeout(1500); shot(v, f"voice-{how}-390")
            print("voice", how, "status:", v.locator("#status").text_content())
            if how == "silent": v.wait_for_timeout(7500); print("voice silent ends:", v.locator("#status").text_content(), "| turns", v.locator(".turn").count()); errs.extend([] if v.locator(".turn").count() == 0 else ["silence left a turn"])
            else:
                try: until(v, "() => { const r = document.querySelector('.turn .bubble.bot > div:first-child'); return r && r.textContent.length > 3 }", ms=20000)
                except TimeoutError: errs.append(f"voice {how}: no answer, status " + v.locator("#status").text_content() + ", steps " + str([e["ev"] for e in LOGS[-3:]]) + ", audio " + str(v.evaluate("async () => { const o = [], T = (n, q) => Promise.race([q.then(() => o.push(n + ' ok'), (e) => o.push(n + ' ' + e.name)), new Promise((k) => setTimeout(() => { o.push(n + ' stuck'); k(); }, 2500))]); const c = new AudioContext(); await T('sound', c.resume()); await T('plain mic', navigator.mediaDevices.getUserMedia({ audio: true })); await T('our mic', navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })); await T('worklet', c.audioWorklet.addModule('worklet.js')); return o; }"))); v.close(); continue
                said = v.locator(".bubble.bot > div:first-child").first.inner_text(); print("voice", how, "=>", v.locator(".turn").first.inner_text().replace("\n", " / ")[:160])
                if "340" not in said: errs.append(f"voice {how}: {said}")
            v.close()
    from collections import Counter
    print("tour voice files:", VOICE)
    print("logged steps:", dict(Counter(e["ev"] for e in LOGS)))
    b.close()
print("problems:", errs)
sys.exit(1 if errs else 0)
