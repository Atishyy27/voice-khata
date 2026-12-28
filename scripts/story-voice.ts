// Records the opening story in Sarvam's voice: npx tsx --env-file=.env.local scripts/story-voice.ts (needs ffmpeg).
// No names or amounts that change: the figures on screen come from the sample shop.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { Mouth } from "../api/_lib/voice";
const LINES: Record<string, string[]> = {
  en: ["So many people owe this shop money. Guptaji remembers only three.", "All of it is out there, on slips of paper nobody reads.", "So now, he just says it. Come, be Guptaji for a minute."],
  hi: ["इतने सारे लोगों पर उधार है। गुप्ता जी को बस तीन याद हैं।", "बाकी पैसा बाहर पड़ा है, ऐसी पर्चियों पर जिन्हें कोई नहीं पढ़ता।", "अब गुप्ता जी बस बोल देते हैं। आइए, एक मिनट गुप्ता जी बनिए।"],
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
  mouth.close();
}
main().then(() => process.exit(0), (e) => { console.error(String(e)); process.exit(1); });
