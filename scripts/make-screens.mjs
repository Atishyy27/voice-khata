// Screen text in 21 more languages, machine-translated from English by Sarvam-Translate (sarvam-translate:v1).
// Lines go numbered, about 1,500 characters at a time; a line whose number or {placeholders} come back wrong stays in
// English. Writes public/screen/<lang>.json, which the page loads only when that language is picked.
// node scripts/make-screens.mjs [lang ...]   (reads SARVAM_API_KEY or SARVAM_API_KEYS from .env.local; never prints it)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const KEY = (env.match(/^SARVAM_API_KEY=(.+)$/m)?.[1] ?? env.match(/^SARVAM_API_KEYS=(.+)$/m)?.[1] ?? "").trim().replace(/^"|"$/g, "").split(",")[0];
if (!KEY) { console.error("FAIL: no Sarvam key in .env.local"); process.exit(1); }
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { TEXT } = await import("../public/i18n.js");
// Screen code -> Sarvam-Translate code. Bhojpuri and Tulu are not offered by the model.
export const SCREENS = { bn: "bn-IN", mr: "mr-IN", ta: "ta-IN", te: "te-IN", gu: "gu-IN", kn: "kn-IN", ml: "ml-IN", pa: "pa-IN", or: "od-IN", ur: "ur-IN", as: "as-IN", ne: "ne-IN", mai: "mai-IN", kok: "kok-IN", ks: "ks-IN", sat: "sat-IN", sd: "sd-IN", doi: "doi-IN", mni: "mni-IN", sa: "sa-IN", brx: "brx-IN" };
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCREENS);
const en = TEXT.en, keys = Object.keys(en).filter((k) => typeof en[k] === "string" && en[k].trim());
const marks = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(" ");
const pack = (list, max) => { const out = []; let cur = [], size = 0; for (const k of list) { if (cur.length && size + en[k].length > max) { out.push(cur); cur = []; size = 0; } cur.push(k); size += en[k].length + 8; } if (cur.length) out.push(cur); return out; };
mkdirSync(new URL("../public/screen/", import.meta.url), { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ask(part, lang) {
  const input = part.map((k, i) => `<${i + 1}> ${en[k]}`).join("\n");
  for (let tries = 0; tries < 3; tries++) {
    const r = await fetch("https://api.sarvam.ai/translate", { method: "POST", headers: { "api-subscription-key": KEY, "Content-Type": "application/json" }, body: JSON.stringify({ input, source_language_code: "en-IN", target_language_code: SCREENS[lang], model: "sarvam-translate:v1" }) });
    if (r.ok) { const text = (await r.json()).translated_text ?? ""; await sleep(1200); const got = new Map(); for (const m of text.matchAll(/<(\d+)>\s*([^\n]*?)\s*(?=\n\s*<\d+>|$)/gs)) got.set(Number(m[1]), m[2].trim()); return got; }
    await sleep(4000);
  }
  return new Map();
}
for (const lang of want) {
  const out = {};
  // Big batches first, then what came back wrong in batches of four lines.
  for (const [list, max] of [[keys, 600], [null, 160]]) {
    for (const part of pack(list ?? keys.filter((k) => !(k in out)), max)) {
      const got = await ask(part, lang);
      part.forEach((k, i) => { const v = got.get(i + 1); if (v && marks(v) === marks(en[k]) && !/<\d+>/.test(v)) out[k] = v; });
    }
  }
  writeFileSync(new URL(`../public/screen/${lang}.json`, import.meta.url), JSON.stringify(out));
  console.log(`${lang}: ${Object.keys(out).length} of ${keys.length} lines translated, the rest stay English`);
}
console.log("PASS");
