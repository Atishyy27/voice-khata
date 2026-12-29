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
