import { matchCustomers, normKey } from "./ledger";
import { extractAmounts } from "./numbers";
import type { AppAct, Entry, Intent, ParsedEntry, SessionState } from "./types";

export { skeleton } from "./skeleton";
import { skeleton } from "./skeleton";

// The model may complete "Ramesh" to a full customer it was shown. If the rest of the name was not said and more
// than one customer fits what was said, use only the said part, so the ledger asks which one.
export function saidName(entries: Entry[], nameKey: string, text: string): string {
  const heard = skeleton(text.replace(/\s+/g, ""));
  // The other way round: the model gave only "Ramesh", but "रमेश शर्मा" was plainly said. One customer whose every name
  // was heard is the one he meant (seen on the fallback models, 29 Dec 2026).
  const fits = matchCustomers(entries, nameKey);
  if (fits.length > 1) {
    const full = fits.filter((c) => normKey(c.nameKey).split(" ").every((t) => { const k = skeleton(t); return k.length >= 2 && heard.includes(k); }));
    if (full.length === 1) return full[0].nameKey;
  }
  const tokens = normKey(nameKey).split(" ").filter(Boolean);
  const said = tokens.filter((t) => {
    const s = skeleton(t);
    return s.length < 2 || heard.includes(s);
  });
  if (!said.length || said.length === tokens.length) return nameKey;
  const key = said.join(" ");
  return matchCustomers(entries, key).length > 1 ? key : nameKey;
}

// k and g, t and d, p and b are written alike in some scripts and heard alike in many mouths.
const loose = (s: string) => skeleton(s).replace(/g/g, "k").replace(/d/g, "t").replace(/b/g, "p").replace(/j/g, "c").replace(/(.)\1+/g, "$1");

// "udhar wale bhaiya" names nobody. If no part of the name was said, the ledger asks whose it is.
export function heardAny(nameKey: string, text: string): boolean {
  if (/[^\u0000-\u024f\u0900-\u097f\u2000-\u20bf]/.test(text)) return true; // checked for Hindi, Marathi and Latin script only
  const heard = loose(text.replace(/\s+/g, ""));
  const parts = normKey(nameKey).split(" ").map(loose).filter((p) => p.length >= 2);
  return !parts.length || parts.some((p) => heard.includes(p));
}

export function onlySaidNames(entries: Entry[], intent: Intent, text: string, openKey = ""): Intent {
  const fix = <T extends { name?: string; nameKey?: string }>(x: T): T => {
    if (!x.nameKey) {
      const said = intent.kind === "add" && !(x.name ?? "") && intent.entries?.every((e) => !e.nameKey) ? plainlySaid(entries, text) : "";
      return said ? { ...x, name: said, nameKey: said } : x;
    }
    if (intent.kind === "add" && x.nameKey !== openKey && (!heardAny(x.nameKey, text) || (POINTING.test(normKey(x.nameKey)) && !matchCustomers(entries, x.nameKey).length))) {
      const said = intent.entries?.length === 1 ? plainlySaid(entries, text) : "";
      return { ...x, name: said, nameKey: said };
    }
    const key = saidName(entries, x.nameKey, text);
    return key === x.nameKey ? x : { ...x, name: key, nameKey: key };
  };
  if (intent.kind === "add") return { ...intent, entries: onePerAmount(intent.entries?.map(fix) ?? [], text) };
  if (["query_total", "promise", "settle", "query_history", "rename", "set_phone", "remind"].includes(intent.kind)) return fix(intent);
  return intent;
}

// For one spoken "Ramesh" the model sometimes lists every Ramesh it was shown. One amount said is one entry per name.
function onePerAmount(entries: ParsedEntry[], text: string): ParsedEntry[] {
  const heard = extractAmounts(text);
  if (entries.length < 2 || heard.length !== 1 || entries.some((e) => e.calc)) return entries;
  const out = new Map<string, ParsedEntry>();
  for (const e of entries) {
    const key = normKey(e.nameKey || e.name);
    if (!out.has(key)) out.set(key, { ...e, amount: heard[0] });
  }
  return [...out.values()];
}

// "udhar wale bhaiya", "वो लंबे वाले": pointing at someone, not naming them.
const POINTING = /^(udhar|idhar|woh|wo|vo|ye|yeh|us|is|wahi|vahi|उधर|इधर|वो|वह|ये|यह|उस|इस|वही)\s+(\S+\s+)*(wale|wala|wali|vale|vala|वाले|वाला|वाली)(\s|$)/;

// "undo", "hata do", "हटा दो" on its own needs no model.
const UNDO = /^(undo|cancel( karo)?|(ye |yeh |wo |last |aakhri wala |आखिरी वाला |ये |वो )?(hata|mita|हटा|मिटा) ?(do|दो|de|दे|o)?|हटाओ|मिटाओ|delete( it| karo| that)?|remove (it|that))$/;
export const isUndo = (text: string) => UNDO.test(normKey(text));

// "adha mera hai", "50-50 split": half of the entry just written was his own.
const HALF = /(^|\s)(aa?dha|half|50 ?50|fifty fifty|split|आधा|आधे)(\s|$)/;
const GAVE = /(^|\s)(diya|diye|di|dega|paid|gave|jama|chuk\S*|दिया|दिए|दी|देगा|जमा|चुका\S*)(\s|$)/;
export const isHalf = (text: string, entries: Entry[] = []) => HALF.test(normKey(text)) && !GAVE.test(normKey(text)) && !plainlySaid(entries, text) && !extractAmounts(text.replace(/50\s*[-/ ]\s*50/g, "")).length;

// The model sometimes leaves out a name that was plainly said: "Sunita ne", "रमेश को". Only a first name followed by
// such a word counts, so "Ramesh Gupta ko" is not taken for Ramesh.
const AFTER = new Set("ne ko ka ke ki se ji ने को का के की से जी".split(" "));
const COLLECT = /(kis|kin|kisse|kinse|किस|किन|किससे|किनसे)\s*(se|से)?\s.*(paise|paisa|पैसे|पैसा|lene|लेने|maang|mang|माँग|मांग)|who.*(collect|owes me|ask for money)/i;
const SHOP_WORDS = /(^|\s)(udhaa?r|jama|khata|khate|उधार|जमा|खाता|खाते|grahak|ग्राहक)(?=\s|$)/i;
// "Mohan ko 500 udhaar doon?" is a question. Whatever the model makes of it, nothing may be written.
const GIVE_Q = /(^|\s)(दूँ|दूं|दूॅं|दू|doon|doonn?|dun|dedun|dedu|de du|du)(\s+(kya|ya|क्या|या|ki|कि)(\s.*)?)?$|(should|can|shall) i (give|lend)|(ok|okay|safe) to (give|lend)|(dena chahiye|de sakt[aei]|देना चाहिए|दे सकत[ाेी])/i;
const REMIND = /(yaad|याद|remind)/i;
const NEEDS = /(chahiye|chahie|चाहिए|चाहिये|need|zaroorat|zarurat|ज़रूरत|जरूरत|కావాలి|ಬೇಕು|வேண்டும்|வேணும்|पाहिजे|हवेत|দরকার|লাগবে|જોઈએ|ਚਾਹੀਦੇ|വേണം|ଦରକାର)/i;
const WHOM = /(kis|kin|किस|किन)\s?(se|से|ko|को)|\b(whom?)\b|ఎవరి|ಯಾರ|யாரிட|யாரை|कोणा|কার|কাকে|કોની|કોને|ਕਿਸ|ആരോട്|କାହା/i;
const HELLO = /^(hello|hi|hey|namaste|namaskar|thanks?|thank you|shukriya|dhanyav?ad|हेलो|हैलो|नमस्ते|नमस्कार|धन्यवाद|शुक्रिया|హలో|నమస్తే|నమస్కారం|ధన్యవాదాలు|ಹಲೋ|ನಮಸ್ಕಾರ|ಧನ್ಯವಾದ(ಗಳು)?|ஹலோ|வணக்கம்|நன்றி|নমস্কার|ধন্যবাদ|હેલો|નમસ્તે|આભાર|ਸਤ ਸ੍ਰੀ ਅਕਾਲ|ਧੰਨਵਾਦ|ഹലോ|നമസ്കാരം|നന്ദി|ନମସ୍କାର|ଧନ୍ୟବାଦ)$/iu;
export const asksToGive = (text: string) => GIVE_Q.test(normKey(text)) && !REMIND.test(text);
export function asQuestion(entries: Entry[], intent: Intent, text: string, open?: { name: string; nameKey: string }): Intent {
  const said = Math.max(0, ...extractAmounts(text));
  if (asksToGive(text) && intent.kind !== "app") {
    const one = intent.entries?.[0], who = one?.nameKey ? one : intent.nameKey ? intent : open;
    return { kind: "query_give", name: who?.name ?? "", nameKey: who?.nameKey ?? "", amount: said || one?.amount || intent.amount || 0 };
  }
  if (intent.kind === "query_give") {
    const who = intent.nameKey ? intent : open;
    // "Mohan ko 100 diye maine udhaar" tells, it does not ask.
    if (said && who?.nameKey && /(^|\s)(diy[aei]|de diy[ae]|gave|दिया|दिए|दिये|दी)(\s|$)/i.test(text) && !/(kya|क्या|should|can i|\?)/i.test(text)) return { kind: "add", entries: [{ name: who.name ?? who.nameKey, nameKey: who.nameKey, amount: said, direction: "credit", dayOffset: 0 }] };
    return { ...intent, name: who?.name ?? "", nameKey: who?.nameKey ?? "", amount: said };
  }
  if (intent.kind === "query_need" || (NEEDS.test(text) && WHOM.test(text) && said >= 100 && ["add", "mine", "other", "query_collect"].includes(intent.kind))) return { kind: "query_need", amount: said };
  return intent;
}

// "Mohan ka paanch sau, na na, chaar sau likho": he corrected himself in one breath, so only the last amount counts. A tester
// said it in Gujarati on 28 Dec 2026 and "na na" was taken for a customer called Nana.
const NO_WORD = /^(na|naa|nahi|nahin|nai|no|nope|sorry|galat|arre|are|ना|नहीं|नही|नको|गलत|अरे|सॉरी|ના|નહીં|નહિ|અરે|না|নয়|ਨਹੀਂ|ਨਾ|இல்லை|இல்ல|కాదు|లేదు|వద్దు|ಅಲ್ಲ|ಇಲ್ಲ|ಬೇಡ|അല്ല|ഇല്ല|ନା|ନାହିଁ)$/iu;
const NO_TWICE = /^(nana|nahinahi|नाना|નાના|নানা|ਨਾਨਾ|ନାନା)$/iu;
const COIN = /^(rupaye|rupay|rupees?|rs|रुपये|रुपए|रुपया|રૂપિયા|টাকা|ਰੁਪਏ|ரூபாய்|రూపాయలు|ರೂಪಾಯಿ|രൂപ|ଟଙ୍କା)$/iu;
const AND = /^(aur|and|or|plus|और|तथा|आणि|અને|ને|এবং|আর|ਅਤੇ|ਤੇ|மற்றும்|மேலும்|మరియు|ಮತ್ತು|പിന്നെ|ଓ|ଏବଂ)$/iu;
// Round hundreds in scripts numbers.ts does not read. Used only to notice that the model kept the amount he took back.
const HUNDREDS: Record<string, number> = Object.fromEntries(([[100, "ನೂರು நூறு వంద સો একশো शंभर നൂറ് ਸੌ"], [200, "ಇನ್ನೂರು இருநூறு బస్సో બસો দুশো दोनशे ഇരുനൂറ്"], [300, "ಮುನ್ನೂರು முந்நூறு ત્રણસો তিনশো तीनशे മുന്നൂറ്"], [400, "ನಾನೂರು நானூறு ચારસો চারশো चारशे നാനൂറ്"], [500, "ಐನೂರು ஐநூறு પાંચસો পাঁচশো पाचशे അഞ്ഞൂറ്"], [600, "ಆರುನೂರು அறுநூறு છસો ছয়শো सहाशे അറുനൂറ്"], [700, "ಏಳುನೂರು எழுநூறு સાતસો সাতশো सातशे എഴുനൂറ്"], [800, "ಎಂಟುನೂರು எண்ணூறு આઠસો আটশো आठशे എണ്ണൂറ്"], [900, "ಒಂಬೈನೂರು தொள்ளாயிரம் નવસો নয়শো नऊशे തൊള്ളായിരം"]] as [number, string][]).flatMap(([n, w]) => w.split(" ").map((x) => [normKey(x), n])));
export function changedHisMind(raw: Intent, text: string, entries: Entry[] = []): Intent {
  if (raw.kind !== "add" && raw.kind !== "correct") return raw;
  const toks = normKey(text).split(" ").filter(Boolean);
  const isNo = (n: string) => { const k = normKey(n); return !!k && k.split(" ").every((w) => NO_WORD.test(w) || NO_TWICE.test(w)); };
  for (let i = 1; i < toks.length - 1; i++) {
    // "Nana" in one word is a name when he is a customer, or when "aur" comes before him.
    const oneWord = NO_TWICE.test(toks[i]) && !AND.test(toks[i - 1]) && !matchCustomers(entries, "nana").length;
    const twice = oneWord || (NO_WORD.test(toks[i]) && NO_WORD.test(toks[i + 1]));
    if (!NO_WORD.test(toks[i]) && !twice) continue;
    let to = i + 1;
    while (to < toks.length && NO_WORD.test(toks[to])) to++;
    const before = toks.slice(0, i), after = toks.slice(to), last = before.filter((t) => !COIN.test(t)).slice(-1).join(" ");
    const first = extractAmounts(before.join(" ")), now = extractAmounts(after.join(" "));
    // Number words we cannot read in this script: the model's reading of them is used instead.
    const blind = twice && !first.length && !now.length;
    // The old amount is readable and the new one is not: ask, rather than write the one he took back.
    if (twice && first.length && !now.length && raw.kind === "add" && raw.entries?.length === 1 && first.includes(raw.entries[0].amount)) return { ...raw, entries: [{ ...raw.entries[0], amount: 0, calc: undefined }] };
    // "500 diye, Raju ko nahi diya, Sita 400" is a list. A change of mind comes right after the amount, or says no twice.
    if (!blind && (!first.length || (!twice && !extractAmounts(last).length) || now.length !== 1 || !extractAmounts(after.slice(0, 5).join(" ")).length)) continue;
    if (raw.kind === "correct") {
      // "Mohan ka 200 nahi 20 tha" changes the old 200. With no such entry he is still saying a new one, and nothing old may move.
      const who = raw.of?.nameKey ? raw.of : raw.fix?.nameKey ? raw.fix : undefined, amount = now[0] ?? raw.fix?.amount, was = first[first.length - 1] ?? raw.of?.amount;
      if (!amount || !who?.nameKey || isNo(who.nameKey) || (was && entries.some((e) => e.amount === was && matchCustomers(entries, who.nameKey!).some((c) => c.nameKey === e.nameKey)))) return raw;
      return { kind: "add", entries: [{ name: who.name || who.nameKey, nameKey: who.nameKey, amount, direction: raw.fix?.direction ?? "credit", dayOffset: 0 }] };
    }
    const real = (raw.entries ?? []).filter((e) => normKey(e.nameKey || e.name) && !isNo(e.nameKey || e.name)), no = (raw.entries ?? []).find((e) => isNo(e.nameKey || e.name));
    const sum = /(\d+)\s*\+\s*(\d+)\s*$/.exec(real[0]?.calc ?? ""); // it once added the two: 500 + 400
    const amount = now[0] ?? no?.amount ?? (sum ? Number(sum[2]) : undefined) ?? (real.length > 1 && real.every((e) => e.nameKey === real[0].nameKey) ? real[real.length - 1].amount : undefined);
    const took = blind ? before.map((t) => HUNDREDS[t]).filter(Boolean).pop() : undefined;
    if (!amount && took && real.length === 1 && real[0].amount === took) return { ...raw, entries: [{ ...real[0], amount: 0, calc: undefined }] }; // asks how much
    const e = real.find((x) => x.amount === amount) ?? real[0];
    if (e && amount) return { ...raw, entries: [{ ...e, amount, calc: undefined }] };
  }
  return raw;
}

// Said on the "my money" page but plainly about the shop: a customer by name, udhaar or jama, whom to collect from.
export function aboutShop(entries: Entry[], text: string, friends: string[]): boolean {
  const words = normKey(text).split(" ").map(skeleton);
  if (friends.some((f) => words.includes(skeleton(f.split(" ")[0])))) return false;
  return asksToGive(text) || (NEEDS.test(text) && WHOM.test(text)) || SHOP_WORDS.test(text) || COLLECT.test(text) || plainlySaid(entries, text) !== "";
}

function plainlySaid(entries: Entry[], text: string): string {
  const words = normKey(text).split(" ");
  const hits = new Set<string>();
  for (const e of entries) {
    const first = e.nameKey.split(" ")[0], s = skeleton(first);
    if (s.length >= 2 && words.some((w, i) => skeleton(w) === s && AFTER.has(words[i + 1] ?? ""))) hits.add(first);
  }
  return hits.size === 1 ? [...hits][0] : "";
}

// Plain orders to the app, read without the model: "settings kholo", "dark mode band karo".
const OPEN = /(khol|open|dikha|show|jao|go to|le chalo|खोल|दिखा|जाओ|चलो)/i;
const PAGES: [NonNullable<AppAct["to"]>, RegExp][] = [
  ["settings", /setting|सेटिंग/i], ["reports", /report|रिपोर्ट/i], ["entries", /(all|sari|saari|सारी|सब) entr|(सारी|सब) एंट्री/i], ["customers", /customers|grahak|ग्राहक/i],
  ["money", /my money|mera (paisa|kharcha)|मेरा (पैसा|खर्चा|ख़र्चा)/i], ["today", /(aaj|today|home) ?(ka |wala )?page|होम/i],
];
const PREFS: [NonNullable<AppAct["what"]>, RegExp][] = [
  ["still", /vibrat|kampan|कंपन|वाइब्रेशन/i], ["dark", /dark ?mode|डार्क/i], ["hide", /(rakam|amounts?|paise|रकम|पैसे) ?(ko )?(chh?upa|hide|छिपा|छुपा)|hide (the )?amounts?/i], ["big", /bad[ea] aks[h]?ar|big text|bigger text|बड़े अक्षर/i], ["sound", /sounds? (on|off|band|chalu)/i],
];
const STOP = /(^|\s)(off|band|hatao|hata|normal|बंद|हटाओ|हटा)(\s|$)/i;
// "Screen Tamil mein karo": the screen's language, by voice. The speech language stays as it is.
const SCREEN = /(screen|स्क्रीन|likhawat|लिखावट)/i;
const SCREENS: [string, RegExp][] = [["ta", /tamil|तमिल|தமிழ்/i], ["te", /telugu|तेलुगु|తెలుగు/i], ["kn", /kannada|कन्नड़|कन्नड|ಕನ್ನಡ/i], ["ml", /malayalam|मलयालम|മലയാളം/i],
  ["mr", /marathi|मराठी/i], ["bn", /bangla|bengali|बांग्ला|बंगाली|বাংলা/i], ["gu", /gujarati|गुजराती|ગુજરાતી/i], ["pa", /punjabi|पंजाबी|ਪੰਜਾਬੀ/i], ["or", /odia|oriya|ओड़िया|ओडिया|ଓଡ଼ିଆ/i],
  ["ur", /urdu|उर्दू/i], ["as", /assamese|असमिया|অসমীয়া/i], ["ne", /nepali|नेपाली/i], ["en", /english|अंग्रेज़ी|अंग्रेजी/i], ["hi", /hindi|हिंदी|हिन्दी/i]];
export function appWords(text: string): AppAct | null {
  if (HELLO.test(normKey(text))) return { do: "help" }; // a greeting gets what it can do, not "say again"
  if (normKey(text).split(" ").length > 6 || extractAmounts(text).length) return null;
  const screen = SCREEN.test(text) ? SCREENS.find(([, re]) => re.test(text))?.[0] : undefined;
  if (screen) return { do: "screen", lang: screen };
  const what = PREFS.find(([, re]) => re.test(text))?.[0];
  // "still" is the no-vibration switch, so "vibration band" turns it on.
  if (what) return { do: "set", what, on: what === "still" ? STOP.test(text) : !STOP.test(text) };
  const to = OPEN.test(text) ? PAGES.find(([, re]) => re.test(text))?.[0] : undefined;
  return to ? { do: "go", to } : null;
}

// How many customers on file are named in the sentence. If the model wrote fewer, it dropped someone.
export function peopleNamed(entries: Entry[], text: string): number {
  const words = new Set(normKey(text).split(" ").map(skeleton));
  return new Set(entries.map((e) => e.nameKey.split(" ")[0]).filter((f) => skeleton(f).length >= 2 && words.has(skeleton(f)))).size;
}
export const leftSomeoneOut = (entries: Entry[], intent: Intent, text: string) =>
  intent.kind === "add" && extractAmounts(text).length > 1 && new Set((intent.entries ?? []).map((e) => normKey(e.nameKey).split(" ")[0])).size < peopleNamed(entries, text);

// While "how much?" waits for one customer, a sentence naming another is a new matter: its number is not the answer.
export function namesOther(state: SessionState, text: string): boolean {
  const mine = new Set((state.pending?.intent.entries ?? []).map((e) => e.nameKey));
  const words = normKey(text).split(" ").map(skeleton);
  const about = (key: string) => { const s = skeleton(key.split(" ")[0]); return s.length >= 2 && words.includes(s); };
  return state.entries.some((e) => !mine.has(e.nameKey) && about(e.nameKey)) && ![...mine].some(about);
}

const FILLER = new Set(
  ("ji wale wala wali vale vala ka ki ko ke se haan han the one bhai bhaiya " +
    "जी वाले वाला वाली का की को के से हाँ हां भाई भैया").split(" "),
);

// "Which Ramesh?" answered with just a name ("शर्मा जी वाले") needs no model. null = more was said, or it is unclear.
export function chosenCustomer(state: SessionState, text: string): Intent | null {
  const choices = state.pending?.candidates ?? [];
  if (!choices.length || extractAmounts(text).length) return null;
  const words = normKey(text).split(" ").filter((w) => w && !FILLER.has(w)).map(skeleton);
  const whole = skeleton(normKey(text).replace(/ /g, "")); // "दूध वाला" is one word in the khata
  const clear = words.length > 0 && words.every((w) => w.length >= 2);
  const fits = choices.filter((c) => {
    const name = c.nameKey.split(" ").map(skeleton);
    return name.some((t) => t.length >= 2 && t === whole) || (clear && words.every((w) => name.some((t) => t.startsWith(w))));
  });
  return fits.length === 1 ? { kind: "clarify_answer", name: fits[0].name, nameKey: fits[0].nameKey } : null;
}
