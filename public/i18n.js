// Screen text only. What the app hears and speaks follows the language chosen for speech.
const T = {
  en: {
    sample: "Sample data", shopBtn: "Shop", speakIn: "Speak in", screenText: "Screen text", beta: "Beta, not reviewed by native speakers", exp: "Experimental", close: "Close",
    out: "out on udhaar", outSub: "{n} customers owe you. {late} is 30 days old or more.", outSub1: "1 customer owes you. {late} is 30 days old or more.", outNone: "Nobody owes you anything.",
    ageTitle: "Unpaid, by days", b0: "0-14", b1: "15-29", b2: "30-59", b3: "60+",
    ask: "Ask today", askNone: "Nobody needs asking today.", wait: "Already asked or promised", rest: "Too early to ask", clear: "All paid",
    why_old: "Unpaid for {n} days", why_promise_due: "Promised to pay by {d}", why_promised: "Will pay by {d}", why_asked: "Asked {n} days ago", why_asked0: "Asked today", why_asked1: "Asked yesterday", why_early: "Unpaid for {n} days", why_early0: "Taken today", why_early1: "Taken yesterday", why_clear: "Paid in full", why_adv: "Paid {amt} extra",
    find: "Find a customer", noMatch: "No customer with that name.", closeDay: "Close the day", today: "Today: {given} given, {got} received",
    back: "Back to all customers", owes: "owes", paidUp: "has paid in full", extra: "has paid extra",
    remindTitle: "Remind", remindLang: "Customer's language", hear: "Hear the reminder", sendWa: "Send on WhatsApp", withLink: "The message carries a link to this statement.", phone: "WhatsApp number", phoneHint: "10 digits. Leave empty to pick the contact in WhatsApp.", copy: "Copy statement link", copied: "Link copied", see: "Open statement",
    askedOn: "Last asked on {d}.", promisedBy: "Said they will pay by {d}.",
    khata: "Khata", date: "Date", udhaar: "Udhaar", jama: "Jama", 
    emptyT: "Your khata is empty", emptyB: "Hold the button and say who took what, like “Ramesh ka teen sau chalis udhaar”. It is written here and stays on this device.", pick: "Choose a customer to see their khata.",
    tryT: "Try saying, or tap", hint: "Hold, speak, let go", hintKey: "Hold the button or the space bar, speak, let go", type: "Or type it here", send: "Send", mic: "Hold to speak",
    ready: "Ready", connecting: "Connecting…", retry: "Reconnecting…", listen: "Listening", think: "Working it out", speak: "Speaking", noServer: "No answer from the server. Check the network and reload.", allowMic: "Allow the microphone, then hold again. You can also type.", slow: "The network is slow. Please say it again.", dropped: "The network dropped. This entry was not saved. Please say it again.", wait1: "Still connecting, one moment.",
    undo: "Remove", err: "Something went wrong", promiseCard: "Will pay by {d}", hideTalk: "Hide conversation",
    shopT: "Your shop", shopName: "Shop name", upi: "UPI ID for payments", upiHint: "Shown on statements so customers can pay you. Example: name@bank", upiBad: "That is not a UPI ID. It looks like name@bank.", save: "Save", saved: "Saved", csv: "Download as spreadsheet (CSV)", backup: "Download backup", restore: "Restore from backup", restored: "Khata restored", badFile: "That file is not a Voice Khata backup.", restoreAsk: "This replaces the {n} entries now in this khata.", replace: "Replace khata",
    where: "The khata is kept in this browser. Download a backup before clearing it or changing phones.", demoNote: "This is a made-up shop with made-up customers. Change anything you like.", reset: "Reset sample data", mine: "Start my own khata", demoOpen: "Open the demo shop",
    tabShop: "Shop khata", tabMine: "My money", collectT: "to collect", askFirst: "Ask {name} first", showAll: "Show all {n}", showLess: "Show fewer", remindBtn: "Remind", entryBack: "Back", openShop: "Shop settings", today1: "Today", yday: "Yesterday", took: "Took", gave: "Paid", tapSay: "Say it, or tap one", greet: "Tell me what happened at the shop",
    spentT: "Spent in {month}", spentToday: "{amt} today.", pace: "About {amt} by month end at this week’s pace.", leftHand: "{left} left your hand. The rest is with friends.", friendsT: "With friends", owesYou: "Owes you", youOwe: "You owe", whereT: "Where it went", entriesT: "Entries", yourShare: "Your share {amt}", gaveBack: "{name} gave back", mineEmptyT: "Nothing spent yet", mineEmptyB: "Say it as it happens, like “chai 20, auto 50”. Split a bill with “Rahul ke saath dinner 1200, aadha mera”.",
    triesMine: ["चाय बीस, ऑटो पचास", "राहुल के साथ डिनर बारह सौ, आधा मेरा", "राहुल ने छह सौ वापस दिए", "इस महीने कितना खर्च हुआ?"], triesOne: ["इसके खाते में दो सौ का आटा जोड़ दो", "इसने तीन सौ दिए", "ये शुक्रवार को देगा"],
    cats: { khana: "Food", rashan: "Groceries", "doodh-sabzi": "Milk, vegetables", ghar: "Home", "bijli-paani": "Electricity, water", "phone-recharge": "Phone", safar: "Travel", dawai: "Medicine", padhai: "School", kapde: "Clothes", tyohar: "Festival", "udhaar-diya": "Lent", other: "Other", wapas: "Given back" },
    backT: "Came back after asking", backSub: "within a week of asking, last 30 days", backRow: "Asked {a}, paid {p}", backNone: "Remind someone. When they pay within a week, it is counted here.",
    scanT: "Old paper khata?", scanSub: "Take a photo of a page. Check the rows, then add them.", scanGo: "Photograph a page", scanTry: "Try a sample page", scanning: "Reading the page…", scanCheck: "Check each row against the photo", scanSide: "The reader cannot see which column a number was in. Tap the side on any row that is wrong.", scanAdd: "Add {n} entries", scanNone: "No rows could be read. Try again in better light, with the page flat.", scanLimit: "That is enough pages for this hour.", scanFail: "The page could not be read. Check the network and try again.", scanDone: "{n} entries added", undoAll: "Undo", nameL: "Name", amountL: "Amount", paperNote: "from paper khata",
    shareVoice: "Share voice note", saveVoice: "Save voice note", answered: "Answered in {s} s", limitSug: "Suggested limit, slide to set yours", sayT: "Hold the ball and say", from: "from {n} people",
    newOne: "New: {name}", dropIt: "Don’t write it",
    tog_dark: "Dark", tog_hide: "Hide amounts", tog_big: "Big text", tog_sound: "Sounds", days: "{d} days old", ofN: "{n} of {m}", later: "Later", whatIfT: "What if they pay?", whatIf: "If the first {n} on your list pay, this comes home:", whatIf1: "If the first person on your list pays, this comes home:", whatPart: "{p}% of everything you are owed", lastWritten: "Just written",
    given: "Given", gotT: "Received", flowT: "Given and received", d7: "7 days", d30: "30 days", promT: "Who said they will pay", promHint: "Tap a face to open their khata.", promNone: "Say “Anil ne kaha shukravar ko dega” and it lands here.", late: "Late", lineT: "Balance over time", limitT: "This month’s limit", limitLeft: "{left} left of {of}", limitOver: "{over} over {of}", heatT: "Day by day", heatHint: "Tap a day to see what you spent.",
    f_ask: "Ask", f_wait: "Waiting", f_rest: "Too early", f_clear: "Paid", people: "Everyone", tapHold: "Tap to type, hold to speak", showAllBtn: "Clear", typeOpen: "Type",
    tries: ["आज किस से पैसे माँगूँ?", "रमेश का तीन सौ चालीस उधार लिखो", "मोहन ने पाँच सौ दिए", "अनिल ने कहा शुक्रवार को देगा"],
  },
  hi: {
    sample: "नमूना डेटा", shopBtn: "दुकान", speakIn: "बोलने की भाषा", screenText: "स्क्रीन की भाषा", beta: "Beta, अभी जाँच बाकी", exp: "प्रयोग", close: "बंद करें",
    out: "उधार बाकी है", outSub: "{n} ग्राहकों से लेने हैं। {late} तीस दिन या उससे पुराना है।", outSub1: "1 ग्राहक से लेने हैं। {late} तीस दिन या उससे पुराना है।", outNone: "किसी से कुछ लेना बाकी नहीं।",
    ageTitle: "बाकी, कितने दिन से", b0: "0-14", b1: "15-29", b2: "30-59", b3: "60+",
    ask: "आज इनसे माँगें", askNone: "आज किसी से माँगने की ज़रूरत नहीं।", wait: "पूछ चुके या वादा है", rest: "अभी जल्दी है", clear: "हिसाब बराबर",
    why_old: "{n} दिन से बाकी", why_promise_due: "{d} तक देने का वादा था", why_promised: "{d} तक देंगे", why_asked: "{n} दिन पहले पूछा", why_asked0: "आज पूछा", why_asked1: "कल पूछा", why_early: "{n} दिन से बाकी", why_early0: "आज लिया", why_early1: "कल लिया", why_clear: "पूरा दे दिया", why_adv: "{amt} ज़्यादा जमा",
    find: "ग्राहक ढूँढें", noMatch: "इस नाम का ग्राहक नहीं मिला।", closeDay: "दिन का हिसाब सुनें", today: "आज: {given} उधार गया, {got} वापस आया",
    back: "सब ग्राहक", owes: "से लेने हैं", paidUp: "का हिसाब बराबर है", extra: "का ज़्यादा जमा है",
    remindTitle: "याद दिलाएँ", remindLang: "ग्राहक की भाषा", hear: "संदेश सुनें", sendWa: "WhatsApp पर भेजें", withLink: "संदेश में इस हिसाब का लिंक भी जाएगा।", phone: "WhatsApp नंबर", phoneHint: "10 अंक। खाली छोड़ें तो WhatsApp में नाम चुनें।", copy: "हिसाब का लिंक कॉपी करें", copied: "लिंक कॉपी हो गया", see: "हिसाब खोलें",
    askedOn: "पिछली बार {d} को पूछा।", promisedBy: "{d} तक देने को कहा है।",
    khata: "खाता", date: "तारीख", udhaar: "उधार", jama: "जमा",
    emptyT: "खाता अभी खाली है", emptyB: "बटन दबाकर बोलिए किसने क्या लिया, जैसे “रमेश का तीन सौ चालीस उधार”। यहीं लिख जाएगा और इसी फ़ोन में रहेगा।", pick: "खाता देखने के लिए ग्राहक चुनें।",
    tryT: "ऐसे बोलिए, या दबाइए", hint: "दबाकर रखें, बोलें, छोड़ें", hintKey: "बटन या स्पेस बार दबाकर रखें, बोलें, छोड़ें", type: "या यहाँ लिखें", send: "भेजें", mic: "दबाकर बोलें",
    ready: "तैयार", connecting: "जुड़ रहा हूँ…", retry: "दोबारा जुड़ रहा हूँ…", listen: "सुन रहा हूँ", think: "सोच रहा हूँ", speak: "बोल रहा हूँ", noServer: "सर्वर से जवाब नहीं आया। नेटवर्क जाँचें, फिर पेज दोबारा खोलें।", allowMic: "माइक की अनुमति दें, फिर दबाएँ। लिख भी सकते हैं।", slow: "नेटवर्क धीमा है, फिर से बोलिए।", dropped: "नेटवर्क टूट गया। यह एंट्री सेव नहीं हुई, फिर से बोलिए।", wait1: "अभी जुड़ रहा हूँ, एक पल रुकें।",
    undo: "हटाएँ", err: "कुछ गड़बड़ हुई", promiseCard: "{d} तक देंगे", hideTalk: "बातचीत छिपाएँ",
    shopT: "आपकी दुकान", shopName: "दुकान का नाम", upi: "पैसे लेने का UPI ID", upiHint: "ग्राहक के हिसाब में दिखेगा। जैसे: name@bank", upiBad: "यह UPI ID नहीं है। ऐसा होता है: name@bank", save: "सेव करें", saved: "सेव हो गया", csv: "स्प्रेडशीट (CSV) डाउनलोड करें", backup: "बैकअप डाउनलोड करें", restore: "बैकअप वापस लाएँ", restored: "खाता वापस आ गया", badFile: "यह Voice Khata का बैकअप नहीं है।", restoreAsk: "अभी की {n} एंट्री हट जाएँगी।", replace: "खाता बदलें",
    where: "खाता इसी ब्राउज़र में रहता है। फ़ोन बदलने से पहले बैकअप ले लें।", demoNote: "यह बनाई हुई दुकान है, ग्राहक भी बनाए हुए हैं। जो चाहें बदलकर देखें।", reset: "नमूना डेटा रीसेट करें", mine: "अपना खाता शुरू करें", demoOpen: "डेमो दुकान खोलें",
    tabShop: "दुकान खाता", tabMine: "मेरा पैसा", collectT: "लेने हैं", askFirst: "पहले {name} से माँगें", showAll: "सब {n} देखें", showLess: "कम दिखाएँ", remindBtn: "याद दिलाएँ", entryBack: "वापस", openShop: "दुकान की सेटिंग", today1: "आज", yday: "कल", took: "लिया", gave: "दिया", tapSay: "बोलिए, या एक दबाइए", greet: "बताइए, दुकान पर क्या हुआ",
    spentT: "{month} में खर्च", spentToday: "आज {amt}।", pace: "इस हफ्ते की रफ़्तार से महीने के अंत तक लगभग {amt}।", leftHand: "जेब से {left} गए। बाकी दोस्तों के पास है।", friendsT: "दोस्तों के साथ", owesYou: "से लेने हैं", youOwe: "को देने हैं", whereT: "कहाँ गया", entriesT: "एंट्री", yourShare: "आपका हिस्सा {amt}", gaveBack: "{name} ने लौटाए", mineEmptyT: "अभी कोई खर्च नहीं", mineEmptyB: "जैसे-जैसे खर्च हो, बोलते जाइए: “चाय बीस, ऑटो पचास”। बिल बाँटना हो तो: “राहुल के साथ डिनर बारह सौ, आधा मेरा”।",
    triesMine: ["चाय बीस, ऑटो पचास", "राहुल के साथ डिनर बारह सौ, आधा मेरा", "राहुल ने छह सौ वापस दिए", "इस महीने कितना खर्च हुआ?"], triesOne: ["इसके खाते में दो सौ का आटा जोड़ दो", "इसने तीन सौ दिए", "ये शुक्रवार को देगा"],
    cats: { khana: "खाना", rashan: "राशन", "doodh-sabzi": "दूध-सब्ज़ी", ghar: "घर", "bijli-paani": "बिजली-पानी", "phone-recharge": "फ़ोन", safar: "सफ़र", dawai: "दवाई", padhai: "पढ़ाई", kapde: "कपड़े", tyohar: "त्योहार", "udhaar-diya": "उधार दिया", other: "अन्य", wapas: "वापस मिला" },
    backT: "पूछने पर वापस आया", backSub: "पूछने के एक हफ्ते में, पिछले 30 दिन", backRow: "{a} को पूछा, {p} को मिला", backNone: "किसी को याद दिलाइए। हफ्ते में पैसे आए तो यहाँ जुड़ेंगे।",
    scanT: "पुराना कागज़ी खाता?", scanSub: "पन्ने की फ़ोटो लीजिए। लाइनें जाँचिए, फिर जोड़िए।", scanGo: "पन्ने की फ़ोटो लें", scanTry: "नमूना पन्ना आज़माएँ", scanning: "पन्ना पढ़ रहा हूँ…", scanCheck: "हर लाइन फ़ोटो से मिलाइए", scanSide: "मशीन को नहीं दिखता कि रकम किस खाने में थी। जो गलत हो, उस पर उधार/जमा दबाकर बदलिए।", scanAdd: "{n} एंट्री जोड़ें", scanNone: "कुछ पढ़ा नहीं गया। पन्ना सीधा रखकर अच्छी रोशनी में फिर लीजिए।", scanLimit: "इस घंटे के लिए इतने पन्ने काफ़ी हैं।", scanFail: "पन्ना नहीं पढ़ पाए। नेटवर्क देखकर फिर कोशिश करें।", scanDone: "{n} एंट्री जुड़ गईं", undoAll: "वापस लें", nameL: "नाम", amountL: "रकम", paperNote: "कागज़ी खाते से",
    shareVoice: "आवाज़ भेजें", saveVoice: "आवाज़ सेव करें", answered: "{s} सेकंड में जवाब", limitSug: "सुझाई सीमा, खिसकाकर अपनी रखें", sayT: "गोले को दबाकर बोलिए", from: "{n} लोगों से",
    newOne: "नया: {name}", dropIt: "मत लिखो",
    tog_dark: "डार्क", tog_hide: "रकम छिपाएँ", tog_big: "बड़े अक्षर", tog_sound: "आवाज़ें", days: "{d} दिन पुराना", ofN: "{m} में से {n}", later: "बाद में", whatIfT: "अगर ये दे दें तो?", whatIf: "सूची के पहले {n} लोग दे दें, तो इतना घर आएगा:", whatIf1: "सूची का पहला ग्राहक दे दे, तो इतना घर आएगा:", whatPart: "कुल बाकी का {p}%", lastWritten: "अभी लिखा",
    given: "उधार गया", gotT: "वापस आया", flowT: "गया और आया", d7: "7 दिन", d30: "30 दिन", promT: "किसने कब देने को कहा", promHint: "खाता खोलने के लिए चेहरा दबाएँ।", promNone: "बोलिए “अनिल ने कहा शुक्रवार को देगा”, यहाँ दिखेगा।", late: "देर", lineT: "बाकी कैसे बदला", limitT: "इस महीने की सीमा", limitLeft: "{of} में से {left} बचे", limitOver: "{of} से {over} ज़्यादा", heatT: "दिन के हिसाब से", heatHint: "खर्च देखने के लिए दिन दबाएँ।",
    f_ask: "माँगें", f_wait: "इंतज़ार", f_rest: "जल्दी है", f_clear: "बराबर", people: "सब ग्राहक", tapHold: "लिखने को दबाएँ, बोलने को दबाकर रखें", showAllBtn: "हटाएँ", typeOpen: "लिखें",
    tries: ["आज किस से पैसे माँगूँ?", "रमेश का तीन सौ चालीस उधार लिखो", "मोहन ने पाँच सौ दिए", "अनिल ने कहा शुक्रवार को देगा"],
  },
};
const KEY = "vk-screen";
let ui = localStorage.getItem(KEY) || ((navigator.language || "").startsWith("hi") ? "hi" : "en");
if (!T[ui]) ui = "en";
export const screenLang = () => ui;
export function setScreenLang(l) { ui = T[l] ? l : "en"; localStorage.setItem(KEY, ui); }
export const t = (key, vars = {}) => (typeof T[ui][key] === "string" ? T[ui][key].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? "")) : T[ui][key]);
export const niceDate = (d) => new Date(d + "T00:00:00Z").toLocaleDateString(ui === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
export const weekday = (d) => new Date(d + "T00:00:00Z").toLocaleDateString(ui === "hi" ? "hi-IN" : "en-IN", { weekday: "short", timeZone: "UTC" });
export const monthName = (d) => new Date(d + "T00:00:00Z").toLocaleDateString(ui === "hi" ? "hi-IN" : "en-IN", { month: "long", timeZone: "UTC" });
export function paintText(root = document) {
  document.documentElement.lang = ui;
  for (const n of root.querySelectorAll("[data-t]")) n.textContent = t(n.dataset.t);
  for (const n of root.querySelectorAll("[data-label]")) n.setAttribute("aria-label", t(n.dataset.label));
  for (const n of root.querySelectorAll("[data-ph]")) n.placeholder = t(n.dataset.ph);
}
