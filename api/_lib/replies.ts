// None of these ten packs has been checked by a native speaker yet. hi-IN, en-IN and kn-IN were run end to end;
// the other seven (ta, te, ml, mr, bn, gu, pa) need a native speaker's check before a judge or shopkeeper hears them.
// The kh_* strings (kharcha household mode) are unreviewed in all ten packs and in the machine packs (packs.json).
import { sayAdvice, canLine, doneLine, sayCollect, waitedLine, sayFriends } from "./collect-replies";
import type { KharchaReply, Reply } from "./types";
import machinePacks from "./packs.json";

interface Pack {
  greeting: string;
  cr: string; // credit entry written
  pay: string; // payment entry written
  fixed: string;
  crS: string; // short forms used after "fixed"
  payS: string;
  bal: string;
  balZero: string;
  balNeg: string;
  total: string;
  totalZero: string;
  totalNeg: string;
  which: string;
  or: string;
  unknown: string;
  nothing: string;
  today: string;
  help: string;
  again: string;
  ask_amount: string;
  ask_name: string;
  ask_new_customer: string;
  cancelled: string;
  removed: string;
  nothing_rm: string;
  kh_item: string;
  kh_split: string;
  kh_added_total: string;
  kh_corrected: string;
  kh_today: string;
  kh_month: string;
  kh_category: string;
  kh_nothing: string;
  kh_help: string;
  "kh_cat_khana": string;
  "kh_cat_rashan": string;
  "kh_cat_doodh-sabzi": string;
  "kh_cat_ghar": string;
  "kh_cat_bijli-paani": string;
  "kh_cat_phone-recharge": string;
  "kh_cat_safar": string;
  "kh_cat_dawai": string;
  "kh_cat_padhai": string;
  "kh_cat_kapde": string;
  "kh_cat_tyohar": string;
  "kh_cat_udhaar-diya": string;
  "kh_cat_other": string;
}

export const PACKS: Record<string, Pack> = {
  "hi-IN": {
    greeting: "नमस्ते! मैं एक AI खाता सहायक हूँ। बटन दबाकर बोलिए, जैसे रमेश का तीन सौ चालीस उधार।",
    cr: "{name} का {amt} उधार लिखा।",
    pay: "{name} से {amt} जमा।",
    fixed: "ठीक किया।",
    crS: "{name} का {amt} उधार।",
    payS: "{name} से {amt} जमा।",
    bal: "कुल बाकी {amt}।",
    balZero: "हिसाब बराबर है।",
    balNeg: "{amt} ज़्यादा जमा है।",
    total: "{name} का कुल बाकी {amt}।",
    totalZero: "{name} का हिसाब बराबर है।",
    totalNeg: "{name} का {amt} ज़्यादा जमा है।",
    which: "कौन से {first}? {list}?",
    or: " या ",
    unknown: "{name} नाम का खाता नहीं मिला।",
    nothing: "ठीक करने के लिए कोई एंट्री नहीं है।",
    today: "आज {amt} उधार गया, {count} एंट्री।",
    help: "समझ नहीं आया। ऐसे बोलिए: रमेश का तीन सौ चालीस उधार।",
    again: "फिर से बोलिए, जैसे: रमेश का दो सौ उधार।",
    ask_amount: "कितने रुपये?",
    ask_name: "किसका?",
    ask_new_customer: "नया ग्राहक {name} बनाऊँ?",
    cancelled: "ठीक है, कुछ नहीं लिखा।",
    removed: "{name} का {amt} हटा दिया।",
    nothing_rm: "हटाने के लिए कोई एंट्री नहीं है।",
    kh_item: "{item} {amt}।",
    kh_split: "{item} {amt}, आपका हिस्सा {mine}, {with} से {other} लेने हैं।",
    kh_added_total: "आज का कुल खर्च {amt}।",
    kh_corrected: "ठीक किया। {item} {amt}। आज का कुल खर्च {total}।",
    kh_today: "आज {amt} खर्च हुआ, {count} चीज़ें।",
    kh_month: "इस महीने {amt} खर्च हुआ, {count} चीज़ें।",
    kh_category: "इस महीने {category} पर {amt} खर्च हुआ।",
    kh_nothing: "ठीक करने के लिए कोई खर्च नहीं है।",
    kh_help: "समझ नहीं आया। ऐसे बोलिए: चाय बीस, ऑटो पचास।",
    "kh_cat_khana": "खाना-पीना",
    "kh_cat_rashan": "राशन",
    "kh_cat_doodh-sabzi": "दूध-सब्ज़ी",
    "kh_cat_ghar": "घर",
    "kh_cat_bijli-paani": "बिजली-पानी",
    "kh_cat_phone-recharge": "फ़ोन रिचार्ज",
    "kh_cat_safar": "सफ़र",
    "kh_cat_dawai": "दवाई",
    "kh_cat_padhai": "पढ़ाई",
    "kh_cat_kapde": "कपड़े",
    "kh_cat_tyohar": "त्योहार",
    "kh_cat_udhaar-diya": "उधार दिया",
    "kh_cat_other": "बाकी खर्च",
  },
  "en-IN": {
    greeting: "Hello! I am an AI khata assistant. Hold the button and speak, for example: Ramesh, three hundred forty udhaar.",
    cr: "Added {amt} udhaar for {name}.",
    pay: "Received {amt} from {name}.",
    fixed: "Fixed.",
    crS: "{name}, {amt} udhaar.",
    payS: "{name}, {amt} received.",
    bal: "Total due {amt}.",
    balZero: "All settled.",
    balNeg: "{amt} paid in advance.",
    total: "{name} owes {amt}.",
    totalZero: "{name} is all settled.",
    totalNeg: "{name} has paid {amt} extra.",
    which: "Which {first}? {list}?",
    or: " or ",
    unknown: "I could not find {name} in the khata.",
    nothing: "There is no entry to fix.",
    today: "Today {amt} udhaar given, {count} entries.",
    help: "Sorry, I did not catch that. Try: Ramesh, three hundred forty udhaar.",
    again: "Please say that again, like: Ramesh, two hundred on credit.",
    ask_amount: "How many rupees?",
    ask_name: "Whose?",
    ask_new_customer: "Add {name} as a new customer?",
    cancelled: "Okay, nothing was written.",
    removed: "Removed {amt} for {name}.",
    nothing_rm: "There is no entry to remove.",
    kh_item: "{item} {amt}.",
    kh_split: "{item} {amt}, your share {mine}, {with} owes {other}.",
    kh_added_total: "Today's spend {amt}.",
    kh_corrected: "Fixed. {item} {amt}. Today's spend {total}.",
    kh_today: "Today {amt} spent, {count} items.",
    kh_month: "This month {amt} spent, {count} items.",
    kh_category: "This month, on {category}: {amt}.",
    kh_nothing: "There is no expense to fix.",
    kh_help: "Sorry, I did not catch that. Try: tea 20, auto 50.",
    "kh_cat_khana": "Food",
    "kh_cat_rashan": "Groceries",
    "kh_cat_doodh-sabzi": "Milk and vegetables",
    "kh_cat_ghar": "Home",
    "kh_cat_bijli-paani": "Electricity and water",
    "kh_cat_phone-recharge": "Phone recharge",
    "kh_cat_safar": "Travel",
    "kh_cat_dawai": "Medicine",
    "kh_cat_padhai": "Studies",
    "kh_cat_kapde": "Clothes",
    "kh_cat_tyohar": "Festivals",
    "kh_cat_udhaar-diya": "Money lent",
    "kh_cat_other": "Other",
  },
  "kn-IN": {
    greeting: "ನಮಸ್ಕಾರ! ನಾನು AI ಖಾತಾ ಸಹಾಯಕ. ಬಟನ್ ಒತ್ತಿ ಮಾತನಾಡಿ, ಉದಾಹರಣೆಗೆ: ರಮೇಶ್ ಮುನ್ನೂರ ನಲವತ್ತು ಉದ್ರಿ.",
    cr: "ಉದ್ರಿ ಬರೆದೆ: {name}, {amt}.",
    pay: "ಜಮಾ ಬರೆದೆ: {name}, {amt}.",
    fixed: "ಸರಿಪಡಿಸಿದೆ.",
    crS: "{name}, {amt} ಉದ್ರಿ.",
    payS: "{name}, {amt} ಜಮಾ.",
    bal: "ಒಟ್ಟು ಬಾಕಿ {amt}.",
    balZero: "ಲೆಕ್ಕ ಸರಿಯಾಗಿದೆ.",
    balNeg: "{amt} ಹೆಚ್ಚು ಜಮಾ ಆಗಿದೆ.",
    total: "ಒಟ್ಟು ಬಾಕಿ, {name}: {amt}.",
    totalZero: "{name}: ಲೆಕ್ಕ ಸರಿಯಾಗಿದೆ.",
    totalNeg: "{name}: {amt} ಹೆಚ್ಚು ಜಮಾ ಆಗಿದೆ.",
    which: "ಯಾವ {first}? {list}?",
    or: " ಅಥವಾ ",
    unknown: "{name} ಹೆಸರಿನ ಖಾತೆ ಸಿಗಲಿಲ್ಲ.",
    nothing: "ಸರಿಪಡಿಸಲು ಯಾವ ಎಂಟ್ರಿಯೂ ಇಲ್ಲ.",
    today: "ಇಂದು {amt} ಉದ್ರಿ ಕೊಟ್ಟಿದೆ, {count} ಎಂಟ್ರಿ.",
    help: "ಅರ್ಥವಾಗಲಿಲ್ಲ. ಹೀಗೆ ಹೇಳಿ: ರಮೇಶ್ ಮುನ್ನೂರ ನಲವತ್ತು ಉದ್ರಿ.",
    again: "ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.",
    ask_amount: "ಎಷ್ಟು ರೂಪಾಯಿ?",
    ask_name: "ಯಾರದು?",
    ask_new_customer: "ಹೊಸ ಗ್ರಾಹಕ {name} ಅವರನ್ನು ಸೇರಿಸಲೇ?",
    cancelled: "ಸರಿ, ಏನನ್ನೂ ಬರೆಯಲಿಲ್ಲ.",
    removed: "{name}, {amt} ತೆಗೆದುಹಾಕಿದೆ.",
    nothing_rm: "ತೆಗೆಯಲು ಯಾವ ಎಂಟ್ರಿಯೂ ಇಲ್ಲ.",
    kh_item: "{item} {amt}.",
    kh_split: "{item} {amt}, ನಿಮ್ಮ ಪಾಲು {mine}, {with} ಇಂದ {other} ಬರಬೇಕು.",
    kh_added_total: "ಇಂದಿನ ಒಟ್ಟು ಖರ್ಚು {amt}.",
    kh_corrected: "ಸರಿಪಡಿಸಿದೆ. {item} {amt}. ಇಂದಿನ ಒಟ್ಟು ಖರ್ಚು {total}.",
    kh_today: "ಇಂದು {amt} ಖರ್ಚಾಯಿತು, {count} ವಸ್ತುಗಳು.",
    kh_month: "ಈ ತಿಂಗಳು {amt} ಖರ್ಚಾಯಿತು, {count} ವಸ್ತುಗಳು.",
    kh_category: "ಈ ತಿಂಗಳು {category} ಮೇಲೆ {amt} ಖರ್ಚಾಯಿತು.",
    kh_nothing: "ಸರಿಪಡಿಸಲು ಯಾವ ಖರ್ಚೂ ಇಲ್ಲ.",
    kh_help: "ಅರ್ಥವಾಗಲಿಲ್ಲ. ಹೀಗೆ ಹೇಳಿ: ಚಹಾ ಇಪ್ಪತ್ತು, ಆಟೋ ಐವತ್ತು.",
    "kh_cat_khana": "ಊಟ-ತಿಂಡಿ",
    "kh_cat_rashan": "ರೇಷನ್",
    "kh_cat_doodh-sabzi": "ಹಾಲು-ತರಕಾರಿ",
    "kh_cat_ghar": "ಮನೆ",
    "kh_cat_bijli-paani": "ಕರೆಂಟ್-ನೀರು",
    "kh_cat_phone-recharge": "ಫೋನ್ ರೀಚಾರ್ಜ್",
    "kh_cat_safar": "ಪ್ರಯಾಣ",
    "kh_cat_dawai": "ಔಷಧಿ",
    "kh_cat_padhai": "ಓದು",
    "kh_cat_kapde": "ಬಟ್ಟೆ",
    "kh_cat_tyohar": "ಹಬ್ಬ",
    "kh_cat_udhaar-diya": "ಕೊಟ್ಟ ಸಾಲ",
    "kh_cat_other": "ಇತರೆ",
  },
  "ta-IN": {
    greeting: "வணக்கம்! நான் ஒரு AI கணக்கு உதவியாளர். பட்டனை அழுத்திப் பேசுங்கள், உதாரணம்: ரமேஷ் முந்நூற்று நாற்பது கடன்.",
    cr: "கடன் எழுதினேன்: {name}, {amt}.",
    pay: "வரவு எழுதினேன்: {name}, {amt}.",
    fixed: "திருத்தினேன்.",
    crS: "{name}, {amt} கடன்.",
    payS: "{name}, {amt} வரவு.",
    bal: "மொத்த பாக்கி {amt}.",
    balZero: "கணக்கு சரியாக உள்ளது.",
    balNeg: "{amt} கூடுதலாகச் செலுத்தப்பட்டுள்ளது.",
    total: "மொத்த பாக்கி, {name}: {amt}.",
    totalZero: "{name}: கணக்கு சரியாக உள்ளது.",
    totalNeg: "{name}: {amt} கூடுதலாகச் செலுத்தப்பட்டுள்ளது.",
    which: "எந்த {first}? {list}?",
    or: " அல்லது ",
    unknown: "{name} என்ற பெயரில் கணக்கு இல்லை.",
    nothing: "திருத்த எந்த பதிவும் இல்லை.",
    today: "இன்று {amt} கடன் கொடுக்கப்பட்டது, {count} பதிவுகள்.",
    help: "புரியவில்லை. இப்படிச் சொல்லுங்கள்: ரமேஷ் முந்நூற்று நாற்பது கடன்.",
    again: "மீண்டும் சொல்லுங்கள்.",
    ask_amount: "எத்தனை ரூபாய்?",
    ask_name: "யாருடையது?",
    ask_new_customer: "புதிய வாடிக்கையாளர் {name} ஐ சேர்க்கவா?",
    cancelled: "சரி, எதுவும் எழுதவில்லை.",
    removed: "{name}, {amt} நீக்கினேன்.",
    nothing_rm: "நீக்க எந்த பதிவும் இல்லை.",
    kh_item: "{item} {amt}.",
    kh_split: "{item} {amt}, உங்கள் பங்கு {mine}, {with} தர வேண்டியது {other}.",
    kh_added_total: "இன்றைய மொத்த செலவு {amt}.",
    kh_corrected: "திருத்தினேன். {item} {amt}. இன்றைய மொத்த செலவு {total}.",
    kh_today: "இன்று {amt} செலவானது, {count} பொருட்கள்.",
    kh_month: "இந்த மாதம் {amt} செலவானது, {count} பொருட்கள்.",
    kh_category: "இந்த மாதம் {category} மீது {amt} செலவானது.",
    kh_nothing: "திருத்த எந்த செலவும் இல்லை.",
    kh_help: "புரியவில்லை. இப்படிச் சொல்லுங்கள்: டீ இருபது, ஆட்டோ ஐம்பது.",
    "kh_cat_khana": "உணவு",
    "kh_cat_rashan": "மளிகை",
    "kh_cat_doodh-sabzi": "பால்-காய்கறி",
    "kh_cat_ghar": "வீடு",
    "kh_cat_bijli-paani": "மின்சாரம்-தண்ணீர்",
    "kh_cat_phone-recharge": "போன் ரீசார்ஜ்",
    "kh_cat_safar": "பயணம்",
    "kh_cat_dawai": "மருந்து",
    "kh_cat_padhai": "படிப்பு",
    "kh_cat_kapde": "துணி",
    "kh_cat_tyohar": "பண்டிகை",
    "kh_cat_udhaar-diya": "கொடுத்த கடன்",
    "kh_cat_other": "மற்றவை",
  },
  "te-IN": {
    greeting: "నమస్కారం! నేను ఒక AI ఖాతా సహాయకుడిని. బటన్ నొక్కి మాట్లాడండి, ఉదాహరణకు: రమేష్ మూడు వందల నలభై అప్పు.",
    cr: "అప్పు రాశాను: {name}, {amt}.",
    pay: "జమ రాశాను: {name}, {amt}.",
    fixed: "సరిచేశాను.",
    crS: "{name}, {amt} అప్పు.",
    payS: "{name}, {amt} జమ.",
    bal: "మొత్తం బాకీ {amt}.",
    balZero: "లెక్క సరిగ్గా ఉంది.",
    balNeg: "{amt} ఎక్కువ జమ అయింది.",
    total: "మొత్తం బాకీ, {name}: {amt}.",
    totalZero: "{name}: లెక్క సరిగ్గా ఉంది.",
    totalNeg: "{name}: {amt} ఎక్కువ జమ అయింది.",
    which: "ఏ {first}? {list}?",
    or: " లేదా ",
    unknown: "{name} పేరుతో ఖాతా దొరకలేదు.",
    nothing: "సరిచేయడానికి ఎంట్రీ ఏదీ లేదు.",
    today: "ఈ రోజు {amt} అప్పు ఇచ్చారు, {count} ఎంట్రీలు.",
    help: "అర్థం కాలేదు. ఇలా చెప్పండి: రమేష్ మూడు వందల నలభై అప్పు.",
    again: "మళ్లీ చెప్పండి.",
    ask_amount: "ఎన్ని రూపాయలు?",
    ask_name: "ఎవరిది?",
    ask_new_customer: "కొత్త కస్టమర్ {name} ను చేర్చమంటారా?",
    cancelled: "సరే, ఏమీ రాయలేదు.",
    removed: "{name}, {amt} తొలగించాను.",
    nothing_rm: "తొలగించడానికి ఎంట్రీ ఏదీ లేదు.",
    kh_item: "{item} {amt}.",
    kh_split: "{item} {amt}, మీ వాటా {mine}, {with} నుండి {other} రావాలి.",
    kh_added_total: "ఈ రోజు మొత్తం ఖర్చు {amt}.",
    kh_corrected: "సరిచేశాను. {item} {amt}. ఈ రోజు మొత్తం ఖర్చు {total}.",
    kh_today: "ఈ రోజు {amt} ఖర్చయింది, {count} వస్తువులు.",
    kh_month: "ఈ నెల {amt} ఖర్చయింది, {count} వస్తువులు.",
    kh_category: "ఈ నెల {category} మీద {amt} ఖర్చయింది.",
    kh_nothing: "సరిచేయడానికి ఖర్చు ఏదీ లేదు.",
    kh_help: "అర్థం కాలేదు. ఇలా చెప్పండి: టీ ఇరవై, ఆటో యాభై.",
    "kh_cat_khana": "తిండి",
    "kh_cat_rashan": "సరుకులు",
    "kh_cat_doodh-sabzi": "పాలు-కూరగాయలు",
    "kh_cat_ghar": "ఇల్లు",
    "kh_cat_bijli-paani": "కరెంటు-నీళ్లు",
    "kh_cat_phone-recharge": "ఫోన్ రీఛార్జ్",
    "kh_cat_safar": "ప్రయాణం",
    "kh_cat_dawai": "మందులు",
    "kh_cat_padhai": "చదువు",
    "kh_cat_kapde": "బట్టలు",
    "kh_cat_tyohar": "పండుగ",
    "kh_cat_udhaar-diya": "ఇచ్చిన అప్పు",
    "kh_cat_other": "ఇతరం",
  },
  "ml-IN": {
    greeting: "നമസ്കാരം! ഞാൻ ഒരു AI കണക്ക് സഹായിയാണ്. ബട്ടൺ അമർത്തി സംസാരിക്കൂ, ഉദാഹരണത്തിന്: രമേഷ് മുന്നൂറ്റി നാൽപ്പത് കടം.",
    cr: "കടം എഴുതി: {name}, {amt}.",
    pay: "വരവ് എഴുതി: {name}, {amt}.",
    fixed: "തിരുത്തി.",
    crS: "{name}, {amt} കടം.",
    payS: "{name}, {amt} വരവ്.",
    bal: "ആകെ ബാക്കി {amt}.",
    balZero: "കണക്ക് ശരിയാണ്.",
    balNeg: "{amt} അധികം അടച്ചിട്ടുണ്ട്.",
    total: "ആകെ ബാക്കി, {name}: {amt}.",
    totalZero: "{name}: കണക്ക് ശരിയാണ്.",
    totalNeg: "{name}: {amt} അധികം അടച്ചിട്ടുണ്ട്.",
    which: "ഏത് {first}? {list}?",
    or: " അല്ലെങ്കിൽ ",
    unknown: "{name} എന്ന പേരിൽ അക്കൗണ്ട് കണ്ടില്ല.",
    nothing: "തിരുത്താൻ എൻട്രി ഒന്നുമില്ല.",
    today: "ഇന്ന് {amt} കടം നൽകി, {count} എൻട്രികൾ.",
    help: "മനസ്സിലായില്ല. ഇങ്ങനെ പറയൂ: രമേഷ് മുന്നൂറ്റി നാൽപ്പത് കടം.",
    again: "ഒന്നുകൂടി പറയൂ.",
    ask_amount: "എത്ര രൂപ?",
    ask_name: "ആരുടേത്?",
    ask_new_customer: "പുതിയ ഉപഭോക്താവ് {name} ചേർക്കട്ടേ?",
    cancelled: "ശരി, ഒന്നും എഴുതിയില്ല.",
    removed: "{name}, {amt} നീക്കം ചെയ്തു.",
    nothing_rm: "നീക്കാൻ എൻട്രി ഒന്നുമില്ല.",
    kh_item: "{item} {amt}.",
    kh_split: "{item} {amt}, നിങ്ങളുടെ വിഹിതം {mine}, {with} ൽ നിന്ന് {other} കിട്ടാനുണ്ട്.",
    kh_added_total: "ഇന്നത്തെ ആകെ ചെലവ് {amt}.",
    kh_corrected: "തിരുത്തി. {item} {amt}. ഇന്നത്തെ ആകെ ചെലവ് {total}.",
    kh_today: "ഇന്ന് {amt} ചെലവായി, {count} സാധനങ്ങൾ.",
    kh_month: "ഈ മാസം {amt} ചെലവായി, {count} സാധനങ്ങൾ.",
    kh_category: "ഈ മാസം {category} ൽ {amt} ചെലവായി.",
    kh_nothing: "തിരുത്താൻ ചെലവൊന്നുമില്ല.",
    kh_help: "മനസ്സിലായില്ല. ഇങ്ങനെ പറയൂ: ചായ ഇരുപത്, ഓട്ടോ അമ്പത്.",
    "kh_cat_khana": "ഭക്ഷണം",
    "kh_cat_rashan": "റേഷൻ",
    "kh_cat_doodh-sabzi": "പാൽ-പച്ചക്കറി",
    "kh_cat_ghar": "വീട്",
    "kh_cat_bijli-paani": "കറന്റ്-വെള്ളം",
    "kh_cat_phone-recharge": "ഫോൺ റീചാർജ്",
    "kh_cat_safar": "യാത്ര",
    "kh_cat_dawai": "മരുന്ന്",
    "kh_cat_padhai": "പഠനം",
    "kh_cat_kapde": "വസ്ത്രം",
    "kh_cat_tyohar": "ആഘോഷം",
    "kh_cat_udhaar-diya": "കൊടുത്ത കടം",
    "kh_cat_other": "മറ്റുള്ളവ",
  },
  "mr-IN": {
    greeting: "नमस्कार! मी एक AI खाते सहाय्यक आहे. बटण दाबून बोला, उदाहरणार्थ: रमेश यांचे तीनशे चाळीस उधार.",
    cr: "{name} यांचे {amt} उधार लिहिले.",
    pay: "{name} यांच्याकडून {amt} जमा.",
    fixed: "दुरुस्त केले.",
    crS: "{name} यांचे {amt} उधार.",
    payS: "{name} यांच्याकडून {amt} जमा.",
    bal: "एकूण बाकी {amt}.",
    balZero: "हिशोब बरोबर आहे.",
    balNeg: "{amt} जास्त जमा आहेत.",
    total: "{name} यांची एकूण बाकी {amt}.",
    totalZero: "{name} यांचा हिशोब बरोबर आहे.",
    totalNeg: "{name} यांचे {amt} जास्त जमा आहेत.",
    which: "कोणते {first}? {list}?",
    or: " किंवा ",
    unknown: "{name} नावाचे खाते सापडले नाही.",
    nothing: "दुरुस्त करण्यासाठी कोणतीही एंट्री नाही.",
    today: "आज {amt} उधार दिले, {count} एंट्री.",
    help: "समजले नाही. असे बोला: रमेश यांचे तीनशे चाळीस उधार.",
    again: "पुन्हा बोला.",
    ask_amount: "किती रुपये?",
    ask_name: "कोणाचे?",
    ask_new_customer: "नवीन ग्राहक {name} तयार करू का?",
    cancelled: "ठीक आहे, काही लिहिले नाही.",
    removed: "{name} चे {amt} काढून टाकले.",
    nothing_rm: "काढण्यासाठी कोणतीही एंट्री नाही.",
    kh_item: "{item} {amt}.",
    kh_split: "{item} {amt}, तुमचा वाटा {mine}, {with} कडून {other} घ्यायचे आहेत.",
    kh_added_total: "आजचा एकूण खर्च {amt}.",
    kh_corrected: "दुरुस्त केले. {item} {amt}. आजचा एकूण खर्च {total}.",
    kh_today: "आज {amt} खर्च झाला, {count} वस्तू.",
    kh_month: "या महिन्यात {amt} खर्च झाला, {count} वस्तू.",
    kh_category: "या महिन्यात {category} वर {amt} खर्च झाला.",
    kh_nothing: "दुरुस्त करण्यासारखा खर्च नाही.",
    kh_help: "समजले नाही. असे बोला: चहा वीस, रिक्षा पन्नास.",
    "kh_cat_khana": "खाणे-पिणे",
    "kh_cat_rashan": "रेशन",
    "kh_cat_doodh-sabzi": "दूध-भाजी",
    "kh_cat_ghar": "घर",
    "kh_cat_bijli-paani": "वीज-पाणी",
    "kh_cat_phone-recharge": "फोन रिचार्ज",
    "kh_cat_safar": "प्रवास",
    "kh_cat_dawai": "औषध",
    "kh_cat_padhai": "शिक्षण",
    "kh_cat_kapde": "कपडे",
    "kh_cat_tyohar": "सण",
    "kh_cat_udhaar-diya": "दिलेले उधार",
    "kh_cat_other": "इतर",
  },
  "bn-IN": {
    greeting: "নমস্কার! আমি একটি AI খাতা সহকারী। বোতাম চেপে বলুন, যেমন: রমেশের তিনশো চল্লিশ টাকা বাকি।",
    cr: "{name} এর {amt} বাকি লিখলাম।",
    pay: "{name} এর কাছ থেকে {amt} জমা।",
    fixed: "ঠিক করলাম।",
    crS: "{name} এর {amt} বাকি।",
    payS: "{name} এর কাছ থেকে {amt} জমা।",
    bal: "মোট বাকি {amt}।",
    balZero: "হিসাব মিলে গেছে।",
    balNeg: "{amt} বেশি জমা আছে।",
    total: "{name} এর মোট বাকি {amt}।",
    totalZero: "{name} এর হিসাব মিলে গেছে।",
    totalNeg: "{name} এর {amt} বেশি জমা আছে।",
    which: "কোন {first}? {list}?",
    or: " নাকি ",
    unknown: "{name} নামে কোনো খাতা পাওয়া যায়নি।",
    nothing: "ঠিক করার মতো কোনো এন্ট্রি নেই।",
    today: "আজ {amt} বাকি দেওয়া হয়েছে, {count}টি এন্ট্রি।",
    help: "বুঝতে পারিনি। এভাবে বলুন: রমেশের তিনশো চল্লিশ টাকা বাকি।",
    again: "আবার বলুন।",
    ask_amount: "কত টাকা?",
    ask_name: "কার?",
    ask_new_customer: "নতুন গ্রাহক {name} যোগ করব?",
    cancelled: "ঠিক আছে, কিছু লেখা হয়নি।",
    removed: "{name}, {amt} মুছে ফেলেছি।",
    nothing_rm: "মুছতে কোনো এন্ট্রি নেই।",
    kh_item: "{item} {amt}।",
    kh_split: "{item} {amt}, আপনার ভাগ {mine}, {with} এর কাছ থেকে {other} পাবেন।",
    kh_added_total: "আজকের মোট খরচ {amt}।",
    kh_corrected: "ঠিক করলাম। {item} {amt}। আজকের মোট খরচ {total}।",
    kh_today: "আজ {amt} খরচ হয়েছে, {count}টি জিনিস।",
    kh_month: "এই মাসে {amt} খরচ হয়েছে, {count}টি জিনিস।",
    kh_category: "এই মাসে {category}-এ {amt} খরচ হয়েছে।",
    kh_nothing: "ঠিক করার মতো কোনো খরচ নেই।",
    kh_help: "বুঝতে পারিনি। এভাবে বলুন: চা কুড়ি, অটো পঞ্চাশ।",
    "kh_cat_khana": "খাওয়া-দাওয়া",
    "kh_cat_rashan": "রেশন",
    "kh_cat_doodh-sabzi": "দুধ-সবজি",
    "kh_cat_ghar": "বাড়ি",
    "kh_cat_bijli-paani": "বিদ্যুৎ-জল",
    "kh_cat_phone-recharge": "ফোন রিচার্জ",
    "kh_cat_safar": "যাতায়াত",
    "kh_cat_dawai": "ওষুধ",
    "kh_cat_padhai": "পড়াশোনা",
    "kh_cat_kapde": "জামাকাপড়",
    "kh_cat_tyohar": "উৎসব",
    "kh_cat_udhaar-diya": "দেওয়া ধার",
    "kh_cat_other": "অন্যান্য",
  },
  "gu-IN": {
    greeting: "નમસ્તે! હું એક AI ખાતા સહાયક છું. બટન દબાવીને બોલો, જેમ કે: રમેશના ત્રણસો ચાળીસ ઉધાર.",
    cr: "{name} ના {amt} ઉધાર લખ્યા.",
    pay: "{name} પાસેથી {amt} જમા.",
    fixed: "સુધાર્યું.",
    crS: "{name} ના {amt} ઉધાર.",
    payS: "{name} પાસેથી {amt} જમા.",
    bal: "કુલ બાકી {amt}.",
    balZero: "હિસાબ બરાબર છે.",
    balNeg: "{amt} વધારે જમા છે.",
    total: "{name} ના કુલ બાકી {amt}.",
    totalZero: "{name} નો હિસાબ બરાબર છે.",
    totalNeg: "{name} ના {amt} વધારે જમા છે.",
    which: "કયા {first}? {list}?",
    or: " કે ",
    unknown: "{name} નામનું ખાતું મળ્યું નથી.",
    nothing: "સુધારવા માટે કોઈ એન્ટ્રી નથી.",
    today: "આજે {amt} ઉધાર ગયા, {count} એન્ટ્રી.",
    help: "સમજાયું નહીં. આમ બોલો: રમેશના ત્રણસો ચાળીસ ઉધાર.",
    again: "ફરી બોલો.",
    ask_amount: "કેટલા રૂપિયા?",
    ask_name: "કોનું?",
    ask_new_customer: "નવો ગ્રાહક {name} ઉમેરું?",
    cancelled: "ઠીક છે, કંઈ લખ્યું નથી.",
    removed: "{name} ના {amt} કાઢી નાખ્યા.",
    nothing_rm: "કાઢવા માટે કોઈ એન્ટ્રી નથી.",
    kh_item: "{item} {amt}.",
    kh_split: "{item} {amt}, ਤੁਹਾਡਾ ਹਿੱਸਾ {mine}, {with} ਤੋਂ {other} ਲੈਣੇ ਹਨ।",
    kh_added_total: "ਅੱਜ ਦਾ ਕੁੱਲ ਖਰਚ {amt}।",
    kh_corrected: "ਠੀਕ ਕਰ ਦਿੱਤਾ। {item} {amt}। ਅੱਜ ਦਾ ਕੁੱਲ ਖਰਚ {total}।",
    kh_today: "ਅੱਜ {amt} ਖਰਚ ਹੋਇਆ, {count} ਚੀਜ਼ਾਂ।",
    kh_month: "ਇਸ ਮਹੀਨੇ {amt} ਖਰਚ ਹੋਇਆ, {count} ਚੀਜ਼ਾਂ।",
    kh_category: "ਇਸ ਮਹੀਨੇ {category} ਤੇ {amt} ਖਰਚ ਹੋਇਆ।",
    kh_nothing: "ਠੀਕ ਕਰਨ ਲਈ ਕੋਈ ਖਰਚ ਨਹੀਂ ਹੈ।",
    kh_help: "ਸਮਝ ਨਹੀਂ ਆਇਆ। ਇੰਝ ਬੋਲੋ: ਚਾਹ ਵੀਹ, ਆਟੋ ਪੰਜਾਹ।",
    "kh_cat_khana": "ਖਾਣਾ-ਪੀਣਾ",
    "kh_cat_rashan": "ਰਾਸ਼ਨ",
    "kh_cat_doodh-sabzi": "ਦੁੱਧ-ਸਬਜ਼ੀ",
    "kh_cat_ghar": "ਘਰ",
    "kh_cat_bijli-paani": "ਬਿਜਲੀ-ਪਾਣੀ",
    "kh_cat_phone-recharge": "ਫ਼ੋਨ ਰੀਚਾਰਜ",
    "kh_cat_safar": "ਸਫ਼ਰ",
    "kh_cat_dawai": "ਦਵਾਈ",
    "kh_cat_padhai": "ਪੜ੍ਹਾਈ",
    "kh_cat_kapde": "ਕੱਪੜੇ",
    "kh_cat_tyohar": "ਤਿਓਹਾਰ",
    "kh_cat_udhaar-diya": "ਦਿੱਤਾ ਉਧਾਰ",
    "kh_cat_other": "ਹੋਰ",
  },
  "pa-IN": {
    greeting: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਇੱਕ AI ਖਾਤਾ ਸਹਾਇਕ ਹਾਂ। ਬਟਨ ਦਬਾ ਕੇ ਬੋਲੋ, ਜਿਵੇਂ: ਰਮੇਸ਼ ਦਾ ਤਿੰਨ ਸੌ ਚਾਲੀ ਉਧਾਰ।",
    cr: "{name} ਦਾ {amt} ਉਧਾਰ ਲਿਖ ਲਿਆ।",
    pay: "{name} ਤੋਂ {amt} ਜਮ੍ਹਾ।",
    fixed: "ਠੀਕ ਕਰ ਦਿੱਤਾ।",
    crS: "{name} ਦਾ {amt} ਉਧਾਰ।",
    payS: "{name} ਤੋਂ {amt} ਜਮ੍ਹਾ।",
    bal: "ਕੁੱਲ ਬਕਾਇਆ {amt}।",
    balZero: "ਹਿਸਾਬ ਬਰਾਬਰ ਹੈ।",
    balNeg: "{amt} ਵੱਧ ਜਮ੍ਹਾ ਹਨ।",
    total: "{name} ਦਾ ਕੁੱਲ ਬਕਾਇਆ {amt}।",
    totalZero: "{name} ਦਾ ਹਿਸਾਬ ਬਰਾਬਰ ਹੈ।",
    totalNeg: "{name} ਦੇ {amt} ਵੱਧ ਜਮ੍ਹਾ ਹਨ।",
    which: "ਕਿਹੜਾ {first}? {list}?",
    or: " ਜਾਂ ",
    unknown: "{name} ਨਾਂ ਦਾ ਖਾਤਾ ਨਹੀਂ ਮਿਲਿਆ।",
    nothing: "ਠੀਕ ਕਰਨ ਲਈ ਕੋਈ ਐਂਟਰੀ ਨਹੀਂ ਹੈ।",
    today: "ਅੱਜ {amt} ਉਧਾਰ ਗਿਆ, {count} ਐਂਟਰੀਆਂ।",
    help: "ਸਮਝ ਨਹੀਂ ਆਇਆ। ਇੰਝ ਬੋਲੋ: ਰਮੇਸ਼ ਦਾ ਤਿੰਨ ਸੌ ਚਾਲੀ ਉਧਾਰ।",
    again: "ਦੁਬਾਰਾ ਬੋਲੋ।",
    ask_amount: "ਕਿੰਨੇ ਰੁਪਏ?",
    ask_name: "ਕਿਸਦਾ?",
    ask_new_customer: "ਨਵਾਂ ਗਾਹਕ {name} ਬਣਾਵਾਂ?",
    cancelled: "ਠੀਕ ਹੈ, ਕੁਝ ਨਹੀਂ ਲਿਖਿਆ।",
    removed: "{name} ਦੇ {amt} ਹਟਾ ਦਿੱਤੇ।",
    nothing_rm: "ਹਟਾਉਣ ਲਈ ਕੋਈ ਐਂਟਰੀ ਨਹੀਂ ਹੈ।",
    kh_item: "{item} {amt}.",
    kh_split: "{item} {amt}, તમારો ભાગ {mine}, {with} પાસેથી {other} લેવાના છે.",
    kh_added_total: "આજનો કુલ ખર્ચ {amt}.",
    kh_corrected: "સુધાર્યું. {item} {amt}. આજનો કુલ ખર્ચ {total}.",
    kh_today: "આજે {amt} ખર્ચ થયો, {count} વસ્તુ.",
    kh_month: "આ મહિને {amt} ખર્ચ થયો, {count} વસ્તુ.",
    kh_category: "આ મહિને {category} પર {amt} ખર્ચ થયો.",
    kh_nothing: "સુધારવા માટે કોઈ ખર્ચ નથી.",
    kh_help: "સમજાયું નહીં. આમ બોલો: ચા વીસ, ઓટો પચાસ.",
    "kh_cat_khana": "ખાવાપીવાનું",
    "kh_cat_rashan": "રાશન",
    "kh_cat_doodh-sabzi": "દૂધ-શાક",
    "kh_cat_ghar": "ઘર",
    "kh_cat_bijli-paani": "વીજળી-પાણી",
    "kh_cat_phone-recharge": "ફોન રિચાર્જ",
    "kh_cat_safar": "મુસાફરી",
    "kh_cat_dawai": "દવા",
    "kh_cat_padhai": "ભણતર",
    "kh_cat_kapde": "કપડાં",
    "kh_cat_tyohar": "તહેવાર",
    "kh_cat_udhaar-diya": "આપેલી ઉધાર",
    "kh_cat_other": "બીજું",
  },
};

// A machine pack missing any key (a failed translation) falls back to hi-IN for that key.
const pack = (lang: string): Pack => {
  const own: Partial<Pack> | undefined = PACKS[lang] ?? (machinePacks as unknown as Record<string, Partial<Pack>>)[lang];
  return own ? { ...PACKS["hi-IN"], ...own } : PACKS["hi-IN"];
};

// Indian grouping: 1,25,000
export function money(n: number): string {
  const s = String(Math.abs(Math.round(n)));
  const head = s.slice(0, -3);
  const grouped = head ? head.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + s.slice(-3) : s;
  return "₹" + grouped;
}

function fill(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

function balancePhrase(p: Pack, name: string | null, bal: number): string {
  const amt = money(bal);
  if (name === null) return bal > 0 ? fill(p.bal, { amt }) : bal === 0 ? p.balZero : fill(p.balNeg, { amt });
  return bal > 0
    ? fill(p.total, { name, amt })
    : bal === 0
      ? fill(p.totalZero, { name })
      : fill(p.totalNeg, { name, amt });
}

export function say(reply: Reply | KharchaReply, lang: string): string {
  const p = pack(lang);
  switch (reply.key) {
    case "done":
      return doneLine(lang);
    case "can":
      return canLine(lang);
    case "shop":
      return balancePhrase(p, null, reply.due);
    case "renamed":
      return `${p.fixed} ${reply.name}`;
    case "history":
      return [balancePhrase(p, reply.name, reply.balance), ...reply.items.map((i) => fill(i.direction === "credit" ? p.crS : p.payS, { name: reply.name, amt: money(i.amount) }))].join(" ");
    case "kh_removed":
      return fill(p.removed, { name: reply.item, amt: money(reply.amount) });
    case "advice":
    case "need":
      return sayAdvice(reply, lang, money);
    case "collect":
    case "period":
    case "promised":
    case "closed":
      return sayCollect(reply, lang, money);
    case "kh_settled":
    case "kh_owed":
      return sayFriends(reply, lang, money);
    case "kh_added": {
      const lines = reply.items.map((it) =>
        it.with !== undefined && it.myShare !== undefined
          ? fill(p.kh_split, {
              item: it.item,
              amt: money(it.amount),
              mine: money(it.myShare),
              with: it.with,
              other: money(it.amount - it.myShare),
            })
          : fill(p.kh_item, { item: it.item, amt: money(it.amount) }),
      );
      lines.push(fill(p.kh_added_total, { amt: money(reply.todayTotal) }));
      return lines.join(" ");
    }
    case "kh_corrected":
      return fill(p.kh_corrected, { item: reply.item, amt: money(reply.amount), total: money(reply.todayTotal) });
    case "kh_today":
      return fill(p.kh_today, { amt: money(reply.amount), count: reply.count });
    case "kh_month":
      return fill(p.kh_month, { amt: money(reply.amount), count: reply.count });
    case "kh_category":
      return fill(p.kh_category, {
        category: (p as unknown as Record<string, string>)[`kh_cat_${reply.category}`] ?? p["kh_cat_other"],
        amt: money(reply.amount),
      });
    case "kh_nothing":
      return p.kh_nothing;
    case "kh_help":
      return p.kh_help;
    case "added": {
      const lines = reply.items.map((it) =>
        fill(it.direction === "credit" ? p.cr : p.pay, { name: it.name, amt: money(it.amount) }),
      );
      const last = new Map<string, number>();
      for (const it of reply.items) last.set(it.name, it.balance);
      const single = last.size === 1;
      for (const [name, bal] of last) lines.push(balancePhrase(p, single ? null : name, bal));
      if (reply.waited) lines.push(waitedLine(lang, reply.waited));
      return lines.join(" ");
    }
    case "corrected": {
      const line = fill(reply.direction === "credit" ? p.crS : p.payS, { name: reply.name, amt: money(reply.amount) });
      return `${p.fixed} ${line} ${balancePhrase(p, null, reply.balance)}`;
    }
    case "total":
      return balancePhrase(p, reply.name, reply.balance);
    case "today":
      return fill(p.today, { amt: money(reply.amount), count: reply.count });
    case "which": {
      const first = (reply.names[0] ?? "").split(" ")[0];
      return fill(p.which, { first, list: reply.names.join(p.or) });
    }
    case "ask_new_customer":
      return fill(p.ask_new_customer, { name: reply.names.join(", ") });
    case "cancelled":
      return p.cancelled;
    case "ask_amount":
      return p.ask_amount;
    case "ask_name":
      return p.ask_name;
    case "again":
      return p.again;
    case "unknown":
      return fill(p.unknown, { name: reply.name });
    case "nothing_to_fix":
      return p.nothing;
    case "removed":
      return fill(p.removed, { name: reply.name, amt: money(reply.amount) });
    case "nothing_to_remove":
      return p.nothing_rm;
    case "help":
      return p.help;
  }
}

export function greeting(lang: string): string {
  return pack(lang).greeting;
}
