import type { Expense } from "../api/_lib/types";
export interface Friend { key: string; name: string; owes: number; last: string }
export function isBack(e: Expense): boolean;
export function consumed(e: Expense): number;
export function cashOut(e: Expense): number;
export function personKey(s: unknown): string;
export function friends(expenses: Expense[]): Friend[];
export function monthOf(expenses: Expense[], today: string): {
  spent: number; left: number; today: number; perDay: number; daysLeft: number; byMonthEnd: number | null;
  cats: { key: string; amount: number }[]; rows: Expense[];
};
