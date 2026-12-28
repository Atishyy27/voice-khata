  function el(tag, props, children) {
    const n = document.createElement(tag);
    if (props) for (const k in props) n.setAttribute(k, props[k]);
    for (const c of children || []) n.append(c);
    return n;
  }
  function tile(label, value) {
    return el("div", { class: "tile" }, [el("b", null, [value == null ? "-" : String(value)]), el("span", null, [label])]);
  }
  function ms(p) {
    if (!p || p.p50 == null) return "-";
    return p.p50 + " / " + p.p90 + " ms";
  }
  function table(head, rows, render) {
    const tb = el("table", null, [el("tr", null, head.map((h) => el("th", null, [h])))]);
    for (const r of rows) tb.append(el("tr", null, render(r)));
    return tb;
  }
  function section(title, node) {
    return [el("h2", null, [title]), node];
  }
  function render(w, label) {
    const tiles = el("div", { class: "tiles" }, [
      tile("sessions", w.sessions),
      tile("turns", w.turns),
      tile("errors", w.errors),
      tile("barge-ins", w.bargeIns),
      tile("first audio p50 / p90", ms(w.firstAudioMs)),
      tile("stt p50 / p90", ms(w.sttMs)),
      tile("parse p50 / p90", ms(w.parseMs)),
      tile("tts p50 / p90", ms(w.ttsMs)),
    ]);
    const langs = table(["language", "turns"], w.languages, (r) => [el("td", null, [r.lang]), el("td", null, [String(r.turns)])]);
    const clients = table(["client event", "count"], w.clientEvents, (r) => [el("td", null, [r.ev]), el("td", null, [String(r.count)])]);
    const errs = table(["at", "stage", "error"], w.lastErrors, (r) => [
      el("td", null, [r.at]),
      el("td", null, [r.stage || "-"]),
      el("td", { class: "err" }, [r.error || "-"]),
    ]);
    return [
      el("h2", null, [label]),
      tiles,
      ...section("Languages", langs),
      ...section("Client events", clients),
      ...section("Last errors", errs),
    ];
  }
  async function load() {
    const token = decodeURIComponent(location.hash.slice(1));
    const msg = document.getElementById("msg");
    if (!token) {
      msg.textContent = "add #token=... to the URL";
      return;
    }
    let res;
    try {
      res = await fetch("/api/admin?token=" + encodeURIComponent(token), { cache: "no-store" });
    } catch {
      msg.textContent = "network error";
      return;
    }
    if (res.status === 401) {
      msg.textContent = "wrong token";
      return;
    }
    if (!res.ok) {
      msg.textContent = "server error (" + res.status + ")";
      return;
    }
    const data = await res.json();
    document.getElementById("c24").append(...render(data["24h"], "Last 24 hours"));
    document.getElementById("c7").append(...render(data["7d"], "Last 7 days"));
    document.getElementById("cols").hidden = false;
    msg.textContent = "updated " + new Date(data.generatedAt).toLocaleString();
    msg.className = "muted";
  }
  load();
