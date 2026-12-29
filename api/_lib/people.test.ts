import { describe, expect, it } from "vitest";
import { answerPending, applyIntent, balance, matchCustomers, sound } from "./ledger";
import { priceInWords, workOut } from "./numbers";
import { crossCheck, directions, pastWeekday, plainSense } from "./session";
import { toIntent, toKharchaIntent } from "./parse";
import { aboutShop, appWords, chosenCustomer, isHalf, isUndo, leftSomeoneOut, namesOther, onlySaidNames } from "./spoken";
import type { Entry, SessionState } from "./types";

const c = (name: string): Entry => ({ id: name, name, nameKey: name.toLowerCase(), amount: 100, direction: "credit", date: "2026-12-20", at: "2026-12-20T05:00:00Z" });
const book = [c("Ramesh Sharma"), c("Sita Devi"), c("Lakshmi Reddy"), c("Mohan Verma")];
let n = 0;
const ctx = { today: "2026-12-28", now: "2026-12-28T10:00:00Z", newId: () => `p${n++}` };
const add = (state: SessionState, name: string, amount = 500) =>
  applyIntent(state, { kind: "add", entries: [{ name, nameKey: name.toLowerCase(), amount, direction: "credit", dayOffset: 0 }] }, ctx);
const start: SessionState = { entries: book, lastIds: [] };

describe("money never lands on the wrong person", () => {
  it("does not take another surname or a near name for a known customer", () => {
    for (const name of ["Ramesh Gupta", "Rita", "Mona", "Rohan", "Sita Sharma", "Mohan Yadav"]) {
      const r = add(start, name);
      expect([name, r.ops.length, r.reply.key]).toEqual([name, 0, "ask_new_customer"]);
    }
  });
  it("still knows the same name in other spellings, and a bare first name", () => {
    for (const [said, is] of [["Seeta", "Sita Devi"], ["Laxmi", "Lakshmi Reddy"], ["Mohan", "Mohan Verma"], ["Ramesh ji", "Ramesh Sharma"], ["ramesh sarma", "Ramesh Sharma"]]) {
      expect(matchCustomers(book, said).map((x) => x.name)).toEqual([is]);
    }
    expect(sound("meena")).toBe(sound("mina"));
    expect(sound("rita")).not.toBe(sound("sita"));
  });
  it("offers the near name, and writes to whichever is chosen", () => {
    const asked = add(start, "Rita").state;
    expect(asked.pending?.candidates.map((x) => x.name)).toEqual(["Sita Devi"]);
    const hers = applyIntent(asked, chosenCustomer(asked, "Sita Devi")!, ctx);
    expect(balance(hers.state.entries, "sita devi")).toBe(600);
    const fresh = answerPending(asked, "हाँ", ctx)!;
    expect(fresh.state.entries.at(-1)).toMatchObject({ name: "Rita", amount: 500 });
    expect(balance(fresh.state.entries, "sita devi")).toBe(100);
  });
});

describe("what the counter really says", () => {
  it("works out quantity times rate itself, only from numbers that were said", () => {
    expect(workOut("2*45", "2 kilo cheeni 45 rupaye kilo")).toBe(90);
    expect(workOut("3*32+40", "3 packet doodh 32 wala aur ek bread 40")).toBe(136);
    expect(workOut("2*50", "do kilo pachaas wali")).toBe(100);
    for (const bad of ["2*99", "2**45", "45;alert(1)", "-2*45", ""]) expect(workOut(bad, "2 kilo 45 wala")).toBeNull();
  });
  it("reads quantity and rate from plain words when the model does not", () => {
    for (const [t, want] of [["3 packet doodh 32 wala aur ek bread 40 ki, udhaar", 136], ["petrol 2 litre 105 wala dalwaya", 210], ["2 kilo cheeni 45 rupaye kilo", 90], ["२ किलो चीनी ४५ वाली", 90], ["1.5 kilo dal 120 wali", 180]] as const) expect(priceInWords(t)).toBe(want);
    for (const t of ["Mohan ka 340 udhaar", "5 kilo atta 225 ka", "2 kilo cheeni", "Mohan 100, Sita 200"]) expect(priceInWords(t)).toBeNull();
  });
  it("changes the entry he named, not the last one", () => {
    const state = { entries: book, lastIds: ["Sita Devi"] };
    const intent = crossCheck({ kind: "correct", fix: { amount: 20, nameKey: "mohan", name: "Mohan" } }, "Mohan ka 100 nahi 20 tha");
    const r = applyIntent(state, intent, ctx);
    expect(r.ops).toEqual([{ op: "update", id: "Mohan Verma", patch: { amount: 20 } }]);
  });
  it("takes udhaar or jama from the words beside the amount when the model swaps them", () => {
    const e = (amount: number, direction: "credit" | "payment") => ({ name: "Raju", nameKey: "raju", amount, direction, dayOffset: 0 });
    const fix = (t: string, ...es: ReturnType<typeof e>[]) => directions({ kind: "add", entries: es }, t).entries!.map((x) => `${x.amount} ${x.direction}`);
    expect(fix("Raju ne 50 jama kiye aur 70 ka naya saman liya", e(70, "payment"), e(50, "credit"))).toEqual(["70 credit", "50 payment"]);
    expect(fix("Raju ne 50 jama kiye aur 70 ka naya saman liya", e(70, "credit"), e(0, "payment"))).toEqual(["70 credit", "50 payment"]);
    expect(fix("राजू का ५०० उधार, कल 200 दिया था", e(500, "credit"), e(200, "payment"))).toEqual(["500 credit", "200 payment"]);
    expect(fix("udhaar 500 aur jama 200", e(500, "credit"), e(200, "payment"))).toEqual(["500 credit", "200 payment"]);
    expect(fix("Raju ne 50 jama kiye aur 70 ka naya saman liya", e(70, "credit"), e(70, "credit"))).toEqual(["70 credit", "50 payment"]);
    expect(pastWeekday("pichle somvar Raju 80 ka saman le gaya")).toBe("monday");
    expect(pastWeekday("पिछले शुक्रवार को 50")).toBe("friday");
    expect(pastWeekday("pichle hafte 80")).toBeUndefined();
    expect(fix("Raju ko 50 diye", e(50, "credit"))).toEqual(["50 credit"]);
  });
  it("settles the whole balance", () => {
    const r = applyIntent(start, { kind: "settle", nameKey: "sita" }, ctx);
    expect(balance(r.state.entries, "sita devi")).toBe(0);
    expect(applyIntent(r.state, { kind: "settle", nameKey: "sita" }, ctx).ops).toEqual([]);
  });
  it("lets go of how much? when another customer is named", () => {
    const held = add(start, "Mohan", 0).state;
    expect(namesOther(held, "Sita ko 175 ka udhaar")).toBe(true);
    expect(namesOther(held, "Mohan ko 175")).toBe(false);
    expect(namesOther(held, "175 rupaye")).toBe(false);
  });
  it("takes hata do as undo, and a longer sentence as not", () => {
    for (const t of ["undo", "hata do", "हटा दो", "ye hata do"]) expect(isUndo(t)).toBe(true);
    for (const t of ["Sunita ki entry hata do", "hata do 200", "Mohan"]) expect(isUndo(t)).toBe(false);
  });
  it("never picks a customer for someone only pointed at", () => {
    const e = (nameKey: string) => ({ kind: "add" as const, entries: [{ name: nameKey, nameKey, amount: 60, direction: "credit" as const, dayOffset: 0 }] });
    for (const k of ["udhar wale bhaiya", "lakshmi"]) expect(onlySaidNames(book, e(k), "udhar wale bhaiya ko 60 likh do").entries![0].nameKey).toBe("");
    expect(onlySaidNames(book, e("lakshmi reddy"), "लक्ष्मी को 60").entries![0].nameKey).toBe("lakshmi reddy");
  });
  // His own words on 28 Dec 2026, right after "ojasv ka 400 udhar": answered "say that again" three times.
  it("halves the entry just written when he says it was shared", () => {
    for (const t of ["usme se wait adha to mera hi hai", "50-50 spolit hai haamra", "split tha us txn me", "आधा मेरा है"]) expect(isHalf(t)).toBe(true);
    for (const t of ["Rahul ke saath dinner 1200, aadha mera", "Mohan ka 400"]) expect(isHalf(t)).toBe(false);
    const wrote = add(start, "Mohan", 400);
    const r = applyIntent(wrote.state, { kind: "halve" }, ctx);
    expect(balance(r.state.entries, "mohan verma")).toBe(300);
    expect(applyIntent(start, { kind: "halve" }, ctx).ops).toEqual([]);
  });
  it("tells the shop's own total", () => {
    expect(applyIntent(start, { kind: "query_shop" }, ctx).reply).toEqual({ key: "shop", due: 400 });
  });
  it("changes what is being asked about, never an older entry", () => {
    const asked = add({ ...start, lastIds: ["Mohan Verma"] }, "", 350).state;
    const r = applyIntent(asked, { kind: "correct", fix: { amount: 100 } }, ctx);
    expect(r.ops).toEqual([]);
    expect(r.state.pending?.intent.entries![0].amount).toBe(100);
  });
  it("fills a name that was plainly said and the model left out", () => {
    const none = { kind: "add" as const, entries: [{ name: "", nameKey: "", amount: 350, direction: "payment" as const, dayOffset: 0 }] };
    expect(onlySaidNames(book, none, "Sita ne saadhe teen sau diye").entries![0].nameKey).toBe("sita");
    expect(onlySaidNames(book, none, "Ramesh Gupta ko 500").entries![0].nameKey).toBe("");
  });
  it("knows a shop matter said on the my-money page", () => {
    for (const t of ["Mohan ka 60 udhaar likho", "मोहन ने 100 दिए", "who should I collect from today", "aaj kis se paise lene hain"]) expect(aboutShop(book, t, ["Rahul"])).toBe(true);
    for (const t of ["chai 20 auto 50", "Rahul ne 600 wapas diye", "Rahul ko udhaar diya", "petrol 500"]) expect(aboutShop(book, t, ["Rahul"])).toBe(false);
  });
  it("takes an app command with or without its wrapper, and nothing off the list", () => {
    expect(toIntent({ do: "go", to: "reports" })).toEqual({ kind: "app", app: { do: "go", to: "reports" } });
    expect(toKharchaIntent({ kind: "app", app: { do: "open", to: "settings" } })).toEqual({ kind: "app", app: { do: "go", to: "settings" } });
    expect(toIntent({ kind: "app", app: { do: "set", what: "dark", on: false } }).app).toEqual({ do: "set", what: "dark", on: false });
    for (const bad of [{ do: "go", to: "https://evil.example" }, { do: "delete" }, { kind: "app" }]) expect(toIntent(bad)).toEqual({ kind: "other" });
  });
  // An independent tester's wrong-money cases, 28 Dec 2026.
  it("never halves someone's entry because another customer paid half", () => {
    for (const t of ["Mohan ne aadha paisa de diya", "मोहन ने आधा दे दिया", "aadha de diya"]) expect(isHalf(t, book)).toBe(false);
    const r = applyIntent(start, { kind: "settle", nameKey: "mohan", part: 0.5 }, ctx);
    expect(balance(r.state.entries, "mohan verma")).toBe(50);
  });
  it("moves the last entry to the right person on file", () => {
    const wrote = add(start, "Sita", 70).state;
    for (const intent of [{ kind: "correct" as const, of: { nameKey: "mohan" } }, { kind: "correct" as const, fix: { nameKey: "mohan", name: "Mohan" } }]) {
      const s = applyIntent(wrote, plainSense(intent, "galat, Mohan tha", wrote), ctx).state;
      expect([balance(s.entries, "sita devi"), balance(s.entries, "mohan verma"), s.entries.length]).toEqual([100, 170, 5]);
    }
  });
  it("does not add udhaar when he only states the balance", () => {
    const e = (amount: number, direction: "credit" | "payment" = "credit") => ({ kind: "add" as const, entries: [{ name: "Mohan", nameKey: "mohan", amount, direction, dayOffset: 0 }] });
    expect(plainSense(e(100), "Mohan ka 100 baaki hai, yaad rakhna", start).kind).toBe("query_total");
    expect(plainSense(e(100), "Mohan ka 100 aur baaki likho", start).kind).toBe("add");
    expect(plainSense(e(40), "Mohan ka 40 baaki", start).kind).toBe("add");
    expect(plainSense(e(50, "payment"), "Mohan ko 50 rupaye wapas diye maine", start).entries![0].direction).toBe("credit");
  });
  // The big check of 29 Dec 2026 caught the model writing one spoken udhaar twice.
  it("writes an entry the model repeated only as often as the amount was said", () => {
    const m = (amount: number) => ({ name: "Mohan", nameKey: "mohan", amount, direction: "credit" as const, dayOffset: 0 });
    const twice = { kind: "add" as const, entries: [m(1200), m(1200)] };
    expect(plainSense(twice, "मोहन को 1200 रुपये उधार लिखो", start).entries).toHaveLength(1);
    expect(plainSense(twice, "Mohan ka 1200 aur phir 1200 udhaar", start).entries).toHaveLength(2);
    expect(plainSense({ kind: "add", entries: [m(100), { ...m(100), name: "Sunita", nameKey: "sunita" }] }, "Mohan aur Sunita dono ko 100", start).entries).toHaveLength(2);
    expect(plainSense({ kind: "add", entries: [m(40), { ...m(40), name: "Mohan Verma", nameKey: "mohan verma" }] }, "Mohan ko 40 udhaar", start).entries).toHaveLength(1);
    expect(plainSense({ kind: "add", entries: [m(850), { ...m(850), direction: "payment" }] }, "మోహన్ పేరు మీద 850 రూపాయలు బాకీ", start).kind).toBe("other");
    expect(plainSense({ kind: "add", entries: [m(50), { ...m(70), direction: "payment" }] }, "Mohan ne 70 diye aur 50 ka saman liya", start).entries).toHaveLength(2);
  });
  it("reads plain orders to the app without the model", () => {
    expect(appWords("screen Tamil mein karo")).toEqual({ do: "screen", lang: "ta" });
    expect(appWords("स्क्रीन हिंदी में करो")).toEqual({ do: "screen", lang: "hi" });
    expect(appWords("vibration band karo")).toEqual({ do: "set", what: "still", on: true });
    expect(appWords("कंपन चालू करो")).toEqual({ do: "set", what: "still", on: false });
    expect(appWords("Tamil mein bolo")).toBeNull();
    expect(appWords("settings kholo")).toEqual({ do: "go", to: "settings" });
    expect(appWords("dark mode band karo")).toEqual({ do: "set", what: "dark", on: false });
    expect(appWords("रकम छिपा दो")).toEqual({ do: "set", what: "hide", on: true });
    for (const t of ["Mohan ka hisaab dikhao", "Mohan ka 60 udhaar likho", "sab hata do", "report"]) expect(appWords(t)).toBeNull();
  });
  it("notices when someone named was left out", () => {
    const e = (nameKey: string, amount: number) => ({ name: nameKey, nameKey, amount, direction: "credit" as const, dayOffset: 0 });
    const t = "Mohan 100, Sita 200 aur Ramesh 300 udhaar likh do";
    expect(leftSomeoneOut(book, { kind: "add", entries: [e("ramesh", 300)] }, t)).toBe(true);
    expect(leftSomeoneOut(book, { kind: "add", entries: [e("ramesh", 300), e("mohan verma", 100), e("sita", 200)] }, t)).toBe(false);
    expect(leftSomeoneOut(book, { kind: "add", entries: [e("mohan", 225)] }, "Mohan ko 5 kilo atta 225 ka")).toBe(false);
  });
  it("does not merge two customers by renaming", () => {
    expect(applyIntent(start, { kind: "rename", nameKey: "mohan", to: "Sita Devi" }, ctx).ops).toEqual([]);
    expect(applyIntent(start, { kind: "rename", nameKey: "mohan", to: "Mohan Lal" }, ctx).ops).toHaveLength(1);
  });
});

describe("yes to a new customer, the way people really say it", () => {
  const old = [{ id: "z1", name: "Sita Devi", nameKey: "sita devi", amount: 50, direction: "credit" as const, date: "2026-12-20", at: "2026-12-20T10:00:00Z" }];
  const c = { today: "2026-12-28", now: "2026-12-28T10:00:00Z", newId: () => "n" + Math.random() };
  const held = (name: string, nameKey: string) => applyIntent({ entries: old, lastIds: [] }, { kind: "add", entries: [{ name, nameKey, amount: 200, direction: "credit", dayOffset: 0 }] }, c).state;
  it("writes once", () => {
    for (const [name, says] of [["रवि", ["हाँ", "हाँ नया ग्राहक बनाओ", "हाँ रवि नया ग्राहक है", "रवि", "जोड़ दो", "नया ग्राहक"]], ["రవి", ["అవును", "ఆ", "యాడ్ చేయి", "కొత్త కస్టమర్ రవి", "రవి", "అవును కొత్త కస్టమర్"]], ["Ravi", ["yes new customer Ravi", "add him", "Ravi", "yes add him please"]]] as [string, string[]][])
      for (const t of says) {
        const s = held(name, "ravi");
        expect(s.pending?.ask, t).toBe("new_customer");
        const r = answerPending(s, t, c);
        expect(r?.ops.length, `${name}: ${t}`).toBe(1);
      }
  });
  it("is not fooled by a no, another person or a number", () => {
    for (const t of ["नहीं", "नहीं रवि नहीं"]) expect(answerPending(held("रवि", "ravi"), t, c)?.ops ?? []).toEqual([]);
    for (const t of ["Sita Devi", "haan Sita", "रवि तीन सौ", "हाँ राजू", "मोहन का हिसाब दिखाओ"]) expect(answerPending(held("रवि", "ravi"), t, c), t).toBeNull();
  });
  it("the same sentence again is a yes, a new amount is not", () => {
    const again = (amount: number) => applyIntent(held("रवि", "ravi"), { kind: "add", entries: [{ name: "रवि", nameKey: "ravi", amount, direction: "credit", dayOffset: 0 }] }, c);
    expect(again(200).ops.length).toBe(1);
    expect(again(300).ops.length).toBe(0);
  });
});

it("half is half, and a day nobody said is not a promise", () => {
  const st: SessionState = { entries: [], lastIds: [] };
  for (const t of ["Mohan ne aadha paisa de diya", "मोहन ने आधे पैसे दे दिए", "Mohan paid half"]) expect(plainSense({ kind: "settle", name: "Mohan", nameKey: "mohan" }, t, st).part, t).toBe(0.5);
  expect(plainSense({ kind: "settle", name: "Mohan", nameKey: "mohan" }, "Mohan ne sab chukta kar diya", st).part).toBeUndefined();
  const add = { kind: "add" as const, due: { inDays: 0 }, entries: [{ name: "Sita", nameKey: "sita", amount: 175, direction: "credit" as const, dayOffset: 0 }] };
  expect(plainSense(add, "Sita ko pauna do sau ka udhaar", st).due).toBeUndefined();
  expect(plainSense(add, "Sita ko 175 udhaar, aaj hi degi", st).due).toEqual({ inDays: 0 });
});
