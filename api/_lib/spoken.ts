import { matchCustomers, normKey } from "./ledger";
import { extractAmounts } from "./numbers";
import type { Entry, Intent, ParsedEntry, SessionState } from "./types";

// Consonant skeletons, so "शर्मा", "ಶರ್ಮಾ" and "sharma" compare as the same sound. Vowels and aspiration are dropped:
// this only has to tell whether a word was said at all.
const DEVA: Record<string, string> = {
  क: "k", ख: "k", ग: "g", घ: "g", ङ: "n", च: "c", छ: "c", ज: "j", झ: "j", ञ: "n", ट: "t", ठ: "t", ड: "d", ढ: "d", ण: "n",
  त: "t", थ: "t", द: "d", ध: "d", न: "n", प: "p", फ: "p", ब: "b", भ: "b", म: "m", य: "y", र: "r", ल: "l", ळ: "l", व: "v",
  श: "s", ष: "s", स: "s", ह: "", "ं": "n",
};

export function skeleton(word: string): string {
  let out = "";
  for (const ch of word.normalize("NFD").toLowerCase()) {
    const code = ch.charCodeAt(0);
    // The major Indic blocks share one layout, 0x80 apart, so each letter folds onto its Devanagari twin.
    if (code >= 0x0900 && code < 0x0d80) out += DEVA[String.fromCharCode(0x0900 + ((code - 0x0900) % 0x80))] ?? "";
    else if (/[a-z]/.test(ch)) out += ({ w: "v", q: "k", z: "j", f: "p", x: "ks", h: "" } as Record<string, string>)[ch] ?? (/[aeiou]/.test(ch) ? "" : ch);
  }
  return out.replace(/(.)\1+/g, "$1");
}

// The model may complete "Ramesh" to a full customer it was shown. If the rest of the name was not said and more
// than one customer fits what was said, use only the said part, so the ledger asks which one.
export function saidName(entries: Entry[], nameKey: string, text: string): string {
  const heard = skeleton(text.replace(/\s+/g, ""));
  const tokens = normKey(nameKey).split(" ").filter(Boolean);
  const said = tokens.filter((t) => {
    const s = skeleton(t);
    return s.length < 2 || heard.includes(s);
  });
  if (!said.length || said.length === tokens.length) return nameKey;
  const key = said.join(" ");
  return matchCustomers(entries, key).length > 1 ? key : nameKey;
}

export function onlySaidNames(entries: Entry[], intent: Intent, text: string): Intent {
  const fix = <T extends { name?: string; nameKey?: string }>(x: T): T => {
    if (!x.nameKey) return x;
    const key = saidName(entries, x.nameKey, text);
    return key === x.nameKey ? x : { ...x, name: key, nameKey: key };
  };
  if (intent.kind === "add") return { ...intent, entries: onePerAmount(intent.entries?.map(fix) ?? [], text) };
  if (intent.kind === "query_total" || intent.kind === "promise") return fix(intent);
  return intent;
}

// For one spoken "Ramesh" the model sometimes lists every Ramesh it was shown. One amount said is one entry per name.
function onePerAmount(entries: ParsedEntry[], text: string): ParsedEntry[] {
  const heard = extractAmounts(text);
  if (entries.length < 2 || heard.length !== 1) return entries;
  const out = new Map<string, ParsedEntry>();
  for (const e of entries) {
    const key = normKey(e.nameKey || e.name);
    if (!out.has(key)) out.set(key, { ...e, amount: heard[0] });
  }
  return [...out.values()];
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
