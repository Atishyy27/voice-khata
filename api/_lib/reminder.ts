// A polite payment reminder in the customer's own language. The shopkeeper hears it first and sends it himself.
// Fixed lines, not live translation: on 28 Dec 2026 a translated reminder kept the amount but turned
// "pay when convenient" into "please provide flexibility". The nine lines after English came from Sarvam's
// translation models and were checked by translating them back; native speakers have not reviewed them yet.
const LINES: Record<string, (name: string, amount: string) => string> = {
  "hi-IN": (n, a) => `नमस्ते ${n} जी। आपको दुकान के ${a} देने हैं। जब हो सके, दे दीजिएगा। धन्यवाद।`,
  "en-IN": (n, a) => `Hello ${n}. You have to pay ${a} to the shop. Please pay when you can. Thank you.`,
  "bn-IN": (n, a) => `নমস্কার ${n}। আপনাকে দোকানে ${a} দিতে হবে। অনুগ্রহ করে যখন পারছেন, তখন পরিশোধ করুন। ধন্যবাদ।`,
  "gu-IN": (n, a) => `નમસ્તે ${n}. તમારે દુકાનને ${a} ચૂકવવાના છે. જ્યારે તમે સમય કાઢી શકો ત્યારે આ પૈસા ચૂકવશો. આભાર.`,
  "kn-IN": (n, a) => `ನಮಸ್ಕಾರ ${n}. ನೀವು ಅಂಗಡಿಗೆ ${a} ಪಾವತಿಸಬೇಕು. ನಿಮಗೆ ಸಾಧ್ಯವಾದಾಗ ಈ ಹಣವನ್ನು ಪಾವತಿಸಿ. ಧನ್ಯವಾದಗಳು.`,
  "ml-IN": (n, a) => `ഹലോ ${n}. നിങ്ങൾ കടയിൽ ${a} കൊടുക്കണം. സൗകര്യമുള്ളപ്പോൾ ഈ പണം കൊടുക്കുക. നന്ദി.`,
  "mr-IN": (n, a) => `नमस्कार ${n}. तुम्हाला दुकानाला ${a} द्यायचे आहेत. कृपया जेव्हा तुम्हाला जमेल तेव्हा हे पैसे भरा. धन्यवाद.`,
  "or-IN": (n, a) => `ନମସ୍କାର ${n}। ଆପଣଙ୍କୁ ଦୋକାନକୁ ${a} ପ୍ରଦାନ କରିବାକୁ ପଡ଼ିବ। ଆପଣ ଯେତେବେଳେ ପାରିବେ, ଦୟାକରି ଏହି ଟଙ୍କା ପ୍ରଦାନ କରନ୍ତୁ। ଧନ୍ୟବାଦ।`,
  "pa-IN": (n, a) => `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${n} ਜੀ। ਤੁਹਾਨੂੰ ਦੁਕਾਨ ਨੂੰ ${a} ਦੇਣੇ ਹਨ। ਕਿਰਪਾ ਕਰਕੇ ਇਹ ਪੈਸੇ ਉਦੋਂ ਦਿਓ ਜਦੋਂ ਤੁਸੀਂ ਦੇ ਸਕਦੇ ਹੋ। ਧੰਨਵਾਦ।`,
  "ta-IN": (n, a) => `வணக்கம் ${n}. நீங்கள் கடைக்கு ${a} செலுத்த வேண்டும். உங்களால் முடிந்தபோது இந்த பணத்தை செலுத்துங்கள். நன்றி.`,
  "te-IN": (n, a) => `నమస్కారం ${n} గారు. మీరు దుకాణానికి ${a} చెల్లించాలి. వీలైనప్పుడు ఈ డబ్బు చెల్లించండి. ధన్యవాదాలు.`,
};

export const REMINDER_LANGS = Object.keys(LINES);

export function reminder(name: string, amount: number, lang: unknown): { text: string; lang: string } {
  const code = typeof lang === "string" && Object.hasOwn(LINES, lang) ? lang : "hi-IN";
  return { text: LINES[code](name, "₹" + amount.toLocaleString("en-IN")), lang: code };
}
