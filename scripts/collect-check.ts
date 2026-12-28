// Does the model read the collection sentences right? npx tsx --env-file=.env.local scripts/collect-check.ts
import { parseKharcha, parseUtterance } from "../api/_lib/parse";
const customers = [["Mohan Verma", "mohan verma"], ["Anil Yadav", "anil yadav"], ["Sita Devi", "sita devi"], ["Ramesh Sharma", "ramesh sharma"]].map(([name, nameKey]) => ({ name, nameKey }));
const CASES: [string, string, object?][] = [
  ["आज किस से पैसे माँगूँ?", "query_collect"], ["kisko yaad dilana hai aaj", "query_collect"], ["Who should I collect money from?", "query_collect"],
  ["ಇವತ್ತು ಯಾರ ಹತ್ರ ದುಡ್ಡು ಕೇಳಬೇಕು?", "query_collect"], ["दुकान बंद कर रहा हूँ, आज का हिसाब बताओ", "close_day"], ["close the shop for today", "close_day"],
  ["अनिल ने कहा शुक्रवार को देगा", "promise", { weekday: "friday" }], ["Sita parso degi bola", "promise", { inDays: 2 }], ["Mohan will pay in ten days", "promise", { inDays: 10 }],
  ["मोहन कल पैसे देगा", "promise", { inDays: 1 }], ["मोहन कल दो सौ दे गया", "add"], ["मोहन ने पाँच सौ दिए", "add"], ["अनिल का टोटल कितना है", "query_total"],
  ["आज कितना उधार गया", "query_today"], ["सीता को सौ का उधार, परसों देगी", "add", { inDays: 2 }], ["रमेश शर्मा तीन सौ का सामान ले गया, सोमवार को देगा", "add", { weekday: "monday" }], ["नहीं, चार सौ तीस", "correct"],
];
// The khata of Mohan is open on the page: "iske khate mein" is Mohan, a spoken name still wins, no amount means ask.
const OPEN: [string, string, number][] = [
  ["इसके खाते में दो सौ का आटा जोड़ दो", "mohan verma", 200], ["uske khate mein atta jod do", "mohan verma", 0], ["आटा 340 जोड़ दो", "mohan verma", 340],
  ["सीता के खाते में सौ की चीनी जोड़ दो", "sita", 100], ["add 50 rupees of milk to this customer", "mohan verma", 50], ["रमेश के खाते में आटा जोड़ दो", "ramesh", 0],
];
const PAISA: [string, string, number?][] = [
  ["चाय 20, ऑटो 50, सब्ज़ी 120", "add", 3], ["Rahul ke saath dinner 1200, aadha mera", "add", 1], ["Rahul ne 600 wapas diye", "settle", 1],
  ["कौन कौन पैसे देगा मुझे", "query_owed"], ["इस महीने कितना खर्च हुआ", "query_month"], ["खाने पे कितना गया", "query_category"], ["petrol 500 dalwaya", "add", 1],
];
async function main() {
  const rows = await Promise.all(CASES.map(async ([text, kind, due]) => {
    const { intent, model } = await parseUtterance(text, { customers });
    const ok = intent.kind === kind && (!due || JSON.stringify(intent.due) === JSON.stringify(due));
    return { ok, text, got: ok ? undefined : intent, model };
  }));
  rows.push(...await Promise.all(OPEN.map(async ([text, who, amount]) => {
    const { intent, model } = await parseUtterance(text, { customers, open: customers[0] });
    const e = intent.entries?.[0];
    const ok = intent.kind === "add" && intent.entries!.length === 1 && e!.nameKey.startsWith(who) && e!.amount === amount && e!.direction === "credit";
    return { ok, text, got: ok ? undefined : intent, model };
  })));
  rows.push(...await Promise.all(PAISA.map(async ([text, kind, count]) => {
    const { intent, model } = await parseKharcha(text);
    const ok = intent.kind === kind && (count === undefined || intent.items?.length === count);
    return { ok, text, got: ok ? undefined : (intent as never), model };
  })));
  for (const r of rows) console.log(JSON.stringify(r));
  console.log(`${rows.filter((r) => r.ok).length}/${rows.length} read right`);
}
void main();
