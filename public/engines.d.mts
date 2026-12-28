import type { Entry } from "../api/_lib/types";
import type { Owing } from "./book.mjs";
export interface Coming { key: string; name: string; amount: number; by: string; why: "promise" | "habit"; usual?: number }
export interface Insight { id: string; at: number; key?: string; name?: string; amount?: number; [k: string]: unknown }
export function clearedIn(list: Entry[]): number[];
export function habit(list: Entry[]): number | null;
export function expected(people: Owing[], today: string, days: number): { total: number; rows: Coming[] };
export function insights(entries: Entry[], people: Owing[], today: string): Insight[];
