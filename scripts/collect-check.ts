// Does the model read the collection sentences right? npx tsx --env-file=.env.local scripts/collect-check.ts
import { parseUtterance } from "../api/_lib/parse";
const customers = [["Mohan Verma", "mohan verma"], ["Anil Yadav", "anil yadav"], ["Sita Devi", "sita devi"], ["Ramesh Sharma", "ramesh sharma"]].map(([name, nameKey]) => ({ name, nameKey }));
const CASES: [string, string, object?][] = [
  ["आज किस से पैसे माँगूँ?", "query_collect"], ["kisko yaad dilana hai aaj", "query_collect"], ["Who should I collect money from?", "query_collect"],
  ["ಇವತ್ತು ಯಾರ ಹತ್ರ ದುಡ್ಡು ಕೇಳಬೇಕು?", "query_collect"], ["दुकान बंद कर रहा हूँ, आज का हिसाब बताओ", "close_day"], ["close the shop for today", "close_day"],
  ["अनिल ने कहा शुक्रवार को देगा", "promise", { weekday: "friday" }], ["Sita parso degi bola", "promise", { inDays: 2 }], ["Mohan will pay in ten days", "promise", { inDays: 10 }],
  ["मोहन कल पैसे देगा", "promise", { inDays: 1 }], ["मोहन कल दो सौ दे गया", "add"], ["मोहन ने पाँच सौ दिए", "add"], ["अनिल का टोटल कितना है", "query_total"],
  ["आज कितना उधार गया", "query_today"], ["सीता को सौ का उधार, परसों देगी", "add", { inDays: 2 }], ["रमेश शर्मा तीन सौ का सामान ले गया, सोमवार को देगा", "add", { weekday: "monday" }], ["नहीं, चार सौ तीस", "correct"],
];
async function main() {
  const rows = await Promise.all(CASES.map(async ([text, kind, due]) => {
    const { intent, model } = await parseUtterance(text, { customers });
    const ok = intent.kind === kind && (!due || JSON.stringify(intent.due) === JSON.stringify(due));
    return { ok, text, got: ok ? undefined : intent, model };
  }));
  for (const r of rows) console.log(JSON.stringify(r));
  console.log(`${rows.filter((r) => r.ok).length}/${rows.length} read right`);
}
void main();
