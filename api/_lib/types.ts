export type Direction = "credit" | "payment"; // credit = udhaar given to customer, payment = customer paid (jama)

export interface Entry {
  id: string;
  name: string; // "" = not said yet: the ledger asks whose entry it is
  nameKey: string;
  amount: number;
  direction: Direction;
  date: string; // YYYY-MM-DD
  at: string; // ISO
  note?: string;
  said?: string; // the exact words that made this entry, kept to settle a dispute
  book?: "khata";
}

export interface Split {
  with: string;
  myShare: number;
}

export interface Expense {
  id: string;
  book: "kharcha";
  item: string;
  category: string;
  amount: number;
  date: string; // YYYY-MM-DD
  at: string; // ISO
  note?: string;
  split?: Split;
}

export type KharchaKind = "shop" | "app" | "add" | "correct" | "remove" | "settle" | "query_owed" | "query_today" | "query_month" | "query_category" | "other";

export interface KharchaItem {
  item: string;
  amount: number;
  category: string;
  dayOffset: number;
  note?: string;
  split?: Split;
  calc?: string;
}

export interface KharchaIntent {
  kind: KharchaKind;
  items?: KharchaItem[];
  fix?: { item?: string; amount?: number; category?: string };
  of?: string; // the item meant, when he says it
  app?: AppAct;
  category?: string;
}

export type KharchaOp = { op: "add"; entry: Expense } | { op: "update"; id: string; patch: Partial<Expense> } | { op: "remove"; id: string };

export type KharchaReply =
  | { key: "kh_added"; items: { item: string; amount: number; myShare?: number; with?: string }[]; todayTotal: number }
  | { key: "kh_corrected"; item: string; amount: number; todayTotal: number }
  | { key: "kh_today"; amount: number; count: number }
  | { key: "kh_month"; amount: number; count: number }
  | { key: "kh_category"; category: string; amount: number }
  | { key: "kh_settled"; name: string; amount: number; owes: number }
  | { key: "kh_owed"; items: { name: string; owes: number }[] }
  | { key: "kh_removed"; item: string; amount: number }
  | { key: "kh_nothing" }
  | { key: "kh_help" };

export interface ParsedEntry {
  name: string;
  nameKey: string;
  amount: number; // 0 = not said yet: the ledger asks for it instead of writing
  direction: Direction;
  dayOffset: number; // 0 today, -1 kal (yesterday), -2 parso
  weekday?: string; // "pichle somvar": the last such day
  note?: string;
  calc?: string; // "2*45": how the amount is made up, worked out by our code
}

export type IntentKind = "add" | "correct" | "remove_last" | "query_total" | "query_today" | "query_collect" | "query_give" | "query_need" | "close_day" | "promise" | "settle" | "query_history" | "rename" | "set_phone" | "query_shop" | "halve" | "remind" | "app" | "mine" | "clarify_answer" | "other";

export interface Intent {
  kind: IntentKind;
  entries?: ParsedEntry[];
  fix?: { amount?: number; name?: string; nameKey?: string; direction?: Direction };
  name?: string;
  nameKey?: string;
  due?: { inDays?: number; weekday?: string; dayOfMonth?: number; months?: number }; // promise: the day the customer said
  of?: { name?: string; nameKey?: string; amount?: number }; // correct, remove: which entry, when he says
  amount?: number; // query_give: the udhaar he is thinking of; query_need: the cash he needs
  part?: number; // settle: 0.5 when half was paid
  days?: number; // query_today over the last few days
  to?: string; // rename
  phone?: string;
  app?: AppAct;
}

// Things the assistant does to the app itself, from any page.
export interface AppAct {
  do: "go" | "set" | "scan" | "export" | "language" | "screen" | "remind" | "help";
  to?: "today" | "customers" | "entries" | "reports" | "money" | "settings";
  what?: "dark" | "hide" | "big" | "sound" | "still";
  on?: boolean;
  lang?: string;
  nameKey?: string;
}

export interface Customer {
  nameKey: string;
  name: string;
}

export type Op = { op: "add"; entry: Entry } | { op: "update"; id: string; patch: Partial<Entry> } | { op: "remove"; id: string };

// Money collection: whom to ask, a promise to pay, the end of the day.
export interface PromiseNote {
  nameKey: string;
  date: string;
  on: string;
}
export type CollectReply =
  | { key: "collect"; items: { name: string; amount: number; days: number; promised: boolean }[] }
  | { key: "advice"; name: string; verdict: "give" | "less" | "collect" | "new"; why?: "late" | "old" | "never" | "full"; amount: number; room: number; balance: number; days: number; back: number }
  | { key: "need"; amount: number; total: number; short: number; items: { name: string; amount: number }[] }
  | { key: "promised"; name: string; amount: number; days: number }
  | { key: "history"; name: string; balance: number; items: { amount: number; direction: Direction }[] }
  | { key: "period"; days: number; given: number; got: number }
  | { key: "renamed"; name: string }
  | { key: "shop"; due: number }
  | { key: "done" }
  | { key: "can" }
  | { key: "closed"; given: number; got: number; due: number; first?: string };

export interface Pending {
  intent: Intent;
  candidates: Customer[];
  // Absent means "which customer?" (candidates). new_customer: held until a yes or no. amount: held until a number is said. name: held until a customer is named.
  ask?: "new_customer" | "amount" | "name";
}

export interface SessionState {
  entries: Entry[];
  lastIds: string[];
  pending?: Pending;
}

export type Reply =
  | CollectReply
  | { key: "added"; items: { name: string; amount: number; direction: Direction; balance: number }[]; waited?: number }
  | { key: "corrected"; name: string; amount: number; direction: Direction; balance: number }
  | { key: "total"; name: string; balance: number }
  | { key: "today"; amount: number; count: number }
  | { key: "which"; names: string[] }
  | { key: "ask_new_customer"; names: string[] }
  | { key: "cancelled" }
  | { key: "ask_amount" }
  | { key: "ask_name" }
  | { key: "again" }
  | { key: "unknown"; name: string }
  | { key: "nothing_to_fix" }
  | { key: "removed"; name: string; amount: number; direction: Direction }
  | { key: "nothing_to_remove" }
  | { key: "help" };

export interface TurnResult {
  ops: Op[];
  reply: Reply;
  state: SessionState;
  promise?: PromiseNote;
  app?: AppAct;
  show?: string; // open this customer on the page
  meta?: { nameKey: string; patch: Record<string, string> };
}
