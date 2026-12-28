// The old paper khata, by photo. The page is read on the server, and nothing is written until the rows are checked here.
import { niceDate, t } from "./i18n.js";
import { box, button, el } from "./kit.js";
import { track } from "./track.js";
import { allEntries, applyOps, todayIST } from "./store.js";

const $ = (id) => document.getElementById(id);
const LONG = 1600; // enough for handwriting, small enough for a slow network

async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, LONG / Math.max(img.width, img.height));
  const c = el("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return { blob: await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85)), view: c };
}

export async function openScan({ sample, lang, toast, changed }) {
  let file;
  if (sample) file = await (await fetch("/sample-khata.jpg")).blob();
  else {
    file = await new Promise((r) => { const i = $("scanFile"); i.value = ""; i.onchange = () => r(i.files[0]); i.oncancel = () => r(null); i.click(); });
    if (!file) return;
  }
  track("scan_open", { what: sample ? "sample" : "photo" });
  const body = $("scanBody"), title = $("scanT");
  title.textContent = t("scanning");
  body.replaceChildren(el("div", "scanning"));
  $("scan").showModal();
  let photo, rows;
  try {
    photo = await shrink(file);
    body.replaceChildren(box("div", "scanpic busy", photo.view, el("b", "beam")));
    const res = await fetch("/api/scan?lang=" + encodeURIComponent(lang), { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: photo.blob });
    if (!res.ok) throw new Error(res.status === 429 ? "scanLimit" : "scanFail");
    rows = (await res.json()).rows;
  } catch (e) {
    title.textContent = t("scanT");
    body.replaceChildren(el("p", "sub", t(e.message === "scanLimit" ? "scanLimit" : "scanFail")));
    return;
  }
  track("scan_rows", { n: rows.length });
  if (!rows.length) {
    title.textContent = t("scanT");
    body.replaceChildren(box("div", "scanpic", photo.view), el("p", "sub", t("scanNone")));
    return;
  }

  // A name on paper that fits exactly one known customer is shown as that customer, where it can be corrected.
  const known = new Map((await allEntries()).filter((e) => e.nameKey).map((e) => [e.nameKey, e.name]));
  const settle = (name) => {
    const key = name.toLowerCase().trim();
    if (known.has(key)) return known.get(key);
    const fits = key.includes(" ") ? [] : [...known].filter(([k]) => k.split(" ")[0] === key);
    return fits.length === 1 ? fits[0][1] : name;
  };
  const today = todayIST();
  const add = button("main wide", "", save);
  const list = box("ul", "scanrows", ...rows.map((r) => {
    r.on = true;
    const li = el("li");
    const on = el("input"), name = el("input"), amt = el("input");
    on.type = "checkbox";
    on.checked = true;
    on.setAttribute("aria-label", r.name);
    on.onchange = () => { r.on = on.checked; li.classList.toggle("off", !r.on); count(); };
    name.value = r.name = settle(r.name);
    name.maxLength = 60;
    name.setAttribute("aria-label", t("nameL"));
    name.oninput = () => { r.name = name.value; count(); };
    amt.value = r.amount;
    amt.inputMode = "numeric";
    amt.setAttribute("aria-label", t("amountL"));
    amt.oninput = () => { r.amount = Number(amt.value.replace(/\D/g, "")); count(); };
    const side = button("side", "", () => { r.direction = r.direction === "payment" ? "credit" : "payment"; r.sure = true; paint(); });
    const paint = () => { side.textContent = t(r.direction === "payment" ? "jama" : "udhaar"); side.className = "side" + (r.direction === "payment" ? " in" : "") + (r.sure ? "" : " unsure"); };
    paint();
    li.append(on, name, amt, side, el("p", "small", [r.date ? niceDate(r.date) : "", r.note].filter(Boolean).join(", ")));
    return li;
  }));
  const good = () => rows.filter((r) => r.on && r.name.trim() && r.amount > 0 && r.amount <= 10_000_000);
  function count() { add.textContent = t("scanAdd", { n: good().length }); add.disabled = !good().length; }
  count();
  title.textContent = t("scanCheck");
  body.replaceChildren(box("div", "scanpic", photo.view), el("p", "small", t("scanSide")), list, add);

  async function save() {
    const now = Date.now();
    const made = good().map((r, i) => {
      const name = r.name.trim().replace(/\s+/g, " ");
      const nameKey = name.toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s]/gu, " ").replace(/\s+/g, " ").trim();
      return { id: crypto.randomUUID(), book: "khata", name, nameKey, amount: r.amount, direction: r.direction, date: r.date || today, at: new Date(now + i).toISOString(), note: [r.note, t("paperNote")].filter(Boolean).join(", ").slice(0, 120) };
    }).filter((e) => e.nameKey);
    await applyOps(made.map((entry) => ({ op: "add", entry })));
    track("scan_added", { n: made.length });
    await changed();
    title.textContent = t("scanDone", { n: made.length });
    body.replaceChildren(button("pill wide", t("undoAll"), async () => {
      await applyOps(made.map((e) => ({ op: "remove", id: e.id })));
      await changed();
      $("scan").close();
      toast(t("undoAll"));
    }));
  }
}
