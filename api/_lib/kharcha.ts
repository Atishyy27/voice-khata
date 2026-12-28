import { dateFromOffset } from "./ledger";
import { skeleton } from "./spoken";
import { consumed, friends, isBack, personKey } from "./paisa";
import type { Expense, KharchaIntent, KharchaItem, KharchaOp, KharchaReply } from "./types";

export const CATEGORIES = [
  "khana", "rashan", "doodh-sabzi", "ghar", "bijli-paani", "phone-recharge", "safar",
  "dawai", "padhai", "kapde", "tyohar", "udhaar-diya", "other",
] as const;

export interface KharchaState {
  expenses: Expense[];
  lastIds: string[];
}

export interface KharchaCtx {
  today: string;
  now: string;
  newId: () => string;
}

export interface KharchaResult {
  ops: KharchaOp[];
  reply: KharchaReply;
  state: KharchaState;
}

// What the shopkeeper's family actually spent: the other person's share of a split is not counted.
const mine = consumed;
const sumMine = (es: Expense[]) => es.reduce((s, e) => s + mine(e), 0);

function make(item: KharchaItem, ctx: KharchaCtx): Expense {
  return {
    id: ctx.newId(),
    book: "kharcha",
    item: item.item,
    category: item.category,
    amount: item.amount,
    date: dateFromOffset(ctx.today, item.dayOffset),
    at: ctx.now,
    ...(item.note ? { note: item.note } : {}),
    ...(item.split ? { split: { with: item.split.with, myShare: item.split.myShare } } : {}),
  };
}

function help(state: KharchaState): KharchaResult {
  return { ops: [], reply: { key: "kh_help" }, state };
}

function add(state: KharchaState, intent: KharchaIntent, ctx: KharchaCtx): KharchaResult {
  const items = intent.items ?? [];
  if (!items.length) return help(state);
  const made = items.map((it) => make(it, ctx));
  const expenses = [...state.expenses, ...made];
  return {
    ops: made.map((entry): KharchaOp => ({ op: "add", entry })),
    reply: {
      key: "kh_added",
      items: made.map((e) => ({
        item: e.item,
        amount: e.amount,
        ...(e.split ? { myShare: e.split.myShare, with: e.split.with } : {}),
      })),
      todayTotal: sumMine(expenses.filter((e) => e.date === ctx.today)),
    },
    state: { expenses, lastIds: made.map((e) => e.id) },
  };
}

// A friend paid back their part of a split: the debt goes down, and nothing is added to spending.
function settle(state: KharchaState, intent: KharchaIntent, ctx: KharchaCtx): KharchaResult {
  const it = intent.items?.[0];
  if (!it?.split) return help(state);
  const owedNow = friends(state.expenses).find((f) => f.key === personKey(it.split!.with))?.owes ?? 0;
  if (!it.amount) it.amount = owedNow; // "sab paise wapas": all of it
  if (!(it.amount > 0)) return { ops: [], reply: { key: "kh_owed", items: [] }, state };
  const known = friends(state.expenses).find((f) => f.key === personKey(it.split!.with));
  const entry: Expense = { ...make(it, ctx), category: "wapas", split: { with: known?.name ?? it.split.with, myShare: 0 } };
  const expenses = [...state.expenses, entry];
  const owes = friends(expenses).find((f) => f.key === personKey(entry.split!.with))?.owes ?? 0;
  return { ops: [{ op: "add", entry }], reply: { key: "kh_settled", name: entry.split!.with, amount: entry.amount, owes }, state: { expenses, lastIds: [entry.id] } };
}

// The entry he means: the newest one with that item, or the last one written if he named none.
function meant(state: KharchaState, item?: string): Expense | undefined {
  const words = (item ?? "").split(/\s+/).map(skeleton).filter((w) => w.length >= 1);
  if (!words.length) return state.expenses.find((e) => e.id === state.lastIds[state.lastIds.length - 1]) ?? state.expenses.at(-1);
  return [...state.expenses].sort((a, b) => (a.date + a.at < b.date + b.at ? 1 : -1)).find((e) => {
    const has = e.item.split(/\s+/).map(skeleton);
    return !isBack(e) && words.some((w) => has.includes(w));
  });
}

function remove(state: KharchaState, intent: KharchaIntent): KharchaResult {
  const gone = meant(state, intent.of);
  if (!gone) return { ops: [], reply: { key: "kh_nothing" }, state };
  return {
    ops: [{ op: "remove", id: gone.id }],
    reply: { key: "kh_removed", item: gone.item, amount: gone.amount },
    state: { expenses: state.expenses.filter((e) => e.id !== gone.id), lastIds: state.lastIds.filter((i) => i !== gone.id) },
  };
}

function correct(state: KharchaState, intent: KharchaIntent, ctx: KharchaCtx): KharchaResult {
  const named = intent.of || intent.fix?.item;
  const byName = named ? meant(state, named) : undefined;
  const target = byName ?? (intent.of ? undefined : meant({ ...state, expenses: state.expenses.filter((e) => state.lastIds.includes(e.id)) }));
  const id = target?.id ?? "";
  if (!target) return { ops: [], reply: { key: "kh_nothing" }, state };
  const fix = intent.fix ?? {};
  const patch: Partial<Expense> = {};
  if (fix.item && !byName) patch.item = fix.item;
  if (fix.category) patch.category = fix.category;
  if (fix.amount !== undefined) {
    patch.amount = fix.amount;
    // A split keeps its share of the bill when the total is corrected.
    if (target.split) {
      patch.split = { with: target.split.with, myShare: Math.round((target.split.myShare * fix.amount) / target.amount) };
    }
  }
  const updated: Expense = { ...target, ...patch };
  const expenses = state.expenses.map((e) => (e.id === id ? updated : e));
  return {
    ops: [{ op: "update", id, patch }],
    reply: {
      key: "kh_corrected",
      item: updated.item,
      amount: updated.amount,
      todayTotal: sumMine(expenses.filter((e) => e.date === ctx.today)),
    },
    state: { expenses, lastIds: state.lastIds },
  };
}

export function applyKharcha(state: KharchaState, intent: KharchaIntent, ctx: KharchaCtx): KharchaResult {
  const month = ctx.today.slice(0, 7);
  switch (intent.kind) {
    case "add":
      return add(state, intent, ctx);
    case "app":
    case "shop":
      return { ops: [], reply: { key: "kh_help" }, state }; // the session handles these before they get here
    case "remove":
      return remove(state, intent);
    case "settle":
      return settle(state, intent, ctx);
    case "query_owed":
      return { ops: [], reply: { key: "kh_owed", items: friends(state.expenses).filter((f) => f.owes > 0).slice(0, 3) }, state };
    case "correct":
      return correct(state, intent, ctx);
    case "query_today": {
      const today = state.expenses.filter((e) => e.date === ctx.today && !isBack(e));
      return { ops: [], reply: { key: "kh_today", amount: sumMine(today), count: today.length }, state };
    }
    case "query_month": {
      const monthly = state.expenses.filter((e) => e.date.startsWith(month) && !isBack(e));
      return { ops: [], reply: { key: "kh_month", amount: sumMine(monthly), count: monthly.length }, state };
    }
    case "query_category": {
      const category = intent.category ?? "other";
      const hits = state.expenses.filter((e) => e.date.startsWith(month) && e.category === category);
      return { ops: [], reply: { key: "kh_category", category, amount: sumMine(hits) }, state };
    }
    default:
      return help(state);
  }
}
