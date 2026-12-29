import { readStatement } from "/book.mjs";
const s = readStatement(location.hash.slice(1));
const root = document.getElementById("st");
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const money = (n) => "₹" + new Intl.NumberFormat("en-IN").format(Math.abs(n));
const day = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
if (!s) {
  root.append(el("h1", "", "यह लिंक अधूरा है"), el("p", "sub", "This link is incomplete. Ask the shop to send it again."));
} else {
  const shop = s.shop || "दुकान";
  root.append(el("p", "from", shop), el("h1", "", s.name));
  const line = el("p", "owes");
  if (s.balance > 0) line.append("बाकी, to pay ", el("strong", "", money(s.balance)));
  else if (s.balance === 0) line.append("हिसाब बराबर है. All paid.");
  else line.append("ज़्यादा जमा, paid extra ", el("strong", "", money(s.balance)));
  root.append(line, el("p", "sub", day(s.on) + " तक का हिसाब"));
  // For a customer who reads with difficulty: the phone's own voice reads the balance aloud. Nothing leaves the phone.
  if ("speechSynthesis" in window) {
    const listen = el("button", "pill", "सुनिए / Listen");
    listen.type = "button";
    listen.onclick = () => {
      const due = s.balance > 0 ? `${shop} का ${Math.abs(s.balance)} रुपये बाकी है।` : s.balance === 0 ? "हिसाब बराबर है।" : `आपने ${Math.abs(s.balance)} रुपये ज़्यादा दिए हैं।`;
      const u = new SpeechSynthesisUtterance(`नमस्ते ${s.name} जी। ${due} यह ${day(s.on)} तक का हिसाब है।`);
      u.lang = "hi-IN";
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    };
    root.append(listen);
  }
  if (s.demo) root.append(el("p", "notice", "Sample statement from a made-up shop. Nobody owes this money."));
  else if (s.upi && s.balance > 0) {
    const pay = el("a", "main", `UPI से ${money(s.balance)} दें`);
    pay.href = "upi://pay?" + new URLSearchParams({ pa: s.upi, pn: shop, am: String(s.balance), cu: "INR", tn: "Khata " + s.name }).toString().replace(/\+/g, "%20");
    root.append(pay, el("p", "small", `${s.upi}. इस नंबर की जाँच हमने नहीं की है। पैसे देने से पहले दुकान से मिला लें। We have not checked this UPI ID. Confirm it with the shop before you pay.`));
  }
  const table = el("table", "khata");
  const head = el("tr");
  for (const h of ["तारीख", "उधार", "जमा"]) { const th = el("th", "", h); th.scope = "col"; head.append(th); }
  const thead = el("thead"); thead.append(head);
  const body = el("tbody");
  const add = (label, n, said) => { const tr = el("tr"), first = el("td"); first.append(el("span", "day", label)); if (said) first.append(el("q", "", said)); tr.append(first, el("td", "num", n > 0 ? money(n) : ""), el("td", "num", n < 0 ? money(n) : "")); body.append(tr); };
  if (s.before) add("पहले का बाकी", s.before);
  for (const [d, n, said] of s.rows) add(day(d), n, said);
  table.append(thead, body);
  // The customer agrees, or says what is off, in their own WhatsApp. Nothing is sent or stored by us.
  const say = (cls, label, text) => { const a = el("a", cls, label); a.href = "https://wa.me/?text=" + encodeURIComponent(text); a.target = "_blank"; a.rel = "noopener"; return a; };
  const asof = `${day(s.on)} तक का हिसाब, ${money(s.balance)}`;
  const agree = el("div", "agree");
  agree.append(el("h2", "", "क्या यह हिसाब सही है?"), say("pill yes", "हाँ, सही है", `${shop}: ${asof}। मैंने देख लिया, सही है। ${s.name}`), say("pill", "कुछ गलत है", `${shop}: ${asof}। इसमें कुछ गलत लग रहा है: `), el("p", "small", "Is this right? Your answer opens in WhatsApp, and you choose to send it to the shop."));
  root.append(table, agree, el("p", "small", `कुछ गलत लगे तो ${shop} से पूछें। Something wrong? Ask the shop.`), el("p", "small", "This statement is inside the link itself. It is not stored on any server."));
  document.title = `${shop}: ${s.name}`;
}
addEventListener("hashchange", () => location.reload());
