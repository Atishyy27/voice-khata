// Live check of the app's own voice path: Mouth speaks a shop line, Ears hears it back, the parser reads it.
// Usage: npx tsx --env-file=.env.local scripts/sarvam-probe.ts
import { parseUtterance } from "../api/_lib/parse";
import { crossCheck } from "../api/_lib/session";
import { Ears, Mouth } from "../api/_lib/voice";

const CASES: { lang: string; line: string; amounts: number[] }[] = [
  { lang: "hi-IN", line: "रमेश का तीन सौ चालीस उधार लिखो", amounts: [340] },
  { lang: "hi-IN", line: "अनिल का पाँच सौ उधार, कल दो सौ दिया था", amounts: [500, 200] },
  { lang: "en-IN", line: "Write four hundred and thirty rupees credit for Ramesh", amounts: [430] },
  { lang: "kn-IN", line: "ರಮೇಶ್ ಅವರಿಗೆ ಮುನ್ನೂರ ನಲವತ್ತು ರೂಪಾಯಿ ಸಾಲ ಬರೆಯಿರಿ", amounts: [340] },
];
const customers = [{ name: "Ramesh", nameKey: "ramesh" }, { name: "Anil", nameKey: "anil" }];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function to16k(pcm: Buffer) {
  const samples = Math.floor(pcm.length / 2);
  const out = Buffer.alloc(Math.floor((samples * 2) / 3) * 2);
  for (let i = 0; i < out.length / 2; i++) out.writeInt16LE(pcm.readInt16LE(Math.min(samples - 1, Math.round(i * 1.5)) * 2), i * 2);
  return out;
}

async function main() {
  const mouth = new Mouth();
  await mouth.warm();
  let right = 0;
  for (const c of [...CASES, { lang: "hi-IN", line: "", amounts: [] }]) {
    let got: (t: string) => void = () => {};
    const ears = new Ears(c.lang, customers.map((x) => x.name), {
      onTranscript: (t) => got(t), onPartial: () => {}, onSpeechStart: () => {}, onError: (m) => console.log("ears:", m), onClose: () => {},
    });
    const chunks: Buffer[] = [];
    let first = 0;
    const t0 = Date.now();
    if (c.line) await mouth.speak(c.line, c.lang, (b) => { first ||= Date.now() - t0; chunks.push(b); });
    const pcm = c.line ? to16k(Buffer.concat(chunks)) : Buffer.alloc(32000);
    await ears.open();
    ears.start();
    for (let i = 0; i + 1024 <= pcm.length; i += 1024) { ears.send(pcm.subarray(i, i + 1024)); await wait(12); }
    const t1 = Date.now();
    const final = new Promise<string>((r) => { got = r; setTimeout(() => r("<no final>"), 2500); });
    ears.commit();
    const heard = await final;
    const sttMs = Date.now() - t1;
    ears.close();
    if (!c.line) {
      console.log(JSON.stringify({ silence: heard, ok: heard === "" }));
      continue;
    }
    const p = await parseUtterance(heard, { customers });
    const amounts = (crossCheck(p.intent, heard).entries ?? []).map((e) => e.amount);
    const ok = JSON.stringify(amounts) === JSON.stringify(c.amounts);
    right += ok ? 1 : 0;
    console.log(JSON.stringify({ lang: c.lang, heard, ok, amounts, names: p.intent.entries?.map((e) => e.nameKey), model: p.model, voiceMs: first, sttMs, parseMs: p.ms, ears: ears.provider, mouth: mouth.provider }));
  }
  console.log(`${right}/${CASES.length} spoken lines correct`);
  mouth.close();
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
