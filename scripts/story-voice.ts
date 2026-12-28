// Records the whole first minute (1-3 story, 4-7 the four acts, 8 the end) in Sarvam's voice: npx tsx --env-file=.env.local scripts/story-voice.ts (needs ffmpeg).
// No names or amounts that change: the figures on screen come from the sample shop.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { Mouth } from "../api/_lib/voice";
// The home page's reminder in 11 languages, the same words the app sends.
// @ts-ignore a plain page module, no types
import { LINES as REMIND } from "../public/reminders.mjs";
const LINES: Record<string, string[]> = {
  en: ["So many people owe this shop money. Guptaji remembers only three.", "All of it is out there, on slips of paper nobody reads.", "So now, he just says it. Come, be Guptaji for a minute.",
    "Mohan just took goods. Tap the line, or hold the ball and say it.", "Now Mohan wants five hundred more. Should you give it? Ask the khata first.", "You need cash today. Ask the khata whom to collect from.", "Asking for money is awkward. Let the khata do it for you.", "That was a whole day at the counter. Now hold the ball, and say anything you like."],
  hi: ["इतने सारे लोगों पर उधार है। गुप्ता जी को बस तीन याद हैं।", "बाकी पैसा बाहर पड़ा है, ऐसी पर्चियों पर जिन्हें कोई नहीं पढ़ता।", "अब गुप्ता जी बस बोल देते हैं। आइए, एक मिनट गुप्ता जी बनिए।",
    "मोहन अभी सामान ले गए। यह लाइन दबाइए, या गोला दबाकर बोलिए।", "अब मोहन पाँच सौ और माँग रहे हैं। दें या नहीं? पहले खाते से पूछिए।", "आज पैसे चाहिए। खाते से पूछिए, किससे माँगें।", "पैसे माँगना अटपटा लगता है। यह काम खाते पर छोड़ दीजिए।", "दुकान का पूरा दिन हो गया। अब गोला दबाइए, और जो मन करे बोलिए।"],
};
async function main() {
  mkdirSync("public/story", { recursive: true });
  const mouth = new Mouth();
  await mouth.warm();
  for (const [lang, lines] of Object.entries(LINES)) for (const [i, line] of lines.entries()) {
    const pcm: Buffer[] = [];
    await mouth.speak(line, lang + "-IN", (b) => pcm.push(b));
    const raw = Buffer.concat(pcm);
    if (mouth.provider !== "sarvam" || raw.length < 48000) throw new Error(`${lang}${i + 1}: ${mouth.provider}, ${raw.length} bytes`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "pipe:0", "-b:a", "64k", `public/story/${lang}${i + 1}.mp3`], { input: raw });
    console.log(lang + (i + 1), (raw.length / 48000).toFixed(1) + " s");
  }
  for (const [code, line] of Object.entries(REMIND as Record<string, string>)) {
    const pcm: Buffer[] = [];
    await mouth.speak(line, code, (b) => pcm.push(b));
    const raw = Buffer.concat(pcm);
    if (mouth.provider !== "sarvam" || raw.length < 48000) throw new Error(`${code}: ${mouth.provider}, ${raw.length} bytes`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "pipe:0", "-b:a", "64k", `public/story/ask-${code}.mp3`], { input: raw });
    console.log(code, (raw.length / 48000).toFixed(1) + " s");
  }
  mouth.close();
}
main().then(() => process.exit(0), (e) => { console.error(String(e)); process.exit(1); });
