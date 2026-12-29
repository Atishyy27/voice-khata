import { skeleton } from "./skeleton";
import { addDays, advise, collect, daysBetween, lastWeekday, unpaid, promiseDate, reach, totals, type MetaMap } from "./book";
import { extractAmount } from "./numbers";
import type { Customer, Entry, Intent, ParsedEntry, SessionState, TurnResult, Op, Reply } from "./types";

export interface Ctx {
  today: string;
  now: string;
  newId: () => string;
  meta?: MetaMap; // when each customer was last asked, and what they promised
}

export function normKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function customers(entries: Entry[]): Customer[] {
  const map = new Map<string, Customer>();
  for (const e of entries) map.set(e.nameKey, { nameKey: e.nameKey, name: e.name });
  return [...map.values()];
}

function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

const firstToken = (s: string) => s.split(" ")[0] ?? "";

// A spoken name often carries a respectful tail ("Ramesh ji", "रमेश भैया"). It is not part of the customer's name.
const HONORIFICS = new Set(["ji", "bhaiya", "bhai", "didi", "sir", "aunty", "uncle", "जी", "भैया", "भाई", "दीदी"]);

function stripHonorifics(key: string): string {
  const toks = key.split(" ");
  while (toks.length > 1 && HONORIFICS.has(toks[toks.length - 1])) toks.pop();
  return toks.join(" ");
}

// The same name spelled two ways: Seeta and Sita, Laxmi and Lakshmi, Meena and Mina. Rita and Sita stay two people.
export function sound(token: string): string {
  return token
    .replace(/ksh|x/g, "ks").replace(/ee|ii|y$/g, "i").replace(/oo|uu/g, "u").replace(/aa/g, "a").replace(/w/g, "v").replace(/ph/g, "f")
    .replace(/([bcdgjkpt])h/g, "$1").replace(/sh/g, "s").replace(/(.)\1+/g, "$1").replace(/e/g, "i");
}

// Customers the name can mean. A surname that was said must fit: "Ramesh Gupta" is not Ramesh Sharma.
export function matchCustomers(entries: Entry[], nameKey: string): Customer[] {
  const key = stripHonorifics(normKey(nameKey));
  const all = customers(entries);
  if (!key) return [];
  const exact = all.find((c) => stripHonorifics(c.nameKey) === key);
  if (exact) return [exact];
  // A name in Indian script ("रमेश", from a fallback model) is matched by its consonants, so it finds Ramesh. More than one
  // fit is returned as more than one, and the ledger asks which.
  if (/[\u0900-\u0d7f]/.test(key)) {
    const bones = key.split(" ").map(skeleton).filter(Boolean);
    const hits = all.filter((c) => { const has = c.nameKey.split(" ").map(skeleton); return has[0] === bones[0] && bones.slice(1).every((t) => has.includes(t)); });
    if (hits.length) return hits;
  }
  const said = key.split(" ").map(sound);
  return all.filter((c) => {
    const has = c.nameKey.split(" ").map(sound);
    return has[0] === said[0] && said.slice(1).every((t) => has.some((h) => h === t || (t.length >= 3 && h.startsWith(t))));
  });
}

// Customers whose name is close but not the same. They are offered, never assumed.
export function lookalikes(entries: Entry[], nameKey: string): Customer[] {
  const first = sound(firstToken(stripHonorifics(normKey(nameKey))));
  if (!first) return [];
  return customers(entries).filter((c) => {
    const has = sound(firstToken(c.nameKey));
    return has === first || (first.length >= 3 && has.length >= 3 && levenshtein(has, first) <= 1);
  }).slice(0, 3);
}

export function balance(entries: Entry[], nameKey: string): number {
  let sum = 0;
  for (const e of entries) {
    if (e.nameKey !== nameKey) continue;
    sum += e.direction === "credit" ? e.amount : -e.amount;
  }
  return sum;
}

export function todayCredit(entries: Entry[], today: string): { amount: number; count: number } {
  let amount = 0;
  let count = 0;
  for (const e of entries) {
    if (e.direction === "credit" && e.date === today) {
      amount += e.amount;
      count++;
    }
  }
  return { amount, count };
}

export function dateFromOffset(today: string, offset: number): string {
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

function withState(state: SessionState, patch: Partial<SessionState>): SessionState {
  return { entries: [...state.entries], lastIds: [...state.lastIds], pending: state.pending, ...patch };
}

// The page removed an entry itself (undo on a card): the session forgets it so balances and "hata do" stay right.
export function dropEntry(state: SessionState, id: string): SessionState {
  return withState(state, { entries: state.entries.filter((e) => e.id !== id), lastIds: state.lastIds.filter((i) => i !== id) });
}

type Resolved = { kind: "one"; c: Customer } | { kind: "none" } | { kind: "many"; cs: Customer[] };

function resolve(entries: Entry[], nameKey: string, forced?: Customer): Resolved {
  const ms = matchCustomers(entries, nameKey);
  if (ms.length === 0) return { kind: "none" };
  if (ms.length === 1) return { kind: "one", c: ms[0] };
  if (forced && ms.some((m) => m.nameKey === forced.nameKey)) return { kind: "one", c: forced };
  return { kind: "many", cs: ms };
}

function ask(state: SessionState, intent: Intent, cs: Customer[]): TurnResult {
  return {
    ops: [],
    reply: { key: "which", names: cs.map((c) => c.name) },
    state: withState(state, { pending: { intent, candidates: cs } }),
  };
}

function help(state: SessionState): TurnResult {
  return { ops: [], reply: { key: "help" }, state: withState(state, {}) };
}

// create: the shopkeeper already said yes to a new customer, so unknown names are written as they are.
// Heard nothing usable (an "other" intent with no entries): ask again, write nothing, keep any held question.
function again(state: SessionState): TurnResult {
  return { ops: [], reply: { key: "again" }, state: withState(state, {}) };
}

function runAdd(state: SessionState, intent: Intent, ctx: Ctx, forced?: Customer, create = false): TurnResult {
  const parsed: ParsedEntry[] = intent.entries ?? [];
  if (parsed.length === 0) return help(state);
  if (parsed.some((p) => !normKey(p.nameKey || p.name))) {
    return {
      ops: [],
      reply: { key: "ask_name" },
      state: withState(state, { pending: { intent, candidates: [], ask: "name" } }),
    };
  }
  const resolved: Customer[] = [];
  const fresh = new Map<string, string>();
  for (const p of parsed) {
    const key = normKey(p.nameKey || p.name);
    const r = resolve(state.entries, key, forced);
    if (r.kind === "many") return ask(state, intent, r.cs);
    if (r.kind === "none") fresh.set(key, p.name);
    resolved.push(r.kind === "one" ? r.c : { name: p.name, nameKey: key });
  }
  if (parsed.some((p) => !(p.amount > 0))) {
    const held = parsed.map((p, i) => ({ ...p, name: resolved[i].name, nameKey: resolved[i].nameKey }));
    return {
      ops: [],
      reply: { key: "ask_amount" },
      state: withState(state, { pending: { intent: { ...intent, entries: held }, candidates: [], ask: "amount" } }),
    };
  }
  if (fresh.size && !create) {
    // Held with the resolved names, so a "which Ramesh" answer is not lost while this waits.
    const held = parsed.map((p, i) => ({ ...p, name: resolved[i].name, nameKey: resolved[i].nameKey }));
    return {
      ops: [],
      reply: { key: "ask_new_customer", names: [...fresh.values()] },
      state: withState(state, { pending: { intent: { ...intent, entries: held }, candidates: fresh.size === 1 ? lookalikes(state.entries, [...fresh.keys()][0]) : [], ask: "new_customer" } }),
    };
  }
  const made: Entry[] = [];
  for (const [i, p] of parsed.entries()) {
    const who = resolved[i];
    made.push({
      id: ctx.newId(),
      name: who.name,
      nameKey: who.nameKey,
      amount: p.amount,
      direction: p.direction,
      date: (p.weekday && lastWeekday(ctx.today, p.weekday)) || dateFromOffset(ctx.today, p.dayOffset),
      at: ctx.now,
      ...(p.note ? { note: p.note } : {}),
    });
  }
  const entries = [...state.entries, ...made];
  const reply: Reply = {
    key: "added",
    items: made.map((e) => ({
      name: e.name,
      amount: e.amount,
      direction: e.direction,
      balance: balance(entries, e.nameKey),
    })),
  };
  const ops: Op[] = made.map((entry) => ({ op: "add", entry }));
  // "Sita ko 100 udhaar, parso degi": the entry and the promised day come from one sentence.
  const day = promiseDate(ctx.today, intent.due);
  const who = made[0].nameKey;
  // Before more goes out: how long the oldest unpaid part has waited.
  const was = made.length === 1 && made[0].direction === "credit" ? unpaid(state.entries.filter((e) => e.nameKey === who))[0] : undefined;
  const waited = was ? daysBetween(was.date, ctx.today) : 0;
  if (reply.key === "added" && waited >= WARN_DAYS) reply.waited = waited;
  const promised = day && made.every((e) => e.nameKey === who && e.direction === "credit") && balance(entries, who) > 0;
  return {
    ops,
    reply,
    state: { entries, lastIds: made.map((e) => e.id) },
    ...(promised ? { promise: { nameKey: who, date: day, on: ctx.today } } : {}),
  };
}

// The entry he means: the newest one that fits the person and amount he said, or the last one written if he said neither.
function target(state: SessionState, of: Intent["of"]): Entry | undefined {
  if (!of?.nameKey && !of?.amount) {
    const id = [...state.lastIds].reverse().find((i) => state.entries.some((e) => e.id === i));
    return state.entries.find((e) => e.id === id);
  }
  const who = of.nameKey ? new Set(matchCustomers(state.entries, of.nameKey).map((c) => c.nameKey)) : null;
  return state.entries
    .filter((e) => (!who || who.has(e.nameKey)) && (!of.amount || e.amount === of.amount))
    .sort((a, b) => (a.date + a.at < b.date + b.at ? 1 : -1))[0];
}

function runCorrect(state: SessionState, intent: Intent, ctx: Ctx, forced?: Customer): TurnResult {
  // Something not yet written is being asked about, so "nahi, sau" changes that, never an older entry.
  const held = state.pending?.intent;
  if (held?.kind === "add" && held.entries?.length === 1 && !intent.of?.nameKey) {
    const f = intent.fix ?? {};
    const e = { ...held.entries[0], ...(f.amount ? { amount: f.amount } : {}), ...(f.direction ? { direction: f.direction } : {}), ...(f.nameKey ? { name: f.name || f.nameKey, nameKey: f.nameKey } : {}) };
    return runAdd(withState(state, { pending: undefined }), { ...held, entries: [e] }, ctx);
  }
  const target_ = target(state, intent.of);
  const id = target_?.id ?? "";
  if (!target_) return { ops: [], reply: { key: "nothing_to_fix" }, state: withState(state, { pending: undefined }) };
  const fix = intent.fix ?? {};
  const patch: Partial<Entry> = {};
  if (fix.amount !== undefined) patch.amount = fix.amount;
  if (fix.direction !== undefined) patch.direction = fix.direction;
  if (fix.name || fix.nameKey) {
    // "galat, Ghanshyam tha": the entry moves to the Ghanshyam who is on file, not to a new customer spelled the same.
    const name = fix.name || fix.nameKey!;
    const r = resolve(state.entries, fix.nameKey || name, forced);
    if (r.kind === "many") return ask(state, { ...intent, of: { nameKey: target_.nameKey, amount: target_.amount } }, r.cs);
    patch.name = r.kind === "one" ? r.c.name : name;
    patch.nameKey = r.kind === "one" ? r.c.nameKey : normKey(fix.nameKey || name);
  }
  const updated: Entry = { ...target_, ...patch };
  const entries = state.entries.map((e) => (e.id === id ? updated : e));
  return {
    ops: [{ op: "update", id, patch }],
    reply: {
      key: "corrected",
      name: updated.name,
      amount: updated.amount,
      direction: updated.direction,
      balance: balance(entries, updated.nameKey),
    },
    state: withState(state, { entries, pending: undefined }),
  };
}

function runRemoveLast(state: SessionState, intent: Intent): TurnResult {
  // Something is still being asked: "hata do" drops that, never an older entry.
  if (state.pending) return { ops: [], reply: { key: "cancelled" }, state: withState(state, { pending: undefined }) };
  const gone = target(state, intent.of);
  const id = gone?.id;
  if (!id || !gone) {
    return { ops: [], reply: { key: "nothing_to_remove" }, state: withState(state, { pending: undefined }) };
  }
  return {
    ops: [{ op: "remove", id }],
    reply: { key: "removed", name: gone.name, amount: gone.amount, direction: gone.direction },
    state: withState(state, {
      entries: state.entries.filter((e) => e.id !== id),
      lastIds: state.lastIds.filter((i) => i !== id),
      pending: undefined,
    }),
  };
}

function runTotal(state: SessionState, intent: Intent, forced?: Customer): TurnResult {
  const spoken = intent.nameKey || intent.name || "";
  const key = normKey(spoken);
  if (!key) return help(state);
  const r = resolve(state.entries, key, forced);
  if (r.kind === "many") return ask(state, intent, r.cs);
  if (r.kind === "none") {
    return { ops: [], reply: { key: "unknown", name: intent.name || spoken }, state: withState(state, { pending: undefined }) };
  }
  return {
    ops: [],
    reply: { key: "total", name: r.c.name, balance: balance(state.entries, r.c.nameKey) },
    state: withState(state, { pending: undefined }),
  };
}

// Things said about one customer as a whole: paid it all, show me, new name, phone number.
function runCustomer(state: SessionState, intent: Intent, ctx: Ctx, forced?: Customer): TurnResult {
  const spoken = intent.nameKey || intent.name || "";
  if (!normKey(spoken)) return again(state);
  const r = resolve(state.entries, spoken, forced);
  if (r.kind === "many") return ask(state, intent, r.cs);
  const cleared = withState(state, { pending: undefined });
  const asked = intent.amount ?? 0;
  if (r.kind === "none" && intent.kind === "query_give") return { ops: [], reply: { key: "advice", name: intent.name || spoken, amount: asked, ...advise([], {}, ctx.today, "", asked) }, state: cleared };
  if (r.kind === "none") return { ops: [], reply: { key: "unknown", name: intent.name || spoken }, state: cleared };
  const { name, nameKey } = r.c;
  if (intent.kind === "query_give") return { ops: [], reply: { key: "advice", name, amount: asked, ...advise(state.entries, ctx.meta ?? {}, ctx.today, nameKey, asked) }, state: cleared, show: nameKey };
  const due = balance(state.entries, nameKey);
  if (intent.kind === "settle") {
    if (due <= 0) return { ops: [], reply: { key: "total", name, balance: due }, state: cleared };
    return runAdd(cleared, { kind: "add", entries: [{ name, nameKey, amount: Math.max(1, Math.round(due * (intent.part ?? 1))), direction: "payment", dayOffset: 0 }] }, ctx, r.c);
  }
  if (intent.kind === "remind") {
    if (due <= 0) return { ops: [], reply: { key: "total", name, balance: due }, state: cleared };
    return { ops: [], reply: { key: "done" }, app: { do: "remind", nameKey }, state: cleared };
  }
  if (intent.kind === "query_history") {
    const items = state.entries.filter((e) => e.nameKey === nameKey).sort((a, b) => (a.date + a.at < b.date + b.at ? 1 : -1)).slice(0, 3)
      .map((e) => ({ amount: e.amount, direction: e.direction }));
    return { ops: [], reply: { key: "history", name, balance: due, items }, state: cleared, show: nameKey };
  }
  if (intent.kind === "set_phone") {
    const digits = (intent.phone ?? "").replace(/^(91|0)(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(digits)) return again(state);
    return { ops: [], reply: { key: "renamed", name: `${name}, ${digits}` }, state: cleared, meta: { nameKey, patch: { phone: digits } } };
  }
  const to = (intent.to ?? "").trim();
  const toKey = normKey(to);
  // Two customers must not become one by a rename.
  if (!toKey || (toKey !== nameKey && customers(state.entries).some((c) => c.nameKey === toKey))) return again(state);
  const patch = { name: to, nameKey: toKey };
  const mine = state.entries.filter((e) => e.nameKey === nameKey);
  return {
    ops: mine.map((e) => ({ op: "update" as const, id: e.id, patch })),
    reply: { key: "renamed", name: to },
    state: { ...cleared, entries: state.entries.map((e) => (e.nameKey === nameKey ? { ...e, ...patch } : e)) },
    meta: { nameKey: toKey, patch: { from: nameKey } },
  };
}

const ASK_ALOUD = 3;
const WARN_DAYS = 45;

function runCollect(state: SessionState, ctx: Ctx): TurnResult {
  const items = collect(state.entries, ctx.meta ?? {}, ctx.today).ask.slice(0, ASK_ALOUD)
    .map((c) => ({ name: c.name, amount: c.balance, days: c.days, promised: c.why === "promise_due" }));
  return { ops: [], reply: { key: "collect", items }, state: withState(state, { pending: undefined }) };
}

function runNeed(state: SessionState, intent: Intent, ctx: Ctx): TurnResult {
  if (!intent.amount) return runCollect(state, ctx);
  const { pick, total, short } = reach(state.entries, ctx.meta ?? {}, ctx.today, intent.amount);
  const items = pick.map((c) => ({ name: c.name, amount: c.balance }));
  return { ops: [], reply: { key: "need", amount: intent.amount, total, short, items }, state: withState(state, { pending: undefined }) };
}

function runClose(state: SessionState, ctx: Ctx): TurnResult {
  const t = totals(state.entries, ctx.meta ?? {}, ctx.today);
  const first = collect(state.entries, ctx.meta ?? {}, dateFromOffset(ctx.today, 1)).ask[0]?.name;
  return { ops: [], reply: { key: "closed", given: t.given, got: t.got, due: t.due, first }, state: withState(state, { pending: undefined }) };
}

function runPromise(state: SessionState, intent: Intent, ctx: Ctx, forced?: Customer): TurnResult {
  const spoken = intent.nameKey || intent.name || "";
  const date = promiseDate(ctx.today, intent.due);
  if (!normKey(spoken) || !date) return again(state);
  const r = resolve(state.entries, spoken, forced);
  if (r.kind === "many") return ask(state, intent, r.cs);
  if (r.kind === "none") return { ops: [], reply: { key: "unknown", name: intent.name || spoken }, state: withState(state, { pending: undefined }) };
  const due = balance(state.entries, r.c.nameKey);
  const cleared = withState(state, { pending: undefined });
  if (due <= 0) return { ops: [], reply: { key: "total", name: r.c.name, balance: due }, state: cleared };
  return {
    ops: [],
    promise: { nameKey: r.c.nameKey, date, on: ctx.today },
    reply: { key: "promised", name: r.c.name, amount: due, days: daysBetween(ctx.today, date) },
    state: cleared,
  };
}

function tokenMatches(a: string, b: string): boolean {
  if (a === b) return true;
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  return s.length >= 4 && l.startsWith(s);
}

function pickCandidate(candidates: Customer[], spoken: string): Customer | null {
  const sp = normKey(spoken).split(" ").filter(Boolean);
  if (sp.length === 0) return null;
  const scored = candidates.map((c) => {
    const toks = c.nameKey.split(" ");
    return { c, score: sp.filter((s) => toks.some((t) => tokenMatches(s, t))).length };
  });
  const best = Math.max(...scored.map((x) => x.score));
  if (best === 0) return null;
  const top = scored.filter((x) => x.score === best);
  return top.length === 1 ? top[0].c : null;
}

// Words that answer a yes/no question, across the languages the page speaks. Matched on whole tokens.
const YES = new Set(
  ("haan han ha haa hanji haanji ji yes yeah yep yup ok okay sure theek thik sahi bilkul banao bana kar karo " +
    "हाँ हां हा हाँजी जी ठीक सही बिल्कुल बनाओ बना करो ಹೌದು ಹುದು ಸರಿ ಮಾಡಿ ஆம் ஆமாம் சரி అవును సరే അതെ ശരി हो হ্যাঁ হ্যা હા ਹਾਂ").split(" "),
);
const NO = new Set(
  ("nahi nahin na no nope mat nako rehne chhodo chodo cancel नहीं नही ना मत रहने छोड़ो नको ಇಲ್ಲ ಬೇಡ இல்லை வேண்டாம் " +
    "వద్దు కాదు ഇല്ല വേണ്ട না নেই ના ਨਹੀਂ").split(" "),
);

// true = yes, false = no, null = not a short yes/no answer (a longer sentence is a new instruction).
export function yesNo(text: string): boolean | null {
  const toks = normKey(text).split(" ").filter(Boolean);
  if (toks.length === 0 || toks.length > 3 || /\d/.test(text)) return null;
  const yes = toks.some((t) => YES.has(t));
  const no = toks.some((t) => NO.has(t));
  return yes === no ? null : yes;
}

// "New customer Ravi?" is answered in many ways: "haan naya grahak banao", "Ravi", "new customer Ravi", "add him". A visitor
// on 28 Dec 2026 was asked five times before one of them was understood. Anything with a no, an amount or somebody else in it is not a yes.
const NEW = new Set(
  ("naya nayi naye grahak customer new add him her them jodo jod do de dijiye please rakho likho likh hai ka ki ko " +
    "नया नयी नई नए ग्राहक कस्टमर जोड़ो जोड़ दो दे दीजिए रखो लिखो लिख है का की को एड ऐड हूँ हम्म नवीन नवा नवीन जोडा " +
    "కొత్త కస్టమర్ కస్టమర్ని యాడ్ చేయి చేయండి చేర్చు చేర్చండి ఆ హా ఊ పేరు " +
    "ಹೊಸ ಗ್ರಾಹಕ ಕಸ್ಟಮರ್ ಸೇರಿಸಿ ಸೇರಿಸು ಹಾ புதிய வாடிக்கையாளர் கஸ்டமர் சேர் சேர்க்கவும் ஆமா പുതിയ കസ്റ്റമർ ചേർക്കൂ " +
    "নতুন গ্রাহক কাস্টমার যোগ করুন করো નવો ગ્રાહક ઉમેરો ਨਵਾਂ ਗਾਹਕ ਜੋੜੋ ନୂଆ ଗ୍ରାହକ").split(" "),
);
function confirmsNew(text: string, pending: NonNullable<SessionState["pending"]>, entries: Entry[]): boolean {
  const toks = normKey(text).split(" ").filter(Boolean);
  if (!toks.length || toks.length > 8 || extractAmount(text) !== null || toks.some((t) => NO.has(t))) return false;
  const asked = (pending.intent.entries ?? []).flatMap((e) => normKey(`${e.name} ${e.nameKey}`).split(" ")).filter(Boolean);
  const rest = toks.filter((t) => !YES.has(t) && !NEW.has(t) && !asked.some((a) => tokenMatches(a, t)));
  if (rest.some((t) => matchCustomers(entries, t).length > 0)) return false; // "haan, Sita Devi": the entry is hers
  const plain = toks.some((t) => YES.has(t)) || toks.some((t) => asked.some((a) => tokenMatches(a, t)));
  return rest.length === 0 && (plain || toks.some((t) => NEW.has(t)));
}

// A short reply to a held question (new customer? how much?) is read here, without asking the LLM. null = not for us.
export function answerPending(state: SessionState, text: string, ctx: Ctx): TurnResult | null {
  const pending = state.pending;
  if (!pending?.ask) return null;
  const cleared = withState(state, { pending: undefined });
  if (pending.ask === "name") return yesNo(text) === false ? { ops: [], reply: { key: "cancelled" }, state: cleared } : null;
  if (pending.ask === "amount") {
    const heard = extractAmount(text);
    if (heard === null) return yesNo(text) === false ? { ops: [], reply: { key: "cancelled" }, state: cleared } : null;
    // One number fills the first entry still missing its amount; the next missing one is asked again.
    const entries = pending.intent.entries ?? [];
    const at = entries.findIndex((p) => !(p.amount > 0));
    const filled = entries.map((p, i) => (i === at ? { ...p, amount: heard } : p));
    return runAdd(cleared, { ...pending.intent, entries: filled }, ctx);
  }
  const said = yesNo(text) === false ? false : confirmsNew(text, pending, state.entries) ? true : null; // "haan, Sita" is not a yes to Ravi
  if (said === null) return null;
  if (!said) return { ops: [], reply: { key: "cancelled" }, state: cleared };
  return runAdd(cleared, pending.intent, ctx, undefined, true);
}

// While "which Ramesh?" is open, a turn that names one of the choices and holds no amount is the answer to it. The
// model sometimes reports it as a new entry or a correction instead, which would write the money twice.
export function asAnswer(state: SessionState, intent: Intent, text: string): Intent {
  const choices = state.pending?.candidates ?? [];
  if (!choices.length || !["add", "correct", "other"].includes(intent.kind) || extractAmount(text) !== null) return intent;
  const named = [intent, intent.fix, ...(intent.entries ?? [])].flatMap((x) => [x?.nameKey, x?.name]);
  const picks = named.flatMap((n) => pickCandidate(choices, n ?? "") ?? []);
  if (!picks.length || picks.some((p) => p.nameKey !== picks[0].nameKey)) return intent;
  return { kind: "clarify_answer", name: picks[0].name, nameKey: picks[0].nameKey };
}

export function applyIntent(state: SessionState, intent: Intent, ctx: Ctx): TurnResult {
  switch (intent.kind) {
    case "add": {
      // The same sentence said again while "new customer?" is open is a yes, not a second question.
      const held = state.pending?.ask === "new_customer" ? state.pending.intent.entries ?? [] : [], now = intent.entries ?? [];
      const again = held.length > 0 && held.length === now.length && held.every((h, i) => h.amount === now[i].amount && h.direction === now[i].direction && tokenMatches(normKey(h.nameKey).split(" ")[0], normKey(now[i].nameKey).split(" ")[0]));
      const r = again ? runAdd(withState(state, { pending: undefined }), state.pending!.intent, ctx, undefined, true) : runAdd(state, intent, ctx);
      return r.state.pending ? r : { ...r, state: { ...r.state, pending: undefined } };
    }
    case "correct":
      return runCorrect(state, intent, ctx);
    case "halve": {
      const last = state.lastIds.length ? target(state, undefined) : undefined; // only what was just written, never an old entry
      if (!last || last.amount < 2) return { ops: [], reply: { key: "nothing_to_fix" }, state: withState(state, {}) };
      return runCorrect(withState(state, { pending: undefined }), { kind: "correct", of: { nameKey: last.nameKey, amount: last.amount }, fix: { amount: Math.round(last.amount / 2) } }, ctx);
    }
    case "query_shop":
      return { ops: [], reply: { key: "shop", due: totals(state.entries, ctx.meta ?? {}, ctx.today).due }, state: withState(state, { pending: undefined }) };
    case "remove_last":
      return runRemoveLast(state, intent);
    case "settle":
    case "query_history":
    case "rename":
    case "set_phone":
    case "remind":
    case "query_give":
      return runCustomer(state, intent, ctx);
    case "query_need":
      return runNeed(state, intent, ctx);
    case "app":
      return { ops: [], reply: { key: intent.app?.do === "help" ? "can" : "done" }, app: intent.app, state: withState(state, {}) };
    case "query_total":
      return runTotal(state, intent);
    case "query_collect":
      return runCollect(state, ctx);
    case "close_day":
      return runClose(state, ctx);
    case "promise":
      return runPromise(state, intent, ctx);
    case "query_today": {
      if (intent.days) {
        const from = addDays(ctx.today, 1 - intent.days);
        const sum = (d: Entry["direction"]) => state.entries.reduce((s, e) => s + (e.direction === d && e.date >= from && e.date <= ctx.today ? e.amount : 0), 0);
        return { ops: [], reply: { key: "period", days: intent.days, given: sum("credit"), got: sum("payment") }, state: withState(state, { pending: undefined }) };
      }
      const { amount, count } = todayCredit(state.entries, ctx.today);
      return { ops: [], reply: { key: "today", amount, count }, state: withState(state, { pending: undefined }) };
    }
    case "clarify_answer": {
      const pending = state.pending;
      if (!pending) return help(state);
      if (pending.ask === "name") {
        const said = intent.name || intent.nameKey || "";
        const spokenKey = normKey(intent.nameKey || said);
        if (!spokenKey) return again(state);
        const entries = pending.intent.entries ?? [];
        const at = entries.findIndex((p) => !normKey(p.nameKey || p.name));
        const named = entries.map((p, i) => (i === at ? { ...p, name: said, nameKey: spokenKey } : p));
        return runAdd(withState(state, { pending: undefined }), { ...pending.intent, entries: named }, ctx);
      }
      const pick =
        pickCandidate(pending.candidates, intent.nameKey || "") ?? pickCandidate(pending.candidates, intent.name || "");
      if (!pick) return help(state);
      const cleared = withState(state, { pending: undefined });
      const p = pending.intent;
      // "New customer Rita?" answered with "Sita Devi": the entry was hers all along.
      if (pending.ask === "new_customer") {
        const known = (k: string) => matchCustomers(state.entries, k).length > 0;
        return runAdd(cleared, { ...p, entries: p.entries?.map((e) => (known(e.nameKey) ? e : { ...e, name: pick.name, nameKey: pick.nameKey })) }, ctx);
      }
      if (p.kind === "add") return runAdd(cleared, p, ctx, pick);
      if (p.kind === "query_total") return runTotal(cleared, p, pick);
      if (p.kind === "correct") return runCorrect(cleared, p, ctx, pick);
      if (p.kind === "promise") return runPromise(cleared, p, ctx, pick);
      if (["settle", "query_history", "rename", "set_phone", "remind", "query_give"].includes(p.kind)) return runCustomer(cleared, p, ctx, pick);
      return help(cleared);
    }
    default:
      return again(state);
  }
}
