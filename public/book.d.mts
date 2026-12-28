import type { Entry } from "../api/_lib/types";
export interface Meta { asked?: string; asks?: string[]; promise?: { date: string; on: string; said?: string } }
export type MetaMap = Record<string, Meta>;
export interface Owing {
  key: string; name: string; balance: number; list: Entry[]; last: string; age: number; weight: number;
  open: { date: string; amount: number }[]; asked?: string; promise?: Meta["promise"];
}
export type Ranked = Owing & { why: "asked" | "promised" | "promise_due" | "old" | "early"; days: number };
export interface Totals { due: number; owing: number; given: number; got: number; givenCount: number; gotCount: number; monthGot: number; bands: number[] }
export interface Statement { v: 1; shop: string; upi: string; demo: number; name: string; on: string; before: number; rows: [string, number, string?][] }
export const ASK_AFTER_DAYS: number;
export const ASK_AGAIN_DAYS: number;
export const AGE_BANDS: number[];
export function daysBetween(from: string, to: string): number;
export function addDays(date: string, n: number): string;
export function unpaid(list: Entry[]): { date: string; amount: number }[];
export function customersOf(entries: Entry[], meta: MetaMap, today: string): Owing[];
export function collect(entries: Entry[], meta: MetaMap, today: string): { ask: Ranked[]; wait: Ranked[]; rest: Ranked[] };
export interface Advice { verdict: "give" | "less" | "collect" | "new"; why?: "late" | "old" | "never" | "full"; balance: number; days: number; back: number; room: number }
export const OLD_DAYS: number;
export function mostPaidBack(list: Entry[], days?: number): number;
export function advise(entries: Entry[], meta: MetaMap, today: string, key: string, amount: number): Advice;
export function reach(entries: Entry[], meta: MetaMap, today: string, need: number): { pick: Ranked[]; total: number; short: number };
export function totals(entries: Entry[], meta: MetaMap, today: string): Totals;
export function promiseDate(today: string, due?: { inDays?: number; weekday?: string; dayOfMonth?: number; months?: number }): string | null;
export function lastWeekday(today: string, weekday?: string): string | null;
export function validUpi(s: unknown): boolean;
export function statementOf(c: Owing, shop: { name?: string; upi?: string; demo?: boolean }, today: string): Statement;
export function packStatement(s: Statement): string;
export function readStatement(text: string): (Statement & { balance: number }) | null;
export function toCsv(entries: Entry[]): string;
export function readBackup(text: string): { entries: Entry[]; meta: (Meta & { nameKey: string })[] } | null;
export function flow(entries: Entry[], today: string, days: number): { date: string; given: number; got: number }[];
export function cameBack(entries: Entry[], meta: MetaMap, from: string): { key: string; name: string; amount: number; asked: string; paid: string }[];
export function running(list: Entry[]): { date: string; balance: number }[];
