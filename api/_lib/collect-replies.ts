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

// "Should I give?" and "I need this much". Hindi and English by hand; the rest not yet checked by native speakers.
interface Advice { give: string; less: string; collect: string; fresh: string; back: string; late: string; old: string; never: string; full: string; need: string; who: string; all: string }
const ADVICE: Record<string, Advice> = {
  "hi-IN": { give: "हाँ, {name} को {amt} दे सकते हैं।", less: "{name} को {room} तक दीजिए, {amt} नहीं।", collect: "अभी नहीं। पहले {name} से पुराने {due} लीजिए।", fresh: "{name} का कोई पुराना हिसाब नहीं है। थोड़े से शुरू कीजिए।", back: "एक महीने में {back} तक लौटा चुके हैं, अभी बाकी {due}।", late: "देने का वादा था, वह दिन निकल गया।", old: "{n} दिन से बाकी है।", never: "अब तक कुछ नहीं लौटाया।", full: "एक महीने में {back} से ज़्यादा कभी नहीं लौटाया।", need: "{amt} के लिए इनसे माँगिए।", who: "{name}, {amt}।", all: "सबसे मिलाकर भी {amt} ही बनेंगे।" },
  "en-IN": { give: "Yes, you can give {name} {amt}.", less: "Give {name} up to {room}, not {amt}.", collect: "Not yet. First collect the old {due} from {name}.", fresh: "{name} has no khata with you yet. Start small.", back: "The most paid back in a month is {back}, and {due} is due now.", late: "They promised to pay, and that day has passed.", old: "It has been unpaid for {n} days.", never: "Nothing has been paid back so far.", full: "They have never paid back more than {back} in a month.", need: "To get {amt}, ask these people.", who: "{name}, {amt}.", all: "Even together that makes only {amt}." },
  "mr-IN": { give: "हो, {name} यांना {amt} देऊ शकता.", less: "{name} यांना {room} पर्यंत द्या, {amt} नको.", collect: "आत्ता नको. आधी {name} यांच्याकडून जुने {due} घ्या.", fresh: "{name} यांचा जुना हिशोब नाही. थोड्याने सुरू करा.", back: "एका महिन्यात {back} पर्यंत परत केले आहेत, सध्या बाकी {due}.", late: "देण्याचे वचन होते, तो दिवस गेला.", old: "{n} दिवसांपासून बाकी आहे.", never: "आतापर्यंत काहीच परत केले नाही.", full: "एका महिन्यात {back} पेक्षा जास्त कधीच परत केले नाहीत.", need: "{amt} साठी यांच्याकडे मागा.", who: "{name}, {amt}.", all: "सगळे मिळूनही {amt} च होतील." },
  "gu-IN": { give: "હા, {name} ને {amt} આપી શકો.", less: "{name} ને {room} સુધી આપો, {amt} નહીં.", collect: "હમણાં નહીં. પહેલાં {name} પાસેથી જૂના {due} લો.", fresh: "{name} નો કોઈ જૂનો હિસાબ નથી. થોડાથી શરૂ કરો.", back: "એક મહિનામાં {back} સુધી પાછા આપ્યા છે, હમણાં બાકી {due}.", late: "આપવાનું વચન હતું, તે દિવસ જતો રહ્યો.", old: "{n} દિવસથી બાકી છે.", never: "હજી સુધી કંઈ પાછું આપ્યું નથી.", full: "એક મહિનામાં {back} થી વધારે ક્યારેય પાછા આપ્યા નથી.", need: "{amt} માટે આમની પાસે માંગો.", who: "{name}, {amt}.", all: "બધા મળીને પણ {amt} જ થશે." },
  "bn-IN": { give: "হ্যাঁ, {name}-কে {amt} দিতে পারেন।", less: "{name}-কে {room} পর্যন্ত দিন, {amt} নয়।", collect: "এখন নয়। আগে {name}-এর থেকে পুরনো {due} নিন।", fresh: "{name}-এর কোনও পুরনো হিসাব নেই। অল্প দিয়ে শুরু করুন।", back: "এক মাসে {back} পর্যন্ত ফেরত দিয়েছেন, এখন বাকি {due}।", late: "দেওয়ার কথা ছিল, সেই দিন পেরিয়ে গেছে।", old: "{n} দিন ধরে বাকি।", never: "এখনও কিছুই ফেরত দেননি।", full: "এক মাসে {back}-এর বেশি কখনও ফেরত দেননি।", need: "{amt}-এর জন্য এঁদের কাছে চান।", who: "{name}, {amt}।", all: "সব মিলিয়েও {amt} হবে।" },
  "pa-IN": { give: "ਹਾਂ, {name} ਨੂੰ {amt} ਦੇ ਸਕਦੇ ਹੋ।", less: "{name} ਨੂੰ {room} ਤੱਕ ਦਿਓ, {amt} ਨਹੀਂ।", collect: "ਹਾਲੇ ਨਹੀਂ। ਪਹਿਲਾਂ {name} ਤੋਂ ਪੁਰਾਣੇ {due} ਲਓ।", fresh: "{name} ਦਾ ਕੋਈ ਪੁਰਾਣਾ ਹਿਸਾਬ ਨਹੀਂ। ਥੋੜ੍ਹੇ ਤੋਂ ਸ਼ੁਰੂ ਕਰੋ।", back: "ਇੱਕ ਮਹੀਨੇ ਵਿੱਚ {back} ਤੱਕ ਮੋੜ ਚੁੱਕੇ ਹਨ, ਹੁਣ ਬਾਕੀ {due}।", late: "ਦੇਣ ਦਾ ਵਾਅਦਾ ਸੀ, ਉਹ ਦਿਨ ਲੰਘ ਗਿਆ।", old: "{n} ਦਿਨਾਂ ਤੋਂ ਬਾਕੀ ਹੈ।", never: "ਹੁਣ ਤੱਕ ਕੁਝ ਨਹੀਂ ਮੋੜਿਆ।", full: "ਇੱਕ ਮਹੀਨੇ ਵਿੱਚ {back} ਤੋਂ ਵੱਧ ਕਦੇ ਨਹੀਂ ਮੋੜੇ।", need: "{amt} ਲਈ ਇਨ੍ਹਾਂ ਤੋਂ ਮੰਗੋ।", who: "{name}, {amt}।", all: "ਸਾਰੇ ਮਿਲਾ ਕੇ ਵੀ {amt} ਹੀ ਬਣਨਗੇ।" },
  "ta-IN": { give: "ஆம், {name} அவர்களுக்கு {amt} கொடுக்கலாம்.", less: "{name} அவர்களுக்கு {room} வரை கொடுங்கள், {amt} வேண்டாம்.", collect: "இப்போது வேண்டாம். முதலில் {name} அவர்களிடம் பழைய {due} வாங்குங்கள்.", fresh: "{name} அவர்களுக்கு பழைய கணக்கு இல்லை. சிறிதாகத் தொடங்குங்கள்.", back: "ஒரு மாதத்தில் {back} வரை திருப்பித் தந்துள்ளார், இப்போது பாக்கி {due}.", late: "தருவதாகச் சொன்ன நாள் கடந்துவிட்டது.", old: "{n} நாட்களாக பாக்கி உள்ளது.", never: "இதுவரை எதுவும் திருப்பித் தரவில்லை.", full: "ஒரு மாதத்தில் {back} மேல் ஒருபோதும் திருப்பித் தந்ததில்லை.", need: "{amt} தேவை என்றால் இவர்களிடம் கேளுங்கள்.", who: "{name}, {amt}.", all: "எல்லாம் சேர்த்தும் {amt} மட்டுமே வரும்." },
  "te-IN": { give: "అవును, {name} గారికి {amt} ఇవ్వచ్చు.", less: "{name} గారికి {room} వరకు ఇవ్వండి, {amt} వద్దు.", collect: "ఇప్పుడు వద్దు. ముందు {name} గారి దగ్గర పాత {due} తీసుకోండి.", fresh: "{name} గారికి పాత లెక్క లేదు. కొంచెంతో మొదలుపెట్టండి.", back: "ఒక నెలలో {back} వరకు తిరిగి ఇచ్చారు, ఇప్పుడు బాకీ {due}.", late: "ఇస్తానన్న రోజు దాటిపోయింది.", old: "{n} రోజులుగా బాకీ ఉంది.", never: "ఇప్పటివరకు ఏమీ తిరిగి ఇవ్వలేదు.", full: "ఒక నెలలో {back} కంటే ఎక్కువ ఎప్పుడూ తిరిగి ఇవ్వలేదు.", need: "{amt} కోసం వీళ్ళను అడగండి.", who: "{name}, {amt}.", all: "అందరిదీ కలిపినా {amt} మాత్రమే అవుతుంది." },
  "kn-IN": { give: "ಹೌದು, {name} ಅವರಿಗೆ {amt} ಕೊಡಬಹುದು.", less: "{name} ಅವರಿಗೆ {room} ವರೆಗೆ ಕೊಡಿ, {amt} ಬೇಡ.", collect: "ಈಗ ಬೇಡ. ಮೊದಲು {name} ಅವರಿಂದ ಹಳೆಯ {due} ತೆಗೆದುಕೊಳ್ಳಿ.", fresh: "{name} ಅವರ ಹಳೆಯ ಲೆಕ್ಕ ಇಲ್ಲ. ಸ್ವಲ್ಪದಿಂದ ಶುರು ಮಾಡಿ.", back: "ಒಂದು ತಿಂಗಳಲ್ಲಿ {back} ವರೆಗೆ ವಾಪಸ್ ಕೊಟ್ಟಿದ್ದಾರೆ, ಈಗ ಬಾಕಿ {due}.", late: "ಕೊಡುತ್ತೇನೆ ಎಂದ ದಿನ ಕಳೆದಿದೆ.", old: "{n} ದಿನಗಳಿಂದ ಬಾಕಿ ಇದೆ.", never: "ಇಲ್ಲಿಯವರೆಗೆ ಏನೂ ವಾಪಸ್ ಕೊಟ್ಟಿಲ್ಲ.", full: "ಒಂದು ತಿಂಗಳಲ್ಲಿ {back} ಗಿಂತ ಹೆಚ್ಚು ಎಂದೂ ವಾಪಸ್ ಕೊಟ್ಟಿಲ್ಲ.", need: "{amt} ಬೇಕಾದರೆ ಇವರನ್ನು ಕೇಳಿ.", who: "{name}, {amt}.", all: "ಎಲ್ಲ ಸೇರಿದರೂ {amt} ಮಾತ್ರ ಆಗುತ್ತದೆ." },
  "ml-IN": { give: "അതെ, {name} എന്നയാൾക്ക് {amt} കൊടുക്കാം.", less: "{name} എന്നയാൾക്ക് {room} വരെ കൊടുക്കൂ, {amt} വേണ്ട.", collect: "ഇപ്പോൾ വേണ്ട. ആദ്യം {name} എന്നയാളിൽ നിന്ന് പഴയ {due} വാങ്ങൂ.", fresh: "{name} എന്നയാൾക്ക് പഴയ കണക്കില്ല. ചെറുതായി തുടങ്ങൂ.", back: "ഒരു മാസത്തിൽ {back} വരെ തിരികെ തന്നിട്ടുണ്ട്, ഇപ്പോൾ ബാക്കി {due}.", late: "തരാമെന്ന് പറഞ്ഞ ദിവസം കഴിഞ്ഞു.", old: "{n} ദിവസമായി ബാക്കിയാണ്.", never: "ഇതുവരെ ഒന്നും തിരികെ തന്നിട്ടില്ല.", full: "ഒരു മാസത്തിൽ {back} കൂടുതൽ ഒരിക്കലും തിരികെ തന്നിട്ടില്ല.", need: "{amt} വേണമെങ്കിൽ ഇവരോട് ചോദിക്കൂ.", who: "{name}, {amt}.", all: "എല്ലാം ചേർന്നാലും {amt} മാത്രമേ ആകൂ." },
  "or-IN": { give: "ହଁ, {name}ଙ୍କୁ {amt} ଦେଇପାରିବେ।", less: "{name}ଙ୍କୁ {room} ପର୍ଯ୍ୟନ୍ତ ଦିଅନ୍ତୁ, {amt} ନୁହେଁ।", collect: "ଏବେ ନୁହେଁ। ପ୍ରଥମେ {name}ଙ୍କଠାରୁ ପୁରୁଣା {due} ନିଅନ୍ତୁ।", fresh: "{name}ଙ୍କର ପୁରୁଣା ହିସାବ ନାହିଁ। ଅଳ୍ପରୁ ଆରମ୍ଭ କରନ୍ତୁ।", back: "ଗୋଟିଏ ମାସରେ {back} ପର୍ଯ୍ୟନ୍ତ ଫେରାଇଛନ୍ତି, ଏବେ ବାକି {due}।", late: "ଦେବାର କଥା ଥିବା ଦିନ ଚାଲିଗଲା।", old: "{n} ଦିନରୁ ବାକି ଅଛି।", never: "ଏପର୍ଯ୍ୟନ୍ତ କିଛି ଫେରାଇ ନାହାଁନ୍ତି।", full: "ଗୋଟିଏ ମାସରେ {back} ରୁ ଅଧିକ କେବେ ଫେରାଇ ନାହାଁନ୍ତି।", need: "{amt} ପାଇଁ ଏମାନଙ୍କୁ ମାଗନ୍ତୁ।", who: "{name}, {amt}।", all: "ସବୁ ମିଶି ମଧ୍ୟ {amt} ହିଁ ହେବ।" },
};
export const ADVICE_LANGS = Object.keys(ADVICE);
export function sayAdvice(r: Extract<CollectReply, { key: "advice" | "need" }>, lang: string, money: (n: number) => string): string {
  const p = ADVICE[lang] ?? ADVICE["hi-IN"];
  const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
  if (r.key === "need") {
    const names = r.items.map((i) => fill(p.who, { name: i.name, amt: money(i.amount) }));
    return [names.length ? fill(p.need, { amt: money(r.amount) }) : "", ...names, r.short ? fill(p.all, { amt: money(r.total) }) : ""].filter(Boolean).join(" ");
  }
  const v = { name: r.name, amt: money(r.amount || r.room), room: money(r.room), due: money(r.balance), back: money(r.back), n: r.days };
  if (r.verdict === "new") return fill(p.fresh, v);
  if (r.verdict === "collect") return `${fill(p.collect, v)} ${fill(p[r.why ?? "old"], v)}`;
  return `${fill(r.verdict === "give" ? p.give : p.less, v)} ${fill(p.back, v)}`;
}
export const COLLECT_LANGS = Object.keys(LINES);

export function sayCollect(reply: Exclude<CollectReply, { key: "history" | "renamed" | "shop" | "done" | "can" | "advice" | "need" }>, lang: string, money: (n: number) => string): string {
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
// What it can do, in the shopkeeper's own language. A Telugu visitor who asked was answered in Hindi. Not yet checked by native speakers outside Hindi and English.
const CAN: Record<string, string> = {
  "hi-IN": "बताइए किसने क्या लिया या दिया। पूछिए किससे पैसे माँगूँ, या कहिए: मोहन को याद दिलाओ, रिपोर्ट दिखाओ, चाय बीस, डार्क मोड करो।",
  "en-IN": "Tell me who took or paid what. Ask whom to collect from, or say: remind Mohan, show reports, tea twenty, dark mode.",
  "te-IN": "ఎవరు ఏం తీసుకున్నారో, ఎంత ఇచ్చారో చెప్పండి. ఎవరిని డబ్బు అడగాలి అని అడగండి. లేదా ఇలా చెప్పండి: మోహన్ కు గుర్తు చేయి, రిపోర్ట్స్ చూపించు, టీ ఇరవై.",
  "ta-IN": "யார் என்ன வாங்கினார், எவ்வளவு கொடுத்தார் என்று சொல்லுங்கள். யாரிடம் பணம் கேட்பது என்று கேளுங்கள். அல்லது சொல்லுங்கள்: மோகனுக்கு நினைவூட்டு, ரிப்போர்ட் காட்டு, டீ இருபது.",
  "kn-IN": "ಯಾರು ಏನು ತೆಗೆದುಕೊಂಡರು, ಎಷ್ಟು ಕೊಟ್ಟರು ಎಂದು ಹೇಳಿ. ಯಾರ ಬಳಿ ಹಣ ಕೇಳಬೇಕು ಎಂದು ಕೇಳಿ. ಅಥವಾ ಹೇಳಿ: ಮೋಹನ್‌ಗೆ ನೆನಪಿಸು, ರಿಪೋರ್ಟ್ ತೋರಿಸು, ಚಹಾ ಇಪ್ಪತ್ತು.",
  "ml-IN": "ആര് എന്ത് വാങ്ങി, എത്ര തന്നു എന്ന് പറയൂ. ആരോട് പണം ചോദിക്കണം എന്ന് ചോദിക്കൂ. അല്ലെങ്കിൽ പറയൂ: മോഹനെ ഓർമ്മിപ്പിക്കൂ, റിപ്പോർട്ട് കാണിക്കൂ, ചായ ഇരുപത്.",
  "mr-IN": "कोणी काय घेतले किंवा किती दिले ते सांगा. कोणाकडे पैसे मागायचे ते विचारा. किंवा म्हणा: मोहनला आठवण करून दे, रिपोर्ट दाखव, चहा वीस.",
  "gu-IN": "કોણે શું લીધું કે કેટલા આપ્યા તે કહો. કોની પાસે પૈસા માંગવા તે પૂછો. અથવા કહો: મોહનને યાદ કરાવો, રિપોર્ટ બતાવો, ચા વીસ.",
  "bn-IN": "কে কী নিল বা কত দিল বলুন। কার কাছে টাকা চাইব জিজ্ঞেস করুন। অথবা বলুন: মোহনকে মনে করাও, রিপোর্ট দেখাও, চা কুড়ি।",
  "pa-IN": "ਦੱਸੋ ਕਿਸ ਨੇ ਕੀ ਲਿਆ ਜਾਂ ਕਿੰਨੇ ਦਿੱਤੇ। ਪੁੱਛੋ ਕਿਸ ਤੋਂ ਪੈਸੇ ਮੰਗਾਂ। ਜਾਂ ਕਹੋ: ਮੋਹਨ ਨੂੰ ਯਾਦ ਕਰਾਓ, ਰਿਪੋਰਟ ਦਿਖਾਓ, ਚਾਹ ਵੀਹ।",
  "or-IN": "କିଏ କଣ ନେଲା କିମ୍ବା କେତେ ଦେଲା କୁହନ୍ତୁ। କାହାକୁ ଟଙ୍କା ମାଗିବି ପଚାରନ୍ତୁ। କିମ୍ବା କୁହନ୍ତୁ: ମୋହନଙ୍କୁ ମନେ ପକାଅ, ରିପୋର୍ଟ ଦେଖାଅ, ଚା କୋଡ଼ିଏ।",
};
export const canLine = (lang: string) => CAN[lang] ?? CAN["hi-IN"];
