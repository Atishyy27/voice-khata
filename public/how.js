import { collect } from "/book.mjs";
import { demoShop } from "/demo.mjs";
import { niceDate, t } from "/i18n.js";
import { LINES } from "/reminders.mjs";
import { setContext, track } from "/track.js";
import { deck } from "/widgets.js";

setContext({ page: "how" });
track("land", { w: innerWidth, h: innerHeight });
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const { entries, meta } = demoShop(today);
const ask = collect(entries, Object.fromEntries(meta.map((m) => [m.nameKey, m])), today).ask;
document.getElementById("howdeck").append(deck(ask, (c) => t("why_" + c.why, { n: c.days, d: c.promise ? niceDate(c.promise.date) : "" }), () => { location.href = "/app?shop=demo"; }));
document.getElementById("howline").textContent = LINES["ta-IN"];
