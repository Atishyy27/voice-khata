import type { Entry } from "../api/_lib/types";
import type { Meta } from "./book.mjs";
export const DEMO_SHOP: { name: string; upi: string; demo: boolean };
export function demoShop(today: string): { entries: Entry[]; meta: (Meta & { nameKey: string; lang: string })[] };
