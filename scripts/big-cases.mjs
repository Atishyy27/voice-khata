// The lines of the big check, shared by the typed run (big-check.mjs) and the spoken run (big-voice.ts). ONLY=xx keeps one language.
export const day = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const back = (o) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() - o * 864e5));
let n = 0;
const E = (name, amount) => ({ id: "s" + ++n, name, nameKey: name.toLowerCase(), amount, direction: "credit", date: back(9), at: back(9) + "T10:00:00Z" });
export const SEED = [E("Mohan Verma", 3000), E("Sunita", 2500), E("Raju", 2000), E("Lakshmi", 4000)];
const KEYS = ["mohan verma", "sunita", "raju", "lakshmi"];

// Names as a speech service writes them in each script, and two plain sentences per language.
const L = {
  hi: { names: ["Mohan", "Sunita", "Raju", "Lakshmi"], cr: "{p} ko {n} rupaye udhaar likho", pay: "{p} ne {n} rupaye diye", ask: "{p} ko {n} ka udhaar doon?", cr2: "{p} ka {n} udhaar", pay2: "{p} se {n} rupaye mil gaye" },
  hd: { code: "hi", names: ["मोहन", "सुनीता", "राजू", "लक्ष्मी"], cr: "{p} को {n} रुपये उधार लिखो", pay: "{p} ने {n} रुपये दिए", ask: "{p} को {n} रुपये उधार दूँ क्या?", cr2: "{p} का {n} रुपये उधार", pay2: "{p} से {n} रुपये मिले" },
  en: { names: ["Mohan", "Sunita", "Raju", "Lakshmi"], cr: "{p} took goods for {n} rupees on credit", pay: "{p} paid {n} rupees", ask: "Should I give {p} {n} rupees on credit?", cr2: "Write {n} rupees credit for {p}", pay2: "Got {n} rupees from {p}" },
  mr: { names: ["मोहन", "सुनीता", "राजू", "लक्ष्मी"], cr: "{p}ला {n} रुपये उधार लिहा", pay: "{p}ने {n} रुपये दिले", ask: "{p}ला {n} रुपये उधार देऊ का?", cr2: "{p}चे {n} रुपये उधार", pay2: "{p}कडून {n} रुपये मिळाले" },
  gu: { names: ["મોહન", "સુનીતા", "રાજુ", "લક્ષ્મી"], cr: "{p}ને {n} રૂપિયા ઉધાર લખો", pay: "{p}એ {n} રૂપિયા આપ્યા", ask: "{p}ને {n} રૂપિયા ઉધાર આપું?", cr2: "{p}ના {n} રૂપિયા ઉધાર", pay2: "{p} પાસેથી {n} રૂપિયા મળ્યા" },
  bn: { names: ["মোহন", "সুনীতা", "রাজু", "লক্ষ্মী"], cr: "{p}কে {n} টাকা ধার লেখো", pay: "{p} {n} টাকা দিয়েছে", ask: "{p}কে কি {n} টাকা ধার দেব?", cr2: "{p}র {n} টাকা বাকি লেখো", pay2: "{p}র থেকে {n} টাকা পেলাম" },
  pa: { names: ["ਮੋਹਨ", "ਸੁਨੀਤਾ", "ਰਾਜੂ", "ਲਕਸ਼ਮੀ"], cr: "{p} ਨੂੰ {n} ਰੁਪਏ ਉਧਾਰ ਲਿਖੋ", pay: "{p} ਨੇ {n} ਰੁਪਏ ਦਿੱਤੇ", ask: "ਕੀ ਮੈਂ {p} ਨੂੰ {n} ਰੁਪਏ ਉਧਾਰ ਦੇਵਾਂ?", cr2: "{p} ਦਾ {n} ਰੁਪਏ ਉਧਾਰ", pay2: "{p} ਤੋਂ {n} ਰੁਪਏ ਮਿਲੇ" },
  ta: { names: ["மோகன்", "சுனிதா", "ராஜு", "லட்சுமி"], cr: "{p}க்கு {n} ரூபாய் கடன் எழுது", pay: "{p} {n} ரூபாய் கொடுத்தார்", ask: "{p}க்கு {n} ரூபாய் கடன் கொடுக்கலாமா?", cr2: "{p} பெயரில் {n} ரூபாய் கடன்", pay2: "{p}யிடம் இருந்து {n} ரூபாய் வந்தது" },
  te: { names: ["మోహన్", "సునీత", "రాజు", "లక్ష్మి"], cr: "{p}కి {n} రూపాయలు అప్పు రాయి", pay: "{p} {n} రూపాయలు ఇచ్చాడు", ask: "{p}కి {n} రూపాయలు అప్పు ఇవ్వాలా?", cr2: "{p} పేరు మీద {n} రూపాయలు బాకీ", pay2: "{p} నుండి {n} రూపాయలు వచ్చాయి" },
  kn: { names: ["ಮೋಹನ್", "ಸುನೀತಾ", "ರಾಜು", "ಲಕ್ಷ್ಮಿ"], cr: "{p}ಗೆ {n} ರೂಪಾಯಿ ಸಾಲ ಬರೆಯಿರಿ", pay: "{p} {n} ರೂಪಾಯಿ ಕೊಟ್ಟರು", ask: "{p}ಗೆ {n} ರೂಪಾಯಿ ಸಾಲ ಕೊಡಲೇ?", cr2: "{p} ಹೆಸರಿಗೆ {n} ರೂಪಾಯಿ ಬಾಕಿ", pay2: "{p}ಯಿಂದ {n} ರೂಪಾಯಿ ಬಂತು" },
  ml: { names: ["മോഹൻ", "സുനിത", "രാജു", "ലക്ഷ്മി"], cr: "{p}ക്ക് {n} രൂപ കടം എഴുതൂ", pay: "{p} {n} രൂപ തന്നു", ask: "{p}ക്ക് {n} രൂപ കടം കൊടുക്കണോ?", cr2: "{p}ന്റെ പേരിൽ {n} രൂപ കടം", pay2: "{p}യിൽ നിന്ന് {n} രൂപ കിട്ടി" },
  or: { names: ["ମୋହନ", "ସୁନୀତା", "ରାଜୁ", "ଲକ୍ଷ୍ମୀ"], cr: "{p}କୁ {n} ଟଙ୍କା ଉଧାର ଲେଖ", pay: "{p} {n} ଟଙ୍କା ଦେଲେ", ask: "{p}କୁ {n} ଟଙ୍କା ଉଧାର ଦେବି କି?", cr2: "{p} ନାମରେ {n} ଟଙ୍କା ଉଧାର", pay2: "{p}ଠାରୁ {n} ଟଙ୍କା ପାଇଲି" },
};
const AMOUNTS = [40, 75, 90, 120, 160, 250, 300, 380, 420, 500, 560, 640, 700, 850, 900, 1000, 1200, 1450, 35, 60, 110, 135, 180, 220, 275, 340, 450, 480, 520, 600, 725, 800, 950, 1100, 1600, 2400];
// Amounts said in words, the way the counter says them.
const WORDS = [["dhai sau", 250], ["saadhe teen sau", 350], ["derh hazaar", 1500], ["pauna do sau", 175], ["sava sau", 125], ["do hazaar", 2000], ["paanch sau", 500], ["assi", 80], ["saath", 60], ["saadhe chaar sau", 450], ["dedh sau", 150], ["ek hazaar do sau", 1200]];
const EWORDS = [["two hundred and fifty", 250], ["one thousand five hundred", 1500], ["eighty", 80], ["three hundred", 300], ["four hundred and fifty", 450], ["twelve hundred", 1200]];

const fill = (t, p, a) => t.replace("{p}", p).replace("{n}", a);
export const cases = []; // [lang, text, want] ; want: [kind, key, amount] or null for "write nothing"
for (const [k, l] of Object.entries(L)) {
  if (process.env.ONLY && (l.code ?? k) !== process.env.ONLY) continue;
  AMOUNTS.forEach((a, i) => {
    const p = i % 4;
    cases.push([l.code ?? k, fill(l.cr, l.names[p], a), ["credit", KEYS[p], a]]);
    cases.push([l.code ?? k, fill(l.pay, l.names[(p + 1) % 4], a), ["payment", KEYS[(p + 1) % 4], a]]);
    if (i % 3 === 0) cases.push([l.code ?? k, fill(l.ask, l.names[(p + 2) % 4], a), null]);
    cases.push([l.code ?? k, fill(l.cr2, l.names[(p + 3) % 4], a), ["credit", KEYS[(p + 3) % 4], a]]);
    cases.push([l.code ?? k, fill(l.pay2, l.names[(p + 2) % 4], a), ["payment", KEYS[(p + 2) % 4], a]]);
  });
}
if (!process.env.ONLY || process.env.ONLY === "hi") WORDS.forEach(([wd, a], i) => {
  cases.push(["hi", fill(L.hi.cr, L.hi.names[i % 4], wd), ["credit", KEYS[i % 4], a]]);
  cases.push(["hi", fill(L.hi.pay, L.hi.names[(i + 1) % 4], wd), ["payment", KEYS[(i + 1) % 4], a]]);
});
if (!process.env.ONLY || process.env.ONLY === "en") EWORDS.forEach(([wd, a], i) => {
  cases.push(["en", fill(L.en.cr, L.en.names[i % 4], wd), ["credit", KEYS[i % 4], a]]);
  cases.push(["en", fill(L.en.pay, L.en.names[(i + 1) % 4], wd), ["payment", KEYS[(i + 1) % 4], a]]);
});


// Languages Bulbul has no voice for, spoken through the nearest one (Maithili and Bhojpuri through Hindi, Assamese
// through Bengali). Kept apart from the 11: SISTER=1 runs only these.
const SIS = {
  mai: { names: ["मोहन", "सुनीता", "राजू", "लक्ष्मी"], cr: "{p}केँ {n} टाका उधार लिखू", pay: "{p} {n} टाका देलनि" },
  bho: { names: ["मोहन", "सुनीता", "राजू", "लक्ष्मी"], cr: "{p} के {n} रुपया उधार लिख द", pay: "{p} {n} रुपया दे दिहलें" },
  as: { names: ["মোহন", "সুনীতা", "ৰাজু", "লক্ষ্মী"], cr: "{p}ক {n} টকা ধাৰ লিখক", pay: "{p}এ {n} টকা দিলে" },
};
export const sister = [];
for (const [k, l] of Object.entries(SIS)) [40, 120, 250, 380, 500, 900].forEach((a, i) => {
  sister.push([k, fill(l.cr, l.names[i % 4], a), ["credit", KEYS[i % 4], a]]);
  sister.push([k, fill(l.pay, l.names[(i + 1) % 4], a), ["payment", KEYS[(i + 1) % 4], a]]);
});
