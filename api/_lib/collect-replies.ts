import type { CollectReply, KharchaReply } from "./types";

// Lines for collecting money. Hindi and English were written by hand; the other nine have not been reviewed by
// native speakers. A language without its own lines here uses Hindi.
interface Lines {
  head: string; // before the list of whom to ask
  old: string;
  late: string; // the promised day has come
  none: string;
  promise: string;
  when: [today: string, tomorrow: string, later: string];
  close: string;
  period: string;
  done: string;
  waited: string;
  first: string;
}

const LINES: Record<string, Lines> = {
  "hi-IN": {
    head: "आज इनसे पैसे माँगिए।", old: "{name}, {amt}, {n} दिन पुराना।", late: "{name}, {amt}, देने का वादा था।", none: "आज किसी से माँगने की ज़रूरत नहीं।",
    promise: "लिख लिया। {name} {when} {amt} देंगे।", when: ["आज", "कल", "{n} दिन में"],
    period: "पिछले {n} दिन में {given} उधार गया, {got} वापस आया।",
    done: "हो गया।", waited: "ध्यान दें, इनका पुराना उधार {n} दिन से बाकी है।",
    close: "आज {given} उधार गया, {got} वापस आया। कुल बाकी {due}।", first: "कल सबसे पहले {name} से माँगिए।",
  },
  "en-IN": {
    head: "Ask these people today.", old: "{name}, {amt}, {n} days old.", late: "{name}, {amt}, promised by now.", none: "Nobody needs asking today.",
    promise: "Noted. {name} will pay {amt} {when}.", when: ["today", "tomorrow", "in {n} days"],
    period: "In the last {n} days, {given} went out as udhaar and {got} came back.",
    done: "Done.", waited: "Note: their old udhaar has been unpaid for {n} days.",
    close: "Today {given} went out as udhaar and {got} came back. Total due {due}.", first: "Tomorrow, ask {name} first.",
  },
  "mr-IN": {
    head: "आज यांच्याकडे पैसे मागा.", old: "{name}, {amt}, {n} दिवस जुने.", late: "{name}, {amt}, देण्याचे वचन होते.", none: "आज कोणाकडेही मागायची गरज नाही.",
    promise: "लिहून घेतले. {name} {when} {amt} देतील.", when: ["आज", "उद्या", "{n} दिवसांत"],
    period: "मागच्या {n} दिवसांत {given} उधार गेले, {got} परत आले.",
    done: "झाले.", waited: "लक्ष द्या, यांची जुनी उधारी {n} दिवसांपासून बाकी आहे.",
    close: "आज {given} उधार गेले, {got} परत आले. एकूण बाकी {due}.", first: "उद्या आधी {name} यांच्याकडे मागा.",
  },
  "gu-IN": {
    head: "આજે આમની પાસે પૈસા માંગો.", old: "{name}, {amt}, {n} દિવસ જૂનું.", late: "{name}, {amt}, આપવાનું વચન હતું.", none: "આજે કોઈની પાસે માંગવાની જરૂર નથી.",
    promise: "લખી લીધું. {name} {when} {amt} આપશે.", when: ["આજે", "કાલે", "{n} દિવસમાં"],
    period: "છેલ્લા {n} દિવસમાં {given} ઉધાર ગયું, {got} પાછું આવ્યું.",
    done: "થઈ ગયું.", waited: "ધ્યાન આપો, એમનું જૂનું ઉધાર {n} દિવસથી બાકી છે.",
    close: "આજે {given} ઉધાર ગયું, {got} પાછું આવ્યું. કુલ બાકી {due}.", first: "કાલે સૌથી પહેલાં {name} પાસે માંગો.",
  },
  "bn-IN": {
    head: "আজ এঁদের কাছে টাকা চান।", old: "{name}, {amt}, {n} দিনের পুরনো।", late: "{name}, {amt}, দেওয়ার কথা ছিল।", none: "আজ কারও কাছে চাওয়ার দরকার নেই।",
    promise: "লিখে নিলাম। {name} {when} {amt} দেবেন।", when: ["আজ", "আগামীকাল", "{n} দিনের মধ্যে"],
    period: "গত {n} দিনে {given} ধার গেছে, {got} ফেরত এসেছে।",
    done: "হয়ে গেছে।", waited: "খেয়াল রাখুন, এঁর পুরনো ধার {n} দিন ধরে বাকি।",
    close: "আজ {given} ধার গেছে, {got} ফেরত এসেছে। মোট বাকি {due}।", first: "কাল প্রথমে {name}-এর কাছে চান।",
  },
  "pa-IN": {
    head: "ਅੱਜ ਇਨ੍ਹਾਂ ਤੋਂ ਪੈਸੇ ਮੰਗੋ।", old: "{name}, {amt}, {n} ਦਿਨ ਪੁਰਾਣਾ।", late: "{name}, {amt}, ਦੇਣ ਦਾ ਵਾਅਦਾ ਸੀ।", none: "ਅੱਜ ਕਿਸੇ ਤੋਂ ਮੰਗਣ ਦੀ ਲੋੜ ਨਹੀਂ।",
    promise: "ਲਿਖ ਲਿਆ। {name} {when} {amt} ਦੇਣਗੇ।", when: ["ਅੱਜ", "ਕੱਲ੍ਹ", "{n} ਦਿਨਾਂ ਵਿੱਚ"],
    period: "ਪਿਛਲੇ {n} ਦਿਨਾਂ ਵਿੱਚ {given} ਉਧਾਰ ਗਿਆ, {got} ਵਾਪਸ ਆਇਆ।",
    done: "ਹੋ ਗਿਆ।", waited: "ਧਿਆਨ ਦਿਓ, ਇਨ੍ਹਾਂ ਦਾ ਪੁਰਾਣਾ ਉਧਾਰ {n} ਦਿਨਾਂ ਤੋਂ ਬਾਕੀ ਹੈ।",
    close: "ਅੱਜ {given} ਉਧਾਰ ਗਿਆ, {got} ਵਾਪਸ ਆਇਆ। ਕੁੱਲ ਬਾਕੀ {due}।", first: "ਕੱਲ੍ਹ ਸਭ ਤੋਂ ਪਹਿਲਾਂ {name} ਤੋਂ ਮੰਗੋ।",
  },
  "ta-IN": {
    head: "இன்று இவர்களிடம் பணம் கேளுங்கள்.", old: "{name}, {amt}, {n} நாட்கள் ஆகிறது.", late: "{name}, {amt}, தருவதாகச் சொன்ன நாள் வந்துவிட்டது.", none: "இன்று யாரிடமும் கேட்க வேண்டியதில்லை.",
    promise: "குறித்துக்கொண்டேன். {name} {when} {amt} தருவார்.", when: ["இன்று", "நாளை", "{n} நாட்களில்"],
    period: "கடந்த {n} நாட்களில் {given} கடன் போனது, {got} திரும்பி வந்தது.",
    done: "முடிந்தது.", waited: "கவனிக்கவும், இவரது பழைய கடன் {n} நாட்களாக பாக்கி உள்ளது.",
    close: "இன்று {given} கடன் போனது, {got} திரும்பி வந்தது. மொத்த பாக்கி {due}.", first: "நாளை முதலில் {name} அவர்களிடம் கேளுங்கள்.",
  },
  "te-IN": {
    head: "ఈ రోజు వీళ్ళను డబ్బు అడగండి.", old: "{name}, {amt}, {n} రోజులైంది.", late: "{name}, {amt}, ఇస్తానన్న రోజు వచ్చింది.", none: "ఈ రోజు ఎవరినీ అడగాల్సిన అవసరం లేదు.",
    promise: "రాసుకున్నాను. {name} {when} {amt} ఇస్తారు.", when: ["ఈ రోజు", "రేపు", "{n} రోజుల్లో"],
    period: "గత {n} రోజుల్లో {given} అప్పు వెళ్ళింది, {got} తిరిగి వచ్చింది.",
    done: "అయిపోయింది.", waited: "గమనించండి, వీరి పాత అప్పు {n} రోజులుగా బాకీ ఉంది.",
    close: "ఈ రోజు {given} అప్పు వెళ్ళింది, {got} తిరిగి వచ్చింది. మొత్తం బాకీ {due}.", first: "రేపు ముందుగా {name} గారిని అడగండి.",
  },
  "kn-IN": {
    head: "ಇಂದು ಇವರ ಬಳಿ ಹಣ ಕೇಳಿ.", old: "{name}, {amt}, {n} ದಿನ ಹಳೆಯದು.", late: "{name}, {amt}, ಕೊಡುತ್ತೇನೆ ಎಂದ ದಿನ ಬಂದಿದೆ.", none: "ಇಂದು ಯಾರನ್ನೂ ಕೇಳಬೇಕಾಗಿಲ್ಲ.",
    promise: "ಬರೆದುಕೊಂಡೆ. {name} {when} {amt} ಕೊಡುತ್ತಾರೆ.", when: ["ಇಂದು", "ನಾಳೆ", "{n} ದಿನಗಳಲ್ಲಿ"],
    period: "ಕಳೆದ {n} ದಿನಗಳಲ್ಲಿ {given} ಸಾಲ ಹೋಯಿತು, {got} ವಾಪಸ್ ಬಂತು.",
    done: "ಆಯಿತು.", waited: "ಗಮನಿಸಿ, ಇವರ ಹಳೆಯ ಸಾಲ {n} ದಿನಗಳಿಂದ ಬಾಕಿ ಇದೆ.",
    close: "ಇಂದು {given} ಸಾಲ ಹೋಯಿತು, {got} ವಾಪಸ್ ಬಂತು. ಒಟ್ಟು ಬಾಕಿ {due}.", first: "ನಾಳೆ ಮೊದಲು {name} ಅವರನ್ನು ಕೇಳಿ.",
  },
  "ml-IN": {
    head: "ഇന്ന് ഇവരോട് പണം ചോദിക്കൂ.", old: "{name}, {amt}, {n} ദിവസമായി.", late: "{name}, {amt}, തരാമെന്ന് പറഞ്ഞ ദിവസമായി.", none: "ഇന്ന് ആരോടും ചോദിക്കേണ്ടതില്ല.",
    promise: "എഴുതി വെച്ചു. {name} {when} {amt} തരും.", when: ["ഇന്ന്", "നാളെ", "{n} ദിവസത്തിനുള്ളിൽ"],
    period: "കഴിഞ്ഞ {n} ദിവസത്തിൽ {given} കടം പോയി, {got} തിരികെ വന്നു.",
    done: "കഴിഞ്ഞു.", waited: "ശ്രദ്ധിക്കുക, ഇവരുടെ പഴയ കടം {n} ദിവസമായി ബാക്കിയാണ്.",
    close: "ഇന്ന് {given} കടം പോയി, {got} തിരികെ വന്നു. ആകെ ബാക്കി {due}.", first: "നാളെ ആദ്യം {name} എന്നയാളോട് ചോദിക്കൂ.",
  },
  "or-IN": {
    head: "ଆଜି ଏମାନଙ୍କୁ ଟଙ୍କା ମାଗନ୍ତୁ।", old: "{name}, {amt}, {n} ଦିନ ପୁରୁଣା।", late: "{name}, {amt}, ଦେବାର କଥା ଥିଲା।", none: "ଆଜି କାହାକୁ ମାଗିବା ଦରକାର ନାହିଁ।",
    promise: "ଲେଖିନେଲି। {name} {when} {amt} ଦେବେ।", when: ["ଆଜି", "କାଲି", "{n} ଦିନରେ"],
    period: "ଗତ {n} ଦିନରେ {given} ଉଧାର ଗଲା, {got} ଫେରିଲା।",
    done: "ହୋଇଗଲା।", waited: "ଧ୍ୟାନ ଦିଅନ୍ତୁ, ଏହାଙ୍କ ପୁରୁଣା ଉଧାର {n} ଦିନରୁ ବାକି ଅଛି।",
    close: "ଆଜି {given} ଉଧାର ଗଲା, {got} ଫେରିଲା। ମୋଟ ବାକି {due}।", first: "କାଲି ପ୍ରଥମେ {name}ଙ୍କୁ ମାଗନ୍ତୁ।",
  },
};
export const COLLECT_LANGS = Object.keys(LINES);

export function sayCollect(reply: Exclude<CollectReply, { key: "history" | "renamed" | "shop" | "done" | "can" }>, lang: string, money: (n: number) => string): string {
  const p = LINES[lang] ?? LINES["hi-IN"];
  const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
  switch (reply.key) {
    case "collect":
      if (!reply.items.length) return p.none;
      return [p.head, ...reply.items.map((i) => fill(i.promised ? p.late : p.old, { name: i.name, amt: money(i.amount), n: i.days }))].join(" ");
    case "promised": {
      const when = fill(p.when[Math.min(2, reply.days)], { n: reply.days });
      return fill(p.promise, { name: reply.name, amt: money(reply.amount), when });
    }
    case "period":
      return fill(p.period, { n: reply.days, given: money(reply.given), got: money(reply.got) });
    case "closed": {
      const line = fill(p.close, { given: money(reply.given), got: money(reply.got), due: money(reply.due) });
      return reply.first ? `${line} ${fill(p.first, { name: reply.first })}` : line;
    }
  }
}

// Friends who shared a bill, in the "my money" book. Hindi, English and three more; the rest hear Hindi.
const FRIENDS: Record<string, { back: string; clear: string; left: string; owed: string; none: string }> = {
  "hi-IN": { back: "{name} ने {amt} लौटाए।", clear: "अब हिसाब बराबर है।", left: "{amt} और लेने हैं।", owed: "{name} से {amt} लेने हैं।", none: "किसी दोस्त से कुछ लेना बाकी नहीं।" },
  "en-IN": { back: "{name} gave back {amt}.", clear: "You are settled.", left: "{amt} still to come.", owed: "{name} owes you {amt}.", none: "No friend owes you anything." },
  "mr-IN": { back: "{name} यांनी {amt} परत दिले.", clear: "आता हिशोब पूर्ण झाला.", left: "अजून {amt} यायचे आहेत.", owed: "{name} यांच्याकडून {amt} यायचे आहेत.", none: "कोणाकडूनही काही यायचे नाही." },
  "gu-IN": { back: "{name} એ {amt} પાછા આપ્યા.", clear: "હવે હિસાબ બરાબર છે.", left: "હજી {amt} લેવાના છે.", owed: "{name} પાસેથી {amt} લેવાના છે.", none: "કોઈ પાસેથી કંઈ લેવાનું બાકી નથી." },
  "kn-IN": { back: "{name} {amt} ವಾಪಸ್ ಕೊಟ್ಟರು.", clear: "ಈಗ ಲೆಕ್ಕ ಸರಿಯಾಗಿದೆ.", left: "ಇನ್ನೂ {amt} ಬರಬೇಕು.", owed: "{name} ಅವರಿಂದ {amt} ಬರಬೇಕು.", none: "ಯಾರಿಂದಲೂ ಏನೂ ಬರಬೇಕಾಗಿಲ್ಲ." },
};
export function sayFriends(reply: Extract<KharchaReply, { key: "kh_settled" | "kh_owed" }>, lang: string, money: (n: number) => string): string {
  const p = FRIENDS[lang] ?? FRIENDS["hi-IN"];
  const put = (tpl: string, name: string, n: number) => tpl.replace("{name}", () => name).replace("{amt}", () => money(n));
  if (reply.key === "kh_owed") return reply.items.length ? reply.items.map((i) => put(p.owed, i.name, i.owes)).join(" ") : p.none;
  return `${put(p.back, reply.name, reply.amount)} ${reply.owes > 0 ? put(p.left, reply.name, reply.owes) : p.clear}`;
}

export const doneLine = (lang: string) => (LINES[lang] ?? LINES["hi-IN"]).done;
export const waitedLine = (lang: string, n: number) => (LINES[lang] ?? LINES["hi-IN"]).waited.replace("{n}", String(n));
export const canLine = (lang: string) =>
  lang === "en-IN"
    ? "Tell me who took or paid what. Ask whom to collect from, or say: remind Mohan, show reports, tea twenty, dark mode."
    : "बताइए किसने क्या लिया या दिया। पूछिए किससे पैसे माँगूँ, या कहिए: मोहन को याद दिलाओ, रिपोर्ट दिखाओ, चाय बीस, डार्क मोड करो।";
