# Voice Khata

A khata a kirana shopkeeper talks to, that helps get the money back. Say "Ramesh ka 340 udhaar" and it is written down.
Ask "aaj kis se paise maangu?" and it names whom to ask today, and why. Pick one, hear a polite reminder in their language,
and send it on WhatsApp with a link to their full hisaab.

**Try it:** https://khata-bolo.vercel.app, then **Open the demo shop**. No sign-up, no key. The demo shop is made up:
24 customers and 60 days of udhaar. No microphone? Tap one of the example sentences, or type.

Sarvam Year-End Hackathon, track: **Save More Money**. A small shop loses money when udhaar is forgotten, disputed or
too awkward to ask for. Voice Khata writes it down, keeps the proof, and asks politely.

## What existed before, and what is new

Voice Khata started in November 2026 on other speech and language providers, for two earlier events: BolBharat and
India Runs on Voice. The ledger rules and the hold-to-talk turn come from that version.

| New for this hackathon (from 28 Dec 2026) | Where |
|---|---|
| Listening on **Saaras v4** realtime, with the button marking each turn | `api/_lib/sarvam.ts` |
| Speaking on **Bulbul v4 Flash**, streamed | `api/_lib/sarvam.ts` |
| Understanding on **Sarvam 105B**, as JSON | `api/_lib/parse.ts` |
| Automatic fallback to the earlier providers when Sarvam refuses or drops | `api/_lib/voice.ts` |
| The exact spoken words kept with every entry, to settle a dispute | `stampWords` in `api/_lib/session.ts` |
| Whom to ask today, ranked by amount and age, by screen and by voice | `public/book.mjs` |
| Promises: "Anil ne kaha shukravar ko dega" keeps him off the list until Friday | `runPromise` in `api/_lib/ledger.ts` |
| A statement link for the customer, with UPI payment for a real shop | `public/s.html` |
| "इसके खाते में आटा जोड़ दो": the customer open on the page is who you mean | `forOpen` in `api/_lib/session.ts` |
| **My money**: household spending on the rules of Paisa, my own money tracker | `public/paisa.mjs` |
| A photo of the old paper khata, read by **Sarvam Document AI**, checked row by row before anything is added | `api/scan.ts` |
| Money that came back within a week of asking | `cameBack` in `public/book.mjs` |
| An assistant that runs the whole app from any page: "reports dikhao", "Mohan ko yaad dilao", "chai 20" | `appAct` in `public/app.js` |
| Who pays late, what is likely to come in, what has changed: engines from Paisa | `public/engines.mjs` |
| Settle in full, fix or delete a named entry, quantity times rate, halve a shared bill | `api/_lib/ledger.ts`, `api/_lib/numbers.ts` |
| New screens for phone and laptop, demo shop, spreadsheet, backup and restore | `public/` |
| A payment reminder spoken in the customer's language, 11 languages | `api/_lib/reminder.ts` |
| A guard so silence can never become an entry | `SILENCE_RMS` in `api/_lib/sarvam.ts` |

## What it does

| You say or tap | It does |
|---|---|
| रमेश का तीन सौ चालीस उधार लिखो | two customers are called Ramesh, so it asks which one |
| शर्मा जी वाले | adds ₹340 to Ramesh Sharma, reads back his balance, and keeps both sentences as proof |
| नहीं, चार सौ तीस | fixes the entry it just wrote to ₹430 |
| Ramesh Sharma का total कितना है? | says his balance |
| अनिल का पाँच सौ उधार, कल दो सौ दिया था | two entries: ₹500 udhaar today, ₹200 paid yesterday |
| आज किस से पैसे माँगूँ? | names up to three people, a missed promise first, then the most money for the longest time |
| सीता को सौ का उधार, परसों देगी | writes ₹100 and the promised day from one sentence |
| **Close the day** | speaks what went out, what came back, and whom to ask first tomorrow |
| **Hear the reminder** on a customer | speaks a polite reminder in that customer's language; you listen, then send the text yourself on WhatsApp |

The app never messages a customer on its own.

## How it decides whom to ask

Payments clear the oldest udhaar first, so the age shown is the age of money still unpaid. Someone is on today's list if a
promised day has come, or if their udhaar is 15 days old or more. The list is ordered by rupees times days unpaid. Nobody
comes back to the list within 3 days of being asked. The page and the voice use the same file, `public/book.mjs`, so they
cannot give different answers.

## My money

The second tab is the shopkeeper's own spending, on the same microphone. "चाय बीस, ऑटो पचास" is two entries, sorted by where
the money went. Split a ₹1,200 dinner with Rahul and only ₹600 counts as spent, though ₹1,200 left your hand. Rahul's ₹600
waits under his name until "राहुल ने छह सौ वापस दिए". Friends are never netted against each other. A month-end estimate
appears only after five days with spending.

## How it works

```mermaid
flowchart LR
  P["Phone browser<br/>hold to talk"] -- "16 kHz audio" --> S["Our server<br/>WebSocket, Mumbai"]
  S --> STT["Saaras v4 realtime"] -- "words" --> S
  S -- "words + customer names" --> L["Sarvam 105B<br/>intent JSON"] --> S
  S --> K["Our own code<br/>every sum and balance"] --> S
  S -- "reply" --> TTS["Bulbul v4 Flash"] -- "audio chunks" --> S
  S --> P
  P --- DB[("Khata stays on the phone")]
  S -. "if Sarvam fails" .-> F["Gnani speech and voice,<br/>Groq and Gemini parsing"]
```

- **The model never does the maths.** It only reports what it heard. If one amount was spoken and the model wrote another,
  the spoken amount wins (`crossCheck`).
- **Manual turns.** The button sends Saaras the start and end of speech, so a pause mid-sentence does not split an entry.
- **Customer names are sent as keyterms**, so names are spelled the way the khata has them.
- **Pressing the button stops the reply**, and nothing from a cancelled reply can leak into the next one.

## What we learned building on Sarvam

- With customer names as keyterms, Saaras once answered pure silence with a customer's name. In a ledger that is a false
  entry, so a turn with no sound above a small threshold is treated as nothing said.
- A wrong key is reported only after the speech socket opens. We wait for `session.begin` before trusting it; without that,
  the fallback never started.
- Translating the reminder live kept the amount but changed "pay when convenient" to "please provide flexibility". The
  reminder lines are now fixed, and only the name and amount change.

## Checked so far

Small checks with synthetic speech, on 28 Dec 2026. Not field data: real shops and real voices will do worse.

| Check | Result |
|---|---|
| Spoken lines, right amounts (2 Hindi, 1 English, 1 Kannada) | 4 of 4 |
| The same 4 lines with a broken Sarvam key, on the fallback | 4 of 4 |
| Silence | no words, no entry |
| Final words after release | 96 to 110 ms |
| Sarvam 105B reading a turn | 334 to 580 ms |
| 65 typed counter sentences, exact person, amount, side and day (`scripts/counter-check.mjs`) | 65 of 65 on the last run; single runs vary, the lowest after the fixes was 46 of 50 |
| The same 4-turn "which Ramesh?" conversation, exact balances | 6 of 6 |

Reproduce with `scripts/sarvam-probe.ts`, `scripts/collect-check.ts` and `scripts/chat-check.mjs`. Unit tests and types run on every push, and a real browser walks the app on five screen sizes (`scripts/walk.py`).

## Limits

- Hindi, English and Kannada have been run with speech. Other languages have replies that native speakers have not reviewed.
- The reminder lines are machine-written and were checked by translating them back, not by native speakers.
- The khata lives in one browser and does not sync between devices. Clearing the browser clears it, so the app offers a backup.
- A statement link is not signed. It shows what the shop sent, and says to ask the shop if something looks wrong.
- The app does not know whether a WhatsApp message was really sent. Tapping Send counts as asked.

## Attacked before it was submitted

`scripts/attack.mjs` throws hostile input at the voice server. The first run, on 28 Dec 2026, found four holes, all closed:
another website could open sessions on our credit, one visitor could open them without limit, ₹99,99,99,99,99,999 was
written as spoken, and "-500" was written as 500. Pages now also send a content security policy and refuse to be framed.

## Privacy

We log steps, never words: a random visit id, which button, how long it took, what kind of reply, and errors. A sentence
reaches us only if you tap "Send this sentence to the makers". Settings has a switch that turns the page's steps off.

The khata is stored on the phone. The server holds it in memory while the page is open. Speech, words and customer names
go to Sarvam, or to the fallback providers if Sarvam fails. It says it is an AI in its first reply. A statement
travels inside its link, after the `#`, and is not stored on a server. Keys stay on the server.

## Run it

```bash
git clone https://github.com/Atishyy27/voice-khata && cd voice-khata
npm install
cp .env.example .env.local     # SARVAM_API_KEY is enough; the other keys turn on the fallbacks
npx tsx scripts/dev.ts         # http://localhost:3000
npm test
```

Or `docker compose up --build`.

