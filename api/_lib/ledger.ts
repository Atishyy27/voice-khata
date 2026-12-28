import { collect, daysBetween, promiseDate, totals, type MetaMap } from "../../public/book.mjs";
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

export function matchCustomers(entries: Entry[], nameKey: string): Customer[] {
  const key = stripHonorifics(normKey(nameKey));
  const all = customers(entries);
  if (!key) return [];
  const exact = all.find((c) => stripHonorifics(c.nameKey) === key);
  if (exact) return [exact];
  const first = firstToken(key);
  const sameFirst = all.filter((c) => firstToken(c.nameKey) === first);
  if (sameFirst.length) return sameFirst;
  if (first.length >= 4) return all.filter((c) => levenshtein(firstToken(c.nameKey), first) <= 1);
  return [];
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
      state: withState(state, { pending: { intent: { ...intent, entries: held }, candidates: [], ask: "new_customer" } }),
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
      date: dateFromOffset(ctx.today, p.dayOffset),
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
  const promised = day && made.every((e) => e.nameKey === who && e.direction === "credit") && balance(entries, who) > 0;
  return {
    ops,
    reply,
    state: { entries, lastIds: made.map((e) => e.id) },
    ...(promised ? { promise: { nameKey: who, date: day, on: ctx.today } } : {}),
  };
}

function runCorrect(state: SessionState, intent: Intent): TurnResult {
  const id = state.lastIds[state.lastIds.length - 1];
  const target = state.entries.find((e) => e.id === id);
  if (!target) return { ops: [], reply: { key: "nothing_to_fix" }, state: withState(state, { pending: undefined }) };
  const fix = intent.fix ?? {};
  const patch: Partial<Entry> = {};
  if (fix.amount !== undefined) patch.amount = fix.amount;
  if (fix.direction !== undefined) patch.direction = fix.direction;
  if (fix.name || fix.nameKey) {
    const name = fix.name || fix.nameKey!;
    patch.name = name;
    patch.nameKey = normKey(fix.nameKey || name);
  }
  const updated: Entry = { ...target, ...patch };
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

function runRemoveLast(state: SessionState): TurnResult {
  const id = [...state.lastIds].reverse().find((i) => state.entries.some((e) => e.id === i));
  const target = state.entries.find((e) => e.id === id);
  if (!id || !target) {
    return { ops: [], reply: { key: "nothing_to_remove" }, state: withState(state, { pending: undefined }) };
  }
  return {
    ops: [{ op: "remove", id }],
    reply: { key: "removed", name: target.name, amount: target.amount, direction: target.direction },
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

const ASK_ALOUD = 3;

function runCollect(state: SessionState, ctx: Ctx): TurnResult {
  const items = collect(state.entries, ctx.meta ?? {}, ctx.today).ask.slice(0, ASK_ALOUD)
    .map((c) => ({ name: c.name, amount: c.balance, days: c.days, promised: c.why === "promise_due" }));
  return { ops: [], reply: { key: "collect", items }, state: withState(state, { pending: undefined }) };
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
  const said = yesNo(text);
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
      const r = runAdd(state, intent, ctx);
      return r.state.pending ? r : { ...r, state: { ...r.state, pending: undefined } };
    }
    case "correct":
      return runCorrect(state, intent);
    case "remove_last":
      return runRemoveLast(state);
    case "query_total":
      return runTotal(state, intent);
    case "query_collect":
      return runCollect(state, ctx);
    case "close_day":
      return runClose(state, ctx);
    case "promise":
      return runPromise(state, intent, ctx);
    case "query_today": {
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
      if (p.kind === "add") return runAdd(cleared, p, ctx, pick);
      if (p.kind === "query_total") return runTotal(cleared, p, pick);
      if (p.kind === "promise") return runPromise(cleared, p, ctx, pick);
      return help(cleared);
    }
    default:
      return again(state);
  }
}
