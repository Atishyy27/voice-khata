// The demo shop: made-up people and 60 days of made-up udhaar. c = udhaar, p = paid; "c40:900:चावल, दाल" is 40 days ago.
const PEOPLE = [
  ["Mohan Verma", "hi-IN", "c58:1200:चावल, दाल|p44:500|c36:950:तेल, आटा|c21:640:राशन|c6:310:साबुन, चीनी"],
  ["Ramesh Sharma", "hi-IN", "c49:860:राशन|p35:860|c27:540:आटा, घी|p12:200|c4:380:चाय पत्ती, चीनी"],
  ["Ramesh Doodhwala", "hi-IN", "c30:420:चीनी|p18:420|c9:260:बिस्कुट, नमक"],
  ["Sita Devi", "hi-IN", "c52:700:शादी का सामान|c33:480:राशन|p30:300|c8:220:दाल"],
  ["Anil Yadav", "hi-IN", "c41:1500:चावल की बोरी|p25:600|c17:350:तेल"],
  ["Pinky Gupta", "hi-IN", "c52:200:पेन|p37:200|c35:310:कॉपी|p19:310|c13:290:कॉपी, पेन|c3:180:मैगी, जूस"],
  ["Lakshmi Reddy", "te-IN", "c46:1100:rice, dal|p20:400|c11:360:oil"],
  ["Venkatesh Rao", "kn-IN", "c38:780:ragi, oil|c15:420:sugar, tea"],
  ["Meena Kumari", "ta-IN", "c57:640:rice|p29:640|c10:510:oil, soap"],
  ["Suresh Patil", "mr-IN", "c34:900:तांदूळ, डाळ|p16:450|c7:240:साखर"],
  ["Farida Khan", "hi-IN", "c26:560:राशन|p9:300|c2:210:अंडे, ब्रेड"],
  ["Jignesh Patel", "gu-IN", "c60:1350:તેલ, લોટ|p31:700|c19:480:ચોખા"],
  ["Harpreet Singh", "pa-IN", "c55:600:ਆਟਾ|p45:600|c40:500:ਤੇਲ|p31:500|c22:820:ਆਟਾ, ਘਿਓ|p5:820"],
  ["Subhash Ghosh", "bn-IN", "c58:300:চাল|p50:300|c44:420:ডাল|p35:420|c29:610:চাল, ডাল|c12:270:সর্ষের তেল"],
  ["Geeta Joshi", "hi-IN", "c18:330:मसाले|p4:330"],
  ["Rajesh Tiwari", "hi-IN", "c54:2100:त्योहार का राशन|p37:1000|c14:430:आटा"],
  ["Kavita Nair", "ml-IN", "c24:470:rice, coconut oil|p8:470|c1:190:bread, eggs"],
  ["Deepak Chauhan", "hi-IN", "c50:400:कोल्ड ड्रिंक|p34:400|c33:300:पानी की पेटी|p17:300|c12:640:कोल्ड ड्रिंक की पेटी"],
  ["Salim Ansari", "hi-IN", "c32:390:चीनी, चाय|p14:150|c0:260:तेल"],
  ["Bimla Devi", "hi-IN", "c28:240:दाल|p3:240"],
  ["Prakash Jha", "hi-IN", "c20:760:चावल|c0:150:दूध पाउडर"],
  ["Nandini Das", "or-IN", "c43:520:rice|p22:520|c5:340:dal, oil"],
  ["Vikas Meena", "hi-IN", "c16:410:बीड़ी, माचिस"],
  ["Shanti Bai", "hi-IN", "c50:380:राशन|p26:100|p0:100"],
];
// The shopkeeper's own spending. "days ago:amount:item:category[:friend:my share]"; wapas = a friend paid back.
const SPENT = "0:40:चाय, समोसा:khana|0:120:सब्ज़ी:doodh-sabzi|1:60:ऑटो:safar|1:350:दवाई:dawai|2:1200:ढाबे पर खाना:khana:Rahul:600|3:299:फ़ोन रिचार्ज:phone-recharge|4:180:दूध, दही:doodh-sabzi|5:500:पेट्रोल:safar|6:90:चाय, बिस्कुट:khana|8:1450:बिजली का बिल:bijli-paani|10:800:स्कूल की कॉपी:padhai|12:900:सिनेमा:other:Amit:300|13:300:लौटाए:wapas:Amit:0|15:640:आटा, तेल:rashan|18:750:स्वेटर:kapde|21:220:सब्ज़ी:doodh-sabzi";

export const DEMO_SHOP = { name: "Gupta Kirana Store", upi: "", demo: true };
const day = (today, ago) => new Date(Date.parse(today + "T00:00:00Z") - ago * 86400000).toISOString().slice(0, 10);

export function demoShop(today) {
  const entries = [];
  const meta = {};
  for (const [name, lang, text] of PEOPLE) {
    const nameKey = name.toLowerCase();
    meta[nameKey] = { nameKey, lang };
    for (const part of text.split("|")) {
      const [head, amount, note] = part.split(":");
      const pay = head[0] === "p";
      const date = day(today, Number(head.slice(1)));
      const n = entries.length;
      entries.push({
        id: `demo-${n + 1}`, book: "khata", name, nameKey, amount: Number(amount), direction: pay ? "payment" : "credit", date,
        at: `${date}T0${3 + (n % 3)}:${10 + (n % 49)}:00.000Z`,
        said: pay ? `${name} ने ${amount} दिए` : `${name} का ${amount} उधार, ${note}`,
        ...(note ? { note } : {}),
      });
    }
  }
  for (const part of SPENT.split("|")) {
    const [ago, amount, item, category, friend, share] = part.split(":");
    const date = day(today, Number(ago));
    const n = entries.length;
    entries.push({
      id: `demo-${n + 1}`, book: "kharcha", item, category, amount: Number(amount), date, at: `${date}T0${3 + (n % 3)}:${10 + (n % 49)}:00.000Z`,
      ...(friend ? { split: { with: friend, myShare: Number(share) } } : {}),
    });
  }
  const promise = (key, made, due, said) => { meta[key].promise = { on: day(today, made), date: day(today, due), said }; };
  promise("anil yadav", 9, 1, "अनिल ने कहा अगले हफ्ते दे दूँगा");
  promise("sita devi", 2, -3, "सीता ने कहा पाँच दिन में दे दूँगी");
  for (const [key, ...asks] of [["harpreet singh", 6], ["kavita nair", 10], ["suresh patil", 18], ["farida khan", 11]]) meta[key].asks = asks.map((a) => day(today, a));
  meta["jignesh patel"].asked = day(today, 1);
  return { entries, meta: Object.values(meta) };
}
