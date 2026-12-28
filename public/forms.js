// Everything the voice can do to an entry or a customer can also be done by hand.
import { addDays } from "./book.mjs";
import { t } from "./i18n.js";
import { box, button, el, money, pickOne } from "./kit.js";
import { allEntries, allMeta, applyOps, patchMeta, todayIST } from "./store.js";
import { track } from "./track.js";

const $ = (id) => document.getElementById(id);
export const keyOf = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s]/gu, " ").replace(/\s+/g, " ").trim();
const field = (id, label, input, hint) => { input.id = id; const l = el("label", "", label); l.htmlFor = id; return box("div", "field", l, input, hint && el("p", "small", hint)); };
function sheet(title, ...kids) {
  $("formT").textContent = title;
  $("formBody").replaceChildren(...kids.filter(Boolean));
  if (!$("form").open) $("form").showModal();
}
const close = () => $("form").close();
const text = (value = "", max = 60) => { const i = el("input"); i.value = value; i.maxLength = max; i.autocomplete = "off"; return i; };

// Add an entry, or change or delete one that is there.
export async function entryForm({ entry, customer, changed, toast }) {
  const people = [...new Map((await allEntries()).filter((e) => e.nameKey).map((e) => [e.nameKey, e.name]))];
  let side = entry?.direction || "credit";
  const name = text(entry?.name || customer?.name || ""), amount = text(entry ? String(entry.amount) : "", 9), note = text(entry?.note || "", 80), date = el("input");
  const list = el("datalist");
  list.id = "people";
  list.append(...people.map(([, n]) => { const o = el("option"); o.value = n; return o; }));
  name.setAttribute("list", "people");
  amount.inputMode = "numeric";
  date.type = "date";
  date.max = todayIST();
  date.min = addDays(todayIST(), -3650);
  date.value = entry?.date || todayIST();
  const bad = el("p", "small bad");
  bad.setAttribute("role", "alert");
  const sides = el("div");
  const paint = () => sides.replaceChildren(pickOne(t("sideL"), [["credit", t("udhaar")], ["payment", t("jama")]], side, (v) => { side = v; paint(); }));
  paint();
  const save = async (e) => {
    e.preventDefault();
    const n = name.value.trim().replace(/\s+/g, " "), key = keyOf(n), rupees = Number(amount.value.replace(/[,\s₹]/g, ""));
    if (!key) { bad.textContent = t("needName"); return name.focus(); }
    if (!Number.isInteger(rupees) || rupees < 1 || rupees > 10_000_000) { bad.textContent = t("needAmount"); return amount.focus(); }
    const known = people.find(([k]) => k === key);
    const body = { name: known ? known[1] : n, nameKey: key, amount: rupees, direction: side, date: date.value || todayIST(), note: note.value.trim() || undefined };
    if (entry) await applyOps([{ op: "update", id: entry.id, patch: body }]);
    else await applyOps([{ op: "add", entry: { id: crypto.randomUUID(), book: "khata", at: new Date().toISOString(), ...body } }]);
    track("entry_hand", { what: entry ? "edit" : "add" });
    close();
    toast(t("saved"));
    changed(key);
  };
  const form = box("form", "form", sides, field("eName", t("nameL"), name), list, field("eAmt", t("amountL"), amount), box("div", "two", field("eDate", t("date"), date), field("eNote", t("noteL"), note)), bad);
  form.noValidate = true;
  form.onsubmit = save;
  const ok = el("button", "main", t("save"));
  form.append(box("div", "acts2", entry ? button("pill danger", t("undo"), async () => {
    await applyOps([{ op: "remove", id: entry.id }]);
    track("entry_hand", { what: "delete" });
    // Gone from the list at once, and one tap brings it back.
    sheet(t("removedT"), el("p", "sub", `${entry.name}, ${money(entry.amount)}`), button("main", t("bringBack"), async () => { await applyOps([{ op: "add", entry }]); close(); changed(entry.nameKey); }));
    changed(entry.nameKey);
  }) : button("pill", t("close"), close), ok));
  sheet(t(entry ? "editEntry" : "addEntry"), form);
  (entry || customer ? amount : name).focus();
}

export async function customerForm({ customer, changed, toast }) {
  const meta = (await allMeta()).find((m) => m.nameKey === customer.key) || {};
  const name = text(customer.name), phone = text(meta.phone || "", 16), bad = el("p", "small bad");
  phone.type = "tel";
  bad.setAttribute("role", "alert");
  const form = box("form", "form", field("cName", t("nameL"), name), field("cPhone", t("phone"), phone), bad, el("button", "main", t("save")));
  form.noValidate = true;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const n = name.value.trim().replace(/\s+/g, " "), key = keyOf(n), digits = phone.value.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
    if (!key) { bad.textContent = t("needName"); return; }
    if (digits && digits.length !== 10) { bad.textContent = t("needPhone"); return; }
    const all = await allEntries();
    if (key !== customer.key && all.some((x) => x.nameKey === key)) { bad.textContent = t("nameTaken"); return; } // two customers never merge by accident
    await applyOps(all.filter((x) => x.nameKey === customer.key).map((x) => ({ op: "update", id: x.id, patch: { name: n, nameKey: key } })));
    await patchMeta(key, { ...meta, nameKey: key, phone: digits });
    track("customer_edit");
    close();
    toast(t("saved"));
    changed(key);
  };
  sheet(t("editCustomer"), form);
}
