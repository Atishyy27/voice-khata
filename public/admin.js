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

  // Every visit, newest first, and one visit replayed step by step.
  const when = (d) => new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  async function get(q) {
    const token = decodeURIComponent(location.hash.slice(1));
    const res = await fetch("/api/admin?token=" + encodeURIComponent(token) + "&visit=" + encodeURIComponent(q), { cache: "no-store" });
    return res.ok ? res.json() : null;
  }
  async function replay(id) {
    const rows = await get(id), box = document.getElementById("one");
    if (!rows) return;
    const start = rows.length ? new Date(rows[0].at) : 0;
    const steps = rows.map((r) => {
      const p = Object.entries(r.props || {}).filter(([k]) => k !== "visit").map(([k, v]) => k + " " + v).join(", ");
      const more = [r.kind, r.reply && "-> " + r.reply, r.model, r.stt_ms != null && "heard " + r.stt_ms + " ms", r.parse_ms != null && "read " + r.parse_ms + " ms", r.first_audio_ms != null && "spoke at " + r.first_audio_ms + " ms", p].filter(Boolean).join(", ");
      const bad = /error|timeout|rage|miss|slow/.test(r.ev) || ["again", "help", "kh_help"].includes(r.reply);
      const tr = el("tr", bad ? { class: "err" } : null, [el("td", null, ["+" + ((new Date(r.at) - start) / 1000).toFixed(1) + " s"]), el("td", null, [r.ev.replace("client_", "")]), el("td", null, [[more, r.error].filter(Boolean).join(" | ")])]);
      return tr;
    });
    box.replaceChildren(el("h2", null, ["Visit " + id + ", " + (start ? when(start) : "")]), el("table", null, steps));
    box.hidden = false;
    box.scrollIntoView();
  }
  async function visits() {
    localStorage.setItem("vk-me", "1"); // whoever can open this page is one of us: mark this browser
    const d = await get("list");
    if (!d) return;
    const head = ["start", "who", "came from", "tour", "held to speak", "minutes", "screen", "language", "turns", "not understood", "errors", "rage taps", "answer ms", "left at"];
    const rows = d.visits.map((v) => {
      const b = el("button", { type: "button" }, [when(v.start)]);
      b.onclick = () => replay(v.session);
      return el("tr", Number(v.errors) + Number(v.missed) + Number(v.rage) ? { class: "err" } : null, [el("td", null, [b]), ...[v.me ? "you" : Number(v.w) && Number(v.w) < 700 ? "phone" : "laptop", v.came_from || "-", v.tour_done ? "finished" : v.tour_step == null ? "-" : "step " + (Number(v.tour_step) + 1) + " of 4", v.spoke, (v.secs / 60).toFixed(1), v.w || "-", v.lang || "-", v.turns, v.missed, v.errors, v.rage, v.answer_ms == null ? "-" : Math.round(v.answer_ms), v.left_at || "-"].map((x) => el("td", null, [String(x)]))]);
    });
    document.getElementById("visits").replaceChildren(el("table", null, [el("tr", null, head.map((h) => el("th", null, [h]))), ...rows]));
    if (d.said.length) {
      const box = document.getElementById("said");
      box.replaceChildren(el("h2", null, ["Sentences people chose to send us"]), el("table", null, d.said.map((x) => el("tr", null, [el("td", null, [when(x.at)]), el("td", null, [x.lang || ""]), el("td", null, [x.said || ""])]))));
      box.hidden = false;
    }
  }
  visits();
