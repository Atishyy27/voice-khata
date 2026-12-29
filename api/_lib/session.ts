import { randomUUID } from "node:crypto";
import WebSocket from "ws";
import { answerPending, applyIntent, asAnswer, balance, customers, dropEntry, matchCustomers, normKey } from "./ledger";
import { keysOf } from "./keys";
import { applyKharcha, type KharchaState } from "./kharcha";
import { extractAmounts, priceInWords, workOut } from "./numbers";
import { parseKharcha, parseUtterance } from "./parse";
import { isLang } from "./languages";
import { reminder } from "./reminder";
import { greeting, say } from "./replies";
import { appendToSheet, rowsFor, sheetUrl } from "./sheet";
import { friends } from "./paisa";
import { asQuestion, changedHisMind, aboutShop, chosenCustomer, isUndo, appWords, heardAny, isHalf, leftSomeoneOut, namesOther, onlySaidNames, skeleton } from "./spoken";
import { track } from "./telemetry";
import { Ears, Mouth, voiceReady } from "./voice";
import type { MetaMap } from "./book";
import type { Entry, Expense, Intent, KharchaIntent, Op, SessionState, TurnResult } from "./types";

const FRAME_BYTES = 1024;
const MAX_HOLD_MS = 20_000;
const MAX_TURNS = 150;
const MAX_CLIENT_LOGS = 200;
const MAX_TYPED = 300;
const MAX_SAID = 240;
export const CLIENT_EVENTS = new Set([
  "land", "tour", "entry_hand", "customer_edit", "setup", "tap", "rage", "slow", "scan_open", "scan_rows", "scan_added", "share", "remind_sent", "toggle", "visible",
  "page_load", "lang_pick", "picker_shown", "ws_open", "ws_close", "ready", "mic_ok", "mic_error", "press", "release",
  "barge_in", "first_audio", "view", "tap", "left", "reconnect", "js_error", "sheet_toggle", "turn_timeout",
]);

const istToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const istTime = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
const modeOf = (m: unknown): "khata" | "kharcha" => (m === "kharcha" ? "kharcha" : "khata");

// The first spoken turn must say it is an AI: the greeting's sentences up to the one that says so.
export function disclosure(lang: string): string {
  const out: string[] = [];
  for (const part of greeting(lang).split(/(?<=[।.!?])\s+/)) {
    out.push(part);
    if (part.includes("AI")) break;
  }
  return out.join(" ");
}

// If the transcript holds exactly one amount and the LLM wrote a different one, the transcript wins.
// "chai 20, auto 50, sabzi 250": as many amounts said as things listed, so each keeps its own, in the order spoken.
// The model once wrote the last amount twice.
export function inOrder(amounts: number[], text: string): number[] {
  const said = extractAmounts(text), same = (a: number[], b: number[]) => [...a].sort().join() === [...b].sort().join();
  return amounts.length > 1 && said.length === amounts.length && amounts.every((a) => said.includes(a)) && !same(said, amounts) ? said : amounts;
}

export function crossCheck(raw: Intent, text: string): Intent {
  // A sum built from numbers nobody said ("100+50" for "sava sau", big check 29 Dec 2026) loses to the one amount he said.
  const spoken = extractAmounts(text), invented = (calc?: string) => spoken.length === 1 && !(calc?.match(/\d+(\.\d+)?/g) ?? []).map(Number).some((x) => spoken.includes(x));
  const intent = raw.kind === "add" ? { ...raw, entries: raw.entries?.map((e) => { const sum = workOut(/[*+]/.test(e.calc ?? "") || !(e.amount > 0) ? e.calc : undefined, text); if (sum && invented(e.calc)) return { ...e, amount: spoken[0], calc: undefined }; if (sum) return { ...e, amount: sum };
    const price = raw.entries!.length === 1 && !(e.amount > 0) ? priceInWords(text) : null;
    return price ? { ...e, amount: price, calc: "words" } : { ...e, calc: undefined }; }) } : raw;
  // A person he did not name must not decide it either.
  if (intent.kind === "correct" && intent.of?.nameKey && !heardAny(intent.of.nameKey, text)) {
    const { nameKey: _n, name: _m, ...of } = intent.of;
    return crossCheck({ ...intent, of: of.amount ? of : undefined }, text);
  }
  // An old value he did not say, or the new value again, must not decide which entry is changed.
  if (intent.kind === "correct" && intent.of?.amount && (intent.of.amount === intent.fix?.amount || !extractAmounts(text).includes(intent.of.amount))) {
    const { amount: _, ...of } = intent.of;
    return crossCheck({ ...intent, of: of.nameKey ? of : undefined }, text);
  }
  // "Mohan ka 200 nahi 20 tha": the first amount is the old one, whichever way the model filed it.
  const two = extractAmounts(text);
  if (intent.kind === "correct" && !intent.of && intent.fix?.amount && intent.fix.nameKey && two.length === 2 && two[1] === intent.fix.amount) {
    return { ...intent, of: { nameKey: intent.fix.nameKey, amount: two[0] }, fix: { amount: two[1] } };
  }
  const heard = extractAmounts(text);
  if (intent.kind === "add" && (intent.entries?.length ?? 0) > 1 && !intent.entries!.some((e) => e.calc)) {
    const right = inOrder(intent.entries!.map((e) => e.amount), text);
    return { ...intent, entries: intent.entries!.map((e, i) => ({ ...e, amount: right[i] })) };
  }
  if (heard.length !== 1) return intent;
  const a = heard[0];
  if (intent.kind === "add" && intent.entries?.length === 1 && !intent.entries[0].calc && intent.entries[0].amount !== a) {
    return { ...intent, entries: [{ ...intent.entries[0], amount: a }] };
  }
  if (intent.kind === "correct" && intent.fix?.amount && intent.fix.amount !== a) {
    return { ...intent, fix: { ...intent.fix, amount: a } };
  }
  return intent;
}

// A minus sign, paise or a sum past one crore is a slip of speech or typing. The ledger asks "how much?" instead of guessing.
const MOST = 10_000_000;
export function oddAmount(a: number, text: string): boolean {
  if (a > MOST || new RegExp(`(^|[^\\d.])[-−]${a}(?!\\d)`).test(text)) return true;
  return (text.match(/\d+\.\d+/g) ?? []).some((n) => !Number.isInteger(Number(n)) && Math.round(Number(n)) === a);
}
export function amountsMakeSense(intent: Intent, text: string): Intent {
  if (intent.kind === "add") return { ...intent, entries: intent.entries?.map((e) => (oddAmount(e.amount, text) ? { ...e, amount: 0 } : e)) };
  if (intent.kind === "correct" && intent.fix?.amount && oddAmount(intent.fix.amount, text)) return { kind: "other" };
  return intent;
}

// "आटा 340 जोड़ दो" while Mohan's khata is open names nobody, so it is Mohan's.
// "इसने" is a word for that customer, never a name, even when the model writes it down as one.
const THIS_ONE = new Set(("she he it ye yeh wo woh isne usne iska uska iske uske isko usko ise use inka unka inke unke inko unko inhone unhone this him her they " +
  "ये यह वो वह इसने उसने इसका उसका इसके उसके इसको उसको इसे उसे इनका उनका इनके उनके इनको उनको इन्होंने उन्होंने").split(" "));
const HIS = new Set("usne isne uska iska uske iske uski iski usko isko उसने इसने उसका इसका उसके इसके उसको इसको".split(" "));
const noName = (x: { name?: string; nameKey?: string }) => [x.nameKey, x.name].every((n) => !normKey(n ?? "") || THIS_ONE.has(normKey(n ?? "")));

export function forOpen(intent: Intent, open?: { name: string; nameKey: string }): Intent {
  const who = open ? { name: open.name, nameKey: open.nameKey } : { name: "", nameKey: "" };
  if (intent.kind === "add") return { ...intent, entries: intent.entries?.map((e) => (noName(e) ? { ...e, ...who } : e)) };
  if (open && ["promise", "query_total", "settle", "query_history", "rename", "set_phone", "remind"].includes(intent.kind) && noName(intent)) return { ...intent, ...who };
  return intent;
}

const WEEK: [string, RegExp][] = [
  ["monday", /somvar|somwar|monday|सोमवार/i], ["tuesday", /mangalvar|mangalwar|tuesday|मंगलवार/i], ["wednesday", /budhvar|budhwar|wednesday|बुधवार/i],
  ["thursday", /guruvar|guruwar|thursday|गुरुवार|गुरूवार|बृहस्पतिवार/i], ["friday", /shukravar|shukrawar|friday|शुक्रवार/i], ["saturday", /shanivar|shaniwar|saturday|शनिवार/i],
  ["sunday", /ravivar|raviwar|itwar|itvar|sunday|रविवार|इतवार/i],
];
// "pichle somvar" is plain enough not to depend on the model.
export function pastWeekday(text: string): string | undefined {
  const m = /(?:pich+h?le|last|पिछले)\s+(\S+)/i.exec(text);
  return m ? WEEK.find(([, re]) => re.test(m[1]))?.[0] : undefined;
}

export const JAMA = /(^|\s)(jama|chuka\S*|lauta\S*|wapas|vapas|जमा|चुका\S*|लौटा\S*|वापस)(?=\s|$)/i;
export const UDHAAR = /(^|\s)(udhaa?r|baa?ki|le gay[aei]|saa?maa?n li\S*|उधार|बाकी|ले गया|ले गई|ले गए|सामान लि\S*)(?=\s|$)/i;

// Seen on 28 Dec 2026: "Raju ne 50 jama kiye aur 70 ka saman liya", read twice, came back once with jama and udhaar
// swapped. The words right after each amount decide, when they are plain.
export function directions(intent: Intent, text: string): Intent {
  if (intent.kind !== "add" || !intent.entries) return intent;
  let entries = intent.entries;
  const heard = extractAmounts(text), empty = entries.filter((e) => !(e.amount > 0) && !e.calc);
  const unused = heard.filter((a) => !entries.some((e) => e.amount === a));
  if (entries.length > 1 && empty.length === 1 && unused.length === 1) entries = entries.map((e) => (e === empty[0] ? { ...e, amount: unused[0] } : e));
  // One amount written twice while another that was said is missing: the second one is the missing one.
  if (entries.length === heard.length && unused.length === 1 && new Set(heard).size === heard.length) {
    const twice = entries.findIndex((e, i) => !e.calc && entries.findIndex((x) => x.amount === e.amount) < i);
    if (twice > 0) entries = entries.map((e, i) => (i === twice ? { ...e, amount: unused[0] } : e));
  }
  const day = pastWeekday(text);
  if (day) entries = entries.map((e) => (e.weekday ? e : { ...e, weekday: day }));
  const parts = text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966)).split(/(?:^|(?<=[\s₹]))(\d[\d,]*)(?=\s)/);
  const after = new Map<number, string>();
  for (let i = 1; i < parts.length; i += 2) after.set(Number(parts[i].replace(/,/g, "")), parts[i + 1].split(/[,।]|\s(?:aur|and|और)(?=\s|$)/)[0]);
  return {
    ...intent,
    entries: entries.map((e) => {
      const words = after.get(e.amount) ?? "";
      const paid = JAMA.test(words), took = UDHAAR.test(words);
      return paid === took ? e : { ...e, direction: paid ? "payment" : "credit" };
    }),
  };
}

// What the sentence plainly means wins over how the model filed it, wherever money would land on the wrong person.
const HALF_SAID = /(^|\s)(aadh[aei]|adha|half)(\s|$)|आध[ािेी]|अर्ध|సగం|ಅರ್ಧ|பாதி|অর্ধেক|અડધ|ਅੱਧ|പകുതി|ଅଧା/i;
const TODAY_SAID = /(^|\s)(aaj|today|tonight|abhi)(\s|$)|आज|अभी|ఈ ?రోజు|ಇಂದು|ಇವತ್ತು|இன்று|আজ|આજ|ਅੱਜ|ഇന്ന്|ଆଜି/i;
export function plainSense(intent: Intent, text: string, state: SessionState): Intent {
  // Half is half, whether or not the model says so: twice it cleared a whole khata for "aadha paisa".
  if (intent.kind === "settle" && HALF_SAID.test(text)) return { ...intent, part: 0.5 };
  // A promise for today that nobody spoke of.
  if (intent.kind === "add" && intent.due?.inDays === 0 && !TODAY_SAID.test(text)) return plainSense({ ...intent, due: undefined }, text, state);
  const last = state.entries.find((e) => e.id === state.lastIds[state.lastIds.length - 1]);
  // "galat, Ghanshyam tha": no amount said and a person who is not on the last entry, so the last entry was theirs.
  if (intent.kind === "correct" && last && !extractAmounts(text).length) {
    const who = intent.fix?.nameKey ? intent.fix : intent.of?.nameKey ? intent.of : undefined;
    if (who?.nameKey && !matchCustomers(state.entries, who.nameKey).some((c) => c.nameKey === last.nameKey)) {
      return { kind: "correct", fix: { name: who.name || who.nameKey, nameKey: who.nameKey, ...(intent.fix?.direction ? { direction: intent.fix.direction } : {}) } };
    }
  }
  if (intent.kind !== "add" || !intent.entries?.length) return intent;
  // The model once wrote "मोहन को 1200 उधार" twice. The same person, amount and way stays only as often as that amount was said.
  // Compared by the customer it lands on: once it came back as "ମୋହନ" and "Mohan", the same person.
  const who = (k: string) => { const m = matchCustomers(state.entries, k); return m.length === 1 ? m[0].nameKey : k; };
  const said = extractAmounts(text), times = new Map<string, number>();
  const once = intent.entries.filter((e) => { const k = `${who(e.nameKey)}|${e.amount}|${e.direction}`, n = (times.get(k) ?? 0) + 1; times.set(k, n); return n === 1 || n <= said.filter((a) => a === e.amount).length; });
  if (once.length < intent.entries.length) return plainSense({ ...intent, entries: once }, text, state);
  // One amount said once but filed both as udhaar and as payment for the same person (big check, Telugu and Kannada):
  // there is no telling which he meant, so nothing is written and he is asked again.
  const both = once.some((e) => once.some((f) => f !== e && who(f.nameKey) === who(e.nameKey) && f.amount === e.amount && f.direction !== e.direction && said.filter((a) => a === e.amount).length < 2));
  if (both) return { kind: "other" };
  // "Kavita ko 50 wapas diye maine": the shop gave the money.
  if (/(^|\s)(maine|humne|मैंने|हमने)(\s|$)/i.test(text) && /(^|\s)(ko|को)(\s|$)/i.test(text) && extractAmounts(text).length === 1) {
    return { ...intent, entries: intent.entries.map((e) => ({ ...e, direction: "credit" as const })) };
  }
  if (intent.entries.length !== 1) return intent;
  const e = intent.entries[0];
  // "Shyam ka 130 baaki hai", when 130 is what he owes already, is a statement and not a new udhaar.
  if (e.direction === "credit" && /baa?ki|balance|due|बाकी/i.test(text) && !/likh|aur |naya|new|लिख|और |नया/i.test(text)) {
    const c = matchCustomers(state.entries, e.nameKey);
    if (c.length === 1 && balance(state.entries, c[0].nameKey) === e.amount) return { kind: "query_total", name: c[0].name, nameKey: c[0].nameKey };
  }
  return intent;
}

// Same rule for household spending: one amount in the transcript wins over a different amount on one item or a correction.
export function crossCheckKharcha(raw: KharchaIntent, text: string): KharchaIntent {
  const items = raw.items?.map((it) => { const sum = workOut(it.calc, text); if (sum) return { ...it, amount: sum };
    const price = raw.kind === "add" && raw.items!.length === 1 && !(it.amount > 0) ? priceInWords(text) : null;
    return price ? { ...it, amount: price, calc: "words" } : { ...it, calc: undefined }; }).filter((it) => it.amount > 0 || raw.kind === "settle");
  const intent: KharchaIntent = items ? (items.length ? { ...raw, items } : { kind: "other" }) : raw;
  const heard = extractAmounts(text);
  if (intent.kind === "add" && (intent.items?.length ?? 0) > 1 && !intent.items!.some((it) => it.calc || it.split)) {
    const right = inOrder(intent.items!.map((it) => it.amount), text);
    return { ...intent, items: intent.items!.map((it, i) => ({ ...it, amount: right[i] })) };
  }
  if (heard.length !== 1) return intent;
  const a = heard[0];
  if (intent.kind === "add" && intent.items?.length === 1 && !intent.items[0].calc && intent.items[0].amount !== a) {
    const it = intent.items[0];
    const split = it.split ? { with: it.split.with, myShare: Math.round((it.split.myShare * a) / it.amount) } : undefined;
    return { ...intent, items: [{ ...it, amount: a, ...(split ? { split } : {}) }] };
  }
  if (intent.kind === "correct" && intent.fix?.amount && intent.fix.amount !== a) {
    return { ...intent, fix: { ...intent.fix, amount: a } };
  }
  return intent;
}

// Keeps the exact words with every entry they created.
export function stampWords(ops: Op[], entries: Entry[], words: string): { ops: Op[]; entries: Entry[] } {
  const said = words.slice(0, MAX_SAID);
  const added = new Set(ops.flatMap((o) => (o.op === "add" ? [o.entry.id] : [])));
  return {
    ops: ops.map((o) => (o.op === "add" ? { ...o, entry: { ...o.entry, said } } : o)),
    entries: entries.map((e) => (added.has(e.id) ? { ...e, said } : e)),
  };
}

function validEntries(raw: unknown): Entry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (e: any) =>
        e && typeof e.id === "string" && typeof e.name === "string" && typeof e.nameKey === "string" &&
        Number.isInteger(e.amount) && e.amount > 0 && e.amount <= 10_000_000 &&
        (e.direction === "credit" || e.direction === "payment") &&
        (e.book === undefined || e.book === "khata") &&
        /^\d{4}-\d{2}-\d{2}$/.test(e.date) && typeof e.at === "string" &&
        (e.note === undefined || (typeof e.note === "string" && e.note.length <= 120)) &&
        (e.said === undefined || (typeof e.said === "string" && e.said.length <= MAX_SAID)),
    )
    .slice(0, 5000) as Entry[];
}

function validExpenses(raw: unknown): Expense[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (e: any) =>
        e && e.book === "kharcha" && typeof e.id === "string" && typeof e.item === "string" && typeof e.category === "string" &&
        Number.isInteger(e.amount) && e.amount > 0 && e.amount <= 10_000_000 &&
        /^\d{4}-\d{2}-\d{2}$/.test(e.date) && typeof e.at === "string" &&
        (e.note === undefined || (typeof e.note === "string" && e.note.length <= 120)) &&
        (e.split === undefined ||
          (typeof e.split?.with === "string" && Number.isInteger(e.split?.myShare) && e.split.myShare >= 0 && e.split.myShare <= e.amount)),
    )
    .slice(0, 5000) as Expense[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export function validMeta(raw: unknown): MetaMap {
  const out: MetaMap = Object.create(null);
  if (!Array.isArray(raw)) return out;
  for (const m of raw.slice(0, 5000)) {
    if (!m || typeof m.nameKey !== "string") continue;
    const p = m.promise;
    out[m.nameKey] = {
      ...(DATE.test(m.asked) ? { asked: m.asked } : {}),
      ...(p && DATE.test(p.date) && DATE.test(p.on) ? { promise: { date: p.date, on: p.on } } : {}),
    };
  }
  return out;
}

export class Session {
  private state: SessionState = { entries: [], lastIds: [] };
  private meta: MetaMap = {};
  private openKey = ""; // the customer whose khata is on the page: "iske khate mein" means them
  private kState: KharchaState = { expenses: [], lastIds: [] };
  private mode: "khata" | "kharcha" = "khata";
  private lang = "hi-IN";
  private greeted = false; // per language: the client sends its own per-language flag in hello
  private greeting = false;
  private stt: Ears | null = null;
  private tts = new Mouth();
  private holding = false;
  private segments: string[] = [];
  private speechOpen = false;
  private utterance = "";
  private oldUtterances = new Set<string>();
  private lastPartial = "";
  private onFinal: (() => void) | null = null;
  private turn = 0;
  private turns = 0;
  private releasedAt = 0;
  private sttLang: string | undefined;
  private holdTimer: NodeJS.Timeout | undefined;
  private lost = 0; // turns in a row that were not understood
  private closed = false;
  private sheetOn = false;
  private sid = randomUUID().slice(0, 8);
  private connectedAt = Date.now();
  private speaking = false;
  private clientLogs = 0;
  private heldWords = ""; // what was said before a "which Ramesh?" question, until it is answered

  constructor(private ws: WebSocket) {
    ws.on("message", (data, isBinary) => {
      if (isBinary) this.onAudio(data as Buffer);
      else this.onText(data.toString()).catch((e) => this.fail(e, "message"));
    });
    ws.on("close", () => this.dispose());
    ws.on("error", () => this.dispose());
    if (!voiceReady() || !(keysOf("SARVAM").length || keysOf("GROQ").length)) this.fail(new Error("server keys missing"), "config");
  }

  private send(obj: object) {
    if (!this.closed && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj));
  }

  private fail(e: unknown, stage?: string) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(JSON.stringify({ ev: "error", message }));
    track("error", { session: this.sid, error: message, stage });
    this.send({ t: "error", message: "सर्वर में दिक्कत आई, फिर से कोशिश करें।" });
  }

  private async onText(raw: string) {
    let m: any;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m.t === "hello") return this.hello(m);
    if (m.t === "mode") {
      this.mode = modeOf(m.mode);
      return;
    }
    if (m.t === "sheet") {
      this.sheetOn = m.on === true;
      return;
    }
    if (m.t === "log") {
      if (++this.clientLogs <= MAX_CLIENT_LOGS && CLIENT_EVENTS.has(m.ev)) {
        track("client_" + m.ev, { ...m, session: this.sid, lang: this.lang });
      }
      return;
    }
    if (m.t === "undo") return this.undo(m.id);
    if (m.t === "open") {
      this.openKey = typeof m.nameKey === "string" ? m.nameKey : "";
      return;
    }
    if (m.t === "asked") {
      if (typeof m.nameKey === "string") this.meta = { ...this.meta, [m.nameKey]: { ...this.meta[m.nameKey], asked: istToday() } };
      return;
    }
    if (!this.stt) return;
    if (m.t === "press") return this.press();
    if (m.t === "cancel") return this.cancel();
    if (m.t === "release") return this.release();
    if (m.t === "text") return this.typed(m.text);
    if (m.t === "greet") return this.greet();
    // Words leave the phone for our log only when he taps "send this sentence".
    if (m.t === "report") return void (typeof m.text === "string" && track("report", { session: this.sid, lang: this.lang, said: m.text }));
    if (m.t === "close") return this.closeDay();
    if (m.t === "remind") return this.remind(m.nameKey, m.lang);
  }

  // A card's undo button already deleted the entry on the page; keep this session's copy in step.
  private undo(id: unknown) {
    if (typeof id !== "string") return;
    this.state = dropEntry(this.state, id);
    this.kState = {
      expenses: this.kState.expenses.filter((e) => e.id !== id),
      lastIds: this.kState.lastIds.filter((i) => i !== id),
    };
  }

  private async hello(m: any) {
    if (typeof m.visit === "string" && /^[a-z0-9]{8,14}$/.test(m.visit)) this.sid = m.visit; // one id for the whole visit, across reconnects
    this.lang = isLang(m.lang) ? m.lang : "hi-IN";
    this.greeted = m.greeted === true;
    this.sheetOn = m.sheet === true;
    this.mode = modeOf(m.mode);
    this.state = { entries: validEntries(m.entries), lastIds: [] };
    this.meta = validMeta(m.meta);
    this.openKey = typeof m.open === "string" ? m.open : "";
    this.kState = { expenses: validExpenses(m.entries), lastIds: [] };
    this.stt?.close();
    this.stt = this.makeStt();
    // The khata must open even when no speech service answers: the phone's own browser then listens and speaks.
    const [ears] = await Promise.allSettled([this.stt.open(), this.tts.warm()]);
    if (ears.status === "rejected") console.error(JSON.stringify({ ev: "ears_down", message: String((ears.reason as Error)?.message ?? ears.reason).slice(0, 100) }));
    this.send({ t: "ready", hear: ears.status === "fulfilled" });
    track("connect", { session: this.sid });
    track("hello", { session: this.sid, lang: this.lang, entries: this.state.entries.length, sheet: this.sheetOn });
    void sheetUrl().then((url) => url && this.send({ t: "sheet_url", url }));
  }

  private makeStt() {
    const names = customers(this.state.entries).map((c) => c.name);
    return new Ears(this.lang, names, {
      onSpeechStart: (utterance) => {
        if (utterance && this.oldUtterances.has(utterance)) return;
        this.speechOpen = true;
        if (this.holding && utterance) this.utterance = utterance;
      },
      onPartial: (text) => {
        if (text.trim()) this.lastPartial = text.trim();
        if (text.trim()) this.send({ t: "partial", text: [...this.segments, text.trim()].join(" ") });
      },
      onTranscript: (text, lang, _ms, utterance) => {
        // A final that belongs to an earlier press arrived late: drop it so it cannot leak into this turn.
        if (utterance && (this.oldUtterances.has(utterance) || (this.utterance && utterance !== this.utterance))) return;
        this.speechOpen = false;
        if (text.trim()) this.segments.push(text.trim());
        if (lang) this.sttLang = lang;
        const done = this.onFinal;
        this.onFinal = null;
        done?.();
      },
      onError: (message) => console.error(JSON.stringify({ ev: "stt_error", message })),
      onClose: () => {
        this.speechOpen = false;
        const done = this.onFinal;
        this.onFinal = null;
        done?.();
      },
    });
  }

  // Cancels the reply in progress (barge-in) and moves to a new turn.
  private interrupt() {
    if (this.speaking) {
      this.speaking = false;
      track("barge_in", { session: this.sid, lang: this.lang });
    }
    this.turn++;
    this.tts.cancel();
    this.tts.warm().catch(() => {});
  }

  private press() {
    if (this.turns >= MAX_TURNS) {
      this.send({ t: "error", message: "इस सत्र की सीमा पूरी हुई। पेज दोबारा खोलें।" });
      return;
    }
    this.interrupt();
    if (this.stt && !this.stt.isOpen) this.stt.open().catch(() => {});
    if (this.utterance) this.oldUtterances.add(this.utterance);
    if (this.oldUtterances.size > 50) this.oldUtterances.clear();
    this.segments = [];
    this.speechOpen = false;
    this.utterance = "";
    this.lastPartial = "";
    this.holding = true;
    this.stt?.start();
    clearTimeout(this.holdTimer);
    this.holdTimer = setTimeout(() => this.release(), MAX_HOLD_MS);
  }

  // A tap, not a hold: nothing was said, so there is nothing to answer.
  private cancel() {
    if (!this.holding) return;
    this.holding = false;
    clearTimeout(this.holdTimer);
    this.turn++;
    this.stt?.commit();
  }

  // A typed message runs the same turn as speech, from the transcript on.
  private typed(raw: unknown) {
    const text = typeof raw === "string" ? raw.trim().slice(0, MAX_TYPED) : "";
    if (!text || this.holding) return;
    if (this.turns >= MAX_TURNS) {
      this.send({ t: "error", message: "इस सत्र की सीमा पूरी हुई। पेज दोबारा खोलें।" });
      return;
    }
    this.turns++;
    this.interrupt();
    this.releasedAt = Date.now();
    return this.runTurn(this.turn, text, 0, this.lang);
  }

  private onAudio(frame: Buffer) {
    if (this.holding && frame.length === FRAME_BYTES) this.stt?.send(frame);
  }

  private waitForFinal(ms: number) {
    return new Promise<void>((resolve) => {
      const t = setTimeout(() => {
        this.onFinal = null;
        resolve();
      }, ms);
      this.onFinal = () => {
        clearTimeout(t);
        resolve();
      };
    });
  }

  private async release() {
    if (!this.holding) return;
    this.holding = false;
    clearTimeout(this.holdTimer);
    this.turns++;
    const turn = this.turn;
    this.releasedAt = Date.now();
    this.stt?.commit();
    if (this.speechOpen) await this.waitForFinal(4000);
    else if (!this.segments.length) await this.waitForFinal(900);
    if (turn !== this.turn || this.closed) return;

    // A final that came back empty or too late falls back to the last partial the user already saw on screen.
    const text = this.segments.join(" ").trim() || this.lastPartial;
    const sttMs = Date.now() - this.releasedAt;
    if (!text) {
      await this.reply(turn, say({ key: "again" }, this.lang), { sttMs });
      return;
    }
    return this.runTurn(turn, text, sttMs, this.sttLang);
  }

  private async runTurn(turn: number, text: string, sttMs: number, heardLang?: string, crossed = false): Promise<void> {
    if (!crossed) this.send({ t: "heard", text, lang: heardLang, sttMs });
    if (this.mode === "kharcha") return this.kharchaTurn(turn, text, sttMs, crossed);

    const parseStart = Date.now();
    const lctx = this.ledgerCtx();
    // A short yes or no to a held question needs no model call.
    if (this.state.pending?.ask === "amount" && namesOther(this.state, text)) this.state = { ...this.state, pending: undefined };
    const said = this.state.pending?.ask === "amount" ? extractAmounts(text) : [];
    const direct: TurnResult | null = said.some((a) => oddAmount(a, text))
      ? { ops: [], reply: { key: "ask_amount" }, state: this.state }
      : answerPending(this.state, text, lctx);
    const chosen: Intent | null = direct ? null : isUndo(text) ? { kind: "remove_last" } : isHalf(text, this.state.entries) && this.state.lastIds.length ? { kind: "halve" } : appWords(text) ? { kind: "app", app: appWords(text)! } : chosenCustomer(this.state, text);
    const parsed = direct || chosen
      ? { intent: chosen ?? ({ kind: "other" } as Intent), model: "pending" }
      : await parseUtterance(text, { customers: customers(this.state.entries), pending: this.state.pending, open: customers(this.state.entries).find((c) => c.nameKey === this.openKey) });
    if (turn !== this.turn || this.closed) return;
    if (!direct && !chosen) parsed.intent = asQuestion(this.state.entries, changedHisMind(parsed.intent, text, this.state.entries), text, customers(this.state.entries).find((c) => c.nameKey === this.openKey));
    if (leftSomeoneOut(this.state.entries, parsed.intent, text)) {
      const second = await parseUtterance(text, { customers: customers(this.state.entries), pending: this.state.pending });
      if (turn !== this.turn || this.closed) return;
      // Still short: better to ask again than to write part of what he said.
      parsed.intent = leftSomeoneOut(this.state.entries, second.intent, text) ? { kind: "other" } : second.intent;
    }
    // Said on the shop's page but about his own spending: go there and do it, rather than ask him to change tabs.
    if (parsed.intent.kind === "mine" && !crossed) {
      this.mode = "kharcha";
      this.send({ t: "app", do: "go", to: "money" });
      return this.kharchaTurn(turn, text, sttMs, true);
    }
    const meant = plainSense(crossCheck(directions(forOpen(parsed.intent, customers(this.state.entries).find((c) => c.nameKey === this.openKey) ?? this.lastCustomer(parsed.intent, text)), text), text), text, this.state);
    const heard = amountsMakeSense(meant, text);
    const answer = asAnswer(this.state, heard, text);
    const intent = answer === heard ? onlySaidNames(this.state.entries, heard, text, this.lastCustomer(parsed.intent, text)?.nameKey ?? this.openKey) : answer;
    const parseMs = Date.now() - parseStart;

    const before = this.state.entries;
    const result = direct ?? applyIntent(this.state, intent, lctx);
    const words = [this.heldWords, text].filter(Boolean).join(" / ");
    this.heldWords = result.state.pending ? words : "";
    const stamped = stampWords(result.ops, result.state.entries, words);
    this.state = { ...result.state, entries: stamped.entries };
    if (result.ops.length) this.send({ t: "ops", ops: stamped.ops });
    if (result.promise) {
      const { nameKey, date, on } = result.promise;
      this.meta = { ...this.meta, [nameKey]: { ...this.meta[nameKey], promise: { date, on } } };
      this.send({ t: "promise", nameKey, promise: { date, on, said: words.slice(0, MAX_SAID) } });
    }
    if (result.app) this.send({ t: "app", ...result.app });
    if (result.app?.do === "remind") return; // the page opens the customer and asks for the reminder, which is the answer
    if (result.meta) this.send({ t: "meta", ...result.meta });
    if (result.show) this.send({ t: "show", nameKey: result.show });
    if (this.sheetOn && result.ops.length) void appendToSheet(rowsFor(before, result.ops, this.sid, istTime(), Date.now().toString(36))).then((ok) => this.send({ t: "sheet_saved", ok }));

    const kind = direct ? "pending_answer" : intent.kind;
    console.log(JSON.stringify({ ev: "turn", kind, reply: result.reply.key, sttMs, parseMs, model: parsed.model }));
    track("turn", { session: this.sid, lang: this.lang, kind, reply: result.reply.key, stt_ms: sttMs, parse_ms: parseMs, model: parsed.model, ok: true });
    const held = result.state.pending;
    if (held?.candidates.length || held?.ask === "new_customer") {
      const fresh = held.ask === "new_customer" ? result.reply.key === "ask_new_customer" ? result.reply.names.join(", ") : "" : "";
      this.send({ t: "choices", known: held.candidates.map((c) => c.name), ...(fresh ? { fresh } : {}) });
    }
    if (["again", "help", "unknown"].includes(result.reply.key)) this.send({ t: "hint" });
    // Told "say again" twice in a row, nobody learns anything: the second time it says what it can do.
    const lost = ["again", "help"].includes(result.reply.key);
    this.lost = lost ? this.lost + 1 : 0;
    await this.reply(turn, say(lost && this.lost > 1 ? { key: "can" } : result.reply, this.lang), { sttMs, parseMs });
  }

  private async kharchaTurn(turn: number, text: string, sttMs: number, crossed = false): Promise<void> {
    const parseStart = Date.now();
    const parsed = !crossed && aboutShop(this.state.entries, text, friends(this.kState.expenses).map((f) => f.name)) ? { intent: { kind: "shop" } as KharchaIntent, model: "words" } : appWords(text) ? { intent: { kind: "app", app: appWords(text)! } as KharchaIntent, model: "words" } : isUndo(text) ? { intent: { kind: "remove" } as KharchaIntent, model: "undo" } : await parseKharcha(text);
    if (turn !== this.turn || this.closed) return;
    if (parsed.intent.kind === "shop" && !crossed) {
      this.mode = "khata";
      this.send({ t: "app", do: "go", to: "today" });
      return this.runTurn(turn, text, sttMs, undefined, true);
    }
    // "parking 30 thi" right after "parking 20" corrects it.
    const lastOne = this.kState.expenses.find((e) => e.id === this.kState.lastIds[this.kState.lastIds.length - 1]);
    const again = parsed.intent.kind === "add" && parsed.intent.items?.length === 1 ? parsed.intent.items[0] : undefined;
    if (again && lastOne && /(^|\s)(th[aie]|था|थी|थे)(\s|$)/i.test(text) && skeleton(again.item) === skeleton(lastOne.item) && !/(ek|aur|another|एक|और)\s/i.test(text)) {
      parsed.intent = { kind: "correct", of: lastOne.item, fix: { amount: again.amount } };
    }
    if (parsed.intent.app) {
      this.send({ t: "app", ...parsed.intent.app });
      track("turn", { session: this.sid, lang: this.lang, kind: "app", reply: parsed.intent.app.do, parse_ms: Date.now() - parseStart, model: parsed.model, ok: true });
      return this.reply(turn, say({ key: parsed.intent.app.do === "help" ? "can" : "done" }, this.lang), { sttMs });
    }
    const intent = crossCheckKharcha(parsed.intent, text);
    const parseMs = Date.now() - parseStart;

    const result = applyKharcha(this.kState, intent, { today: istToday(), now: new Date().toISOString(), newId: () => randomUUID() });
    this.kState = result.state;
    if (result.ops.length) this.send({ t: "ops", ops: result.ops, book: "kharcha" });

    console.log(JSON.stringify({ ev: "turn", kind: "kh_" + intent.kind, reply: result.reply.key, sttMs, parseMs, model: parsed.model }));
    track("turn", { session: this.sid, lang: this.lang, kind: "kh_" + intent.kind, reply: result.reply.key, stt_ms: sttMs, parse_ms: parseMs, model: parsed.model, ok: true });
    if (result.reply.key === "kh_help") this.send({ t: "hint" });
    await this.reply(turn, say(result.reply, this.lang), { sttMs, parseMs });
  }

  // The disclosure counts as given only once a turn carrying it has been spoken to the end.
  private async reply(turn: number, text: string, timing: { sttMs?: number; parseMs?: number }) {
    const disclose = !this.greeted;
    const done = await this.speak(turn, disclose ? `${disclosure(this.lang)} ${text}` : text, timing);
    if (done && disclose) this.greeted = true;
  }

  // "Usne 100 diye" right after an entry means that entry's customer. An empty name does not: that is asked about.
  private lastCustomer(intent: Intent, text: string) {
    const pointed = normKey(text).split(" ").some((w) => HIS.has(w));
    const says = (pointed && (intent.entries ?? [intent]).some((x) => !normKey(x.nameKey || x.name || ""))) || [...(intent.entries ?? []), intent].some((x) => THIS_ONE.has(normKey(x.nameKey || x.name || "")));
    const id = this.state.lastIds[this.state.lastIds.length - 1];
    const last = says ? this.state.entries.find((e) => e.id === id) : undefined;
    return last && { name: last.name, nameKey: last.nameKey };
  }

  private ledgerCtx() {
    return { today: istToday(), now: new Date().toISOString(), newId: () => randomUUID(), meta: this.meta };
  }

  private async closeDay() {
    if (this.holding || this.turns >= MAX_TURNS) return;
    this.turns++;
    this.interrupt();
    this.releasedAt = Date.now();
    await this.reply(this.turn, say(applyIntent(this.state, { kind: "close_day" }, this.ledgerCtx()).reply, this.lang), {});
  }

  private async greet() {
    if (this.greeted || this.greeting) return;
    this.greeting = true;
    this.turn++;
    this.releasedAt = Date.now();
    const done = await this.speak(this.turn, greeting(this.lang), {});
    this.greeting = false;
    if (done) this.greeted = true;
  }

  // Speaks a payment reminder to the shopkeeper in the customer's language. Nothing is sent to the customer.
  private async remind(nameKey: unknown, lang: unknown) {
    const who = customers(this.state.entries).find((c) => c.nameKey === nameKey);
    const due = who ? balance(this.state.entries, who.nameKey) : 0;
    if (!who || due <= 0 || this.holding || this.turns >= MAX_TURNS) return;
    this.turns++;
    this.interrupt();
    const turn = this.turn;
    this.releasedAt = Date.now();
    const r = reminder(who.name, due, lang);
    track("remind", { session: this.sid, lang: r.lang });
    await this.speak(turn, r.text, {}, r.lang);
    if (turn === this.turn) this.send({ t: "reminder", text: r.text, lang: r.lang });
  }

  private async speak(turn: number, text: string, timing: { sttMs?: number; parseMs?: number }, lang = this.lang): Promise<boolean> {
    this.send({ t: "say", turn, text });
    const ttsStart = Date.now();
    let first = 0;
    this.speaking = true;
    try {
      await this.tts.speak(text, lang, (pcm) => {
        if (turn !== this.turn || this.closed) return;
        if (!first) first = Date.now();
        this.ws.send(pcm, { binary: true });
      });
    } catch (e) {
      // A barge-in already closed this socket and opened a fresh one; only a failure of the live turn resets it.
      if (turn !== this.turn || this.closed) return false;
      console.error(JSON.stringify({ ev: "voice_down", message: (e as Error).message }));
      track("voice_down", { session: this.sid, lang: this.lang, error: (e as Error).message });
      this.tts.cancel();
      if (!first) this.send({ t: "speak_here", text, lang }); // nothing was heard yet: the phone reads the answer out
    } finally {
      if (turn === this.turn) this.speaking = false;
    }
    if (turn !== this.turn || this.closed) return false;
    const firstAudioMs = first ? first - this.releasedAt : null;
    const ttsMs = first ? first - ttsStart : null;
    this.send({ t: "said", turn, firstAudioMs, ttsMs, voice: this.tts.provider, ears: this.stt?.provider, ...timing });
    track("said", { session: this.sid, lang: this.lang, first_audio_ms: firstAudioMs, tts_ms: ttsMs });
    return true;
  }

  private dispose() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.holdTimer);
    track("disconnect", { session: this.sid, turns: this.turns, durationMs: Date.now() - this.connectedAt });
    this.stt?.close();
    this.tts.close();
  }
}
