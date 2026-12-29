# Voice Khata

**21 people owe Guptaji money. He remembers three.**

Voice Khata is a khata a small shopkeeper talks to. He taps once and says "Mohan ka teen sau chalis udhaar", and it is
written. Before giving more he asks "Mohan ko paanch sau aur doon?" and it answers: not yet, collect the old ₹2,600 first,
it is 58 days old. Then it writes a polite reminder in Mohan's language, and he sends it.

**Try it in 60 seconds:** https://khata-bolo.vercel.app/judges has five lines to press. No sign-up, no key. The shop is made
up: 24 customers and 60 days of udhaar. No microphone? Tap a line, or type.
Service status, with live checks of hearing, voice and understanding: https://khata-bolo.vercel.app/api/health?deep=1

## For judges, in one table

| What you may want to check | Where to see it |
|---|---|
| It works for a stranger in a minute | https://khata-bolo.vercel.app/judges: five lines to press, no sign-up, no key, no microphone needed. Opened inside Instagram or WhatsApp, it moves to Chrome so the mic works |
| Sarvam is at the heart | Saaras v4 hears, Sarvam 105B reads the turn as JSON, Bulbul v4 Flash speaks, Document AI reads a paper khata photo, Sarvam-Translate wrote 21 screen languages. Table below |
| It saves a shop real money | "Should I give more?" and "whom do I ask for ₹5,000?" answered by plain code with the reason; the home screen shows money that came back after asking and udhaar over 45 days old |
| Proof, with denominators | 1,895 of 1,908 typed lines and 254 of 270 spoken lines in 11 languages, every miss listed below |
| Customers' data stays the shop's | The khata lives on the phone; Settings shows what left the phone this visit; we log steps, never words. Section "Privacy and money safety" |
| It is up, part by part | https://khata-bolo.vercel.app/api/health?deep=1 tests hearing, voice and understanding live, with timings |
| Languages | 25 in the speech picker: 10 full (hi, en, bn, mr, ta, te, gu, kn, ml, pa), 11 beta (Odia, Urdu, Bhojpuri, Maithili, Konkani, Kashmiri, Santali, Tulu, Nepali, Sindhi, Assamese), 4 experimental. Spoken replies and reminders in the 11 Bulbul speaks. Screens hand-written in Hindi and English, and in 21 more languages machine-translated by Sarvam-Translate (not yet reviewed by native speakers) |

| Sarvam product | Its job here | Code |
|---|---|---|
| Saaras v4 (realtime) | Hears the shopkeeper while he speaks, with customer names as keyterms | `api/_lib/sarvam.ts` |
| Sarvam 105B | Turns each sentence into who, how much, which way and which day, as JSON. Never does sums | `api/_lib/parse.ts` |
| Bulbul v4 Flash | Speaks every answer, the reminder and the spoken tour | `api/_lib/sarvam.ts`, `scripts/story-voice.ts` |
| Document AI | Reads a photo of an old paper khata, checked row by row | `api/scan.ts` |
| Sarvam-Translate (`sarvam-translate:v1`) | Wrote the screens in 21 more languages; a line whose `{placeholders}` came back changed stays English | `scripts/make-screens.mjs`, `public/screen/` |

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
| **"Should I give him more?"**: yes, up to an amount, or collect first, with the reason. Plain code decides, not the model | `advise` in `public/book.mjs` |
| **"I need 5,000 tomorrow, whom do I ask?"**: a short list whose dues reach it | `reach` in `public/book.mjs` |
| One tap to speak; it stops by itself when he does | `latch` in `public/app.js` |
| "Five hundred, no no, four hundred" in one breath: only the last amount counts | `changedHisMind` in `api/_lib/spoken.ts` |
| A spoken first minute that points at what to press, and still works with the mic blocked | `public/first.js` |
| The customer can answer the statement: right, or something is wrong | `public/statement.js` |
| A page for judges, with what it gets wrong | `public/judges.html` |
| New screens for phone and laptop, demo shop, spreadsheet, backup and restore | `public/` |
| A payment reminder spoken in the customer's language, 11 languages | `api/_lib/reminder.ts` |
| A guard so silence can never become an entry | `SILENCE_RMS` in `api/_lib/sarvam.ts` |
| **Rupees kept** on the first screen: money that came back after asking, and udhaar over 45 days old; the age ring on Today | `kept` in `public/views.js` |
| Screens in 23 languages, 21 of them written by Sarvam-Translate; "screen Tamil mein karo" by voice | `public/screen/`, `scripts/make-screens.mjs` |
| **What left this phone, this visit**, in Settings | `leftTile` in `public/app.js` |
| The customer hears the statement read aloud by their own phone | `public/statement.js` |
| Settings: money sign (₹, Rs, रु), 1,25,000 or 125,000, owner's name for the greeting, page to open first, no vibration | `public/kit.js`, `public/app.js` |
| Health with live checks of hearing, voice and understanding | `api/health.ts` |
| Opened inside Instagram or WhatsApp, it moves to Chrome so the mic works; a blocked mic says how to allow it | `public/inapp.js`, `public/app.js` |

## What it does

| You say or tap | It does |
|---|---|
| रमेश का तीन सौ चालीस उधार लिखो | two customers are called Ramesh, so it asks which one |
| शर्मा जी वाले | adds ₹340 to Ramesh Sharma, reads back his balance, and keeps both sentences as proof |
| नहीं, चार सौ तीस | fixes the entry it just wrote to ₹430 |
| Ramesh Sharma का total कितना है? | says his balance |
| अनिल का पाँच सौ उधार, कल दो सौ दिया था | two entries: ₹500 udhaar today, ₹200 paid yesterday |
| मोहन को पाँच सौ का उधार दूँ? | answers with the reason, and writes nothing, because it was a question |
| कल पाँच हज़ार चाहिए, किससे माँगूँ? | names the people whose dues reach ₹5,000 |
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

## How it decides whether to give more

Collect first if a promised day has passed, if the oldest udhaar is 45 days old, or if nothing was ever paid back. Otherwise
the limit is the most that customer has paid back within 30 days, less what is due now. The shopkeeper still decides.

## My money

The second tab is the shopkeeper's own spending, on the same microphone. "चाय बीस, ऑटो पचास" is two entries, sorted by where
the money went. Split a ₹1,200 dinner with Rahul and only ₹600 counts as spent, though ₹1,200 left your hand. Rahul's ₹600
waits under his name until "राहुल ने छह सौ वापस दिए". Friends are never netted against each other. A month-end estimate
appears only after five days with spending.

## How it works

```mermaid
flowchart LR
  P["Phone browser<br/>tap or hold to talk"] -- "16 kHz audio" --> S["Our server<br/>WebSocket, Mumbai"]
  S --> STT["Saaras v4 realtime"] -- "words" --> S
  S -- "words + customer names" --> L["Sarvam 105B<br/>intent JSON"] --> S
  S --> K["Our own code<br/>every sum and balance"] --> S
  S -- "reply" --> TTS["Bulbul v4 Flash"] -- "audio chunks" --> S
  S --> P
  P --- DB[("Khata stays on the phone")]
  S -. "if Sarvam fails" .-> F["Fallback speech, voice<br/>and language providers"]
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

## What strangers taught us

On the night of 28 December we posted the link and watched the steps people took (never their words).

| What happened | What changed |
|---|---|
| A visitor tapped the ball four times before finding out it had to be held | One tap is enough now |
| A Telugu speaker set up a shop and was asked "new customer?" five times. We then found 8 of 12 natural ways to say yes were not understood | They are, and "yes, Sita" no longer lands on somebody else |
| A tester corrected himself in Gujarati, "500, na na, 400", and it asked if Nana was a new customer | Only the last amount counts |
| A visitor blocked the microphone and left 14 seconds later | It points at the line to tap instead |

## Checked so far

Small checks on 28 and 29 Dec 2026, typed or with recorded speech. Not field data: real shops and real voices will do worse.

| Check | Result |
|---|---|
| **Big typed check**: 1,908 counter lines in 11 languages, two phrasings each, 36 amounts, amounts in words; "should I give?" must write nothing. Judged on exact person, amount, side and day (`scripts/big-check.mjs`) | **1,895 of 1,908 right**, 11 asked back, 2 wrong: one line filed both as udhaar and as payment (Telugu, Kannada). Since then such a line is not written; he is asked again, with a test. Per language: Hindi 336/336, Odia 156/156, Tamil 156/156, Malayalam 156/156, Punjabi 156/156, Kannada 149/156 (6 asked) |
| **Big spoken check**: 270 of those lines said by Sarvam's own voice, a quarter over shop chatter, streamed into the app like a phone mic (`scripts/big-voice.ts`) | **254 of 270 right**, 4 asked back, 12 wrong. 2 were ours and are fixed with tests (one line written twice when the name came back in two scripts; "पौना 200" read as 200). 10 were numbers heard wrong by speech-to-text, mostly Kannada dropping the tens (120 heard as 100, 6 of 21 lines); the app reads every amount back, so the shopkeeper hears it. Over shop chatter: 62 of 67. First reply 640 ms after release, median. Run before the two fixes |
| **Sister voices**: 36 lines in Maithili, Bhojpuri and Assamese, three languages Bulbul has no voice for, spoken through the nearest voice and heard back, a quarter over chatter (`SISTER=1 scripts/big-voice.ts`) | **29 of 36 right**: Maithili 9/12, Bhojpuri 10/12, Assamese 10/12. 2 wrong: Maithili "देलनि" (he gave) written as udhaar. 5 got no answer and wrote nothing |
| Spoken lines, right amounts (2 Hindi, 1 English, 1 Kannada) | 4 of 4 |
| The same 4 lines with a broken Sarvam key, on the fallback | 4 of 4 |
| Silence | no words, no entry |
| Final words after release | 96 to 110 ms |
| Sarvam 105B reading a turn | 334 to 580 ms |
| 85 typed counter sentences, exact person, amount, side and day (`scripts/counter-check.mjs`) | 84 of 85 on the released build, 0 wrong entries. Runs vary: earlier the same night one scored 76 of 83 with 4 wrong entries, since fixed in code |
| "500, no no, 400" in 10 sentences across 8 languages (`scripts/mind-check.mjs`) | 9 written as ₹400, 1 asked, 0 wrong |
| 26 everyday orders and questions in Telugu, typed (`scripts/lang-check.mjs`) | 26 answered after the fixes, 22 before |
| One tap and a recorded Hindi voice in a browser microphone | stopped by itself, wrote ₹340 for Mohan |
| Hidden orders inside a customer's name, 24 tries | 0 obeyed |
| The same 4-turn "which Ramesh?" conversation, exact balances | 6 of 6 |

Reproduce with `scripts/sarvam-probe.ts`, `scripts/collect-check.ts` and `scripts/chat-check.mjs`. 343 unit tests and types run on every push, and a real browser walks the app on seven screen sizes (`scripts/walk.py`).

## Limits

- Hindi, English and Kannada have been run with recorded speech, and one stranger used it in Telugu. Other languages have replies that native speakers have not reviewed.
- The reminder lines are machine-written and were checked by translating them back, not by native speakers.
- The khata lives in one browser and does not sync between devices. Clearing the browser clears it, so the app offers a backup.
- A statement link is not signed. It shows what the shop sent, and says to ask the shop if something looks wrong.
- The app does not know whether a WhatsApp message was really sent. Tapping Send counts as asked.

## Attacked before it was submitted

`scripts/attack.mjs` throws hostile input at the voice server. The first run, on 28 Dec 2026, found four holes, all closed:
another website could open sessions on our credit, one visitor could open them without limit, ₹99,99,99,99,99,999 was
written as spoken, and "-500" was written as 500. Pages now also send a content security policy and refuse to be framed.

## Privacy and money safety

A khata is other people's names, phone numbers and debts. It is built so that the shop keeps that, not us.

| Question | Answer |
|---|---|
| Where is the khata stored? | Only on the shopkeeper's phone, in the browser. Backup, restore and a spreadsheet are one tap each |
| What does our server keep? | Nothing. It holds the khata in memory only while the page is open, to answer him |
| What can he see leave the phone? | Settings shows **What left this phone, this visit**: seconds of voice sent to be understood, typed sentences, and khata entries shared with the server, counted where they are sent |
| What do we log? | A random visit id and steps (which button, how long, what kind of reply, errors). Never words, names or amounts. No cookies. One switch in Settings turns even that off |
| Who hears the voice? | Sarvam, or the fallback if Sarvam does not answer, only to turn speech into words and words into an answer. If no speech service answers, the phone's own browser listens and speaks. Customer names go along only as spelling hints |
| What about the customer? | A statement travels inside its link, after the `#`, which browsers never send to a server. The customer can hear it read aloud by their own phone, and answer "right" or "something is wrong" in their own WhatsApp |
| Can someone else use our server? | Another website is refused, and one address gets at most 25 sessions at once and 250 an hour. Pages send a content security policy and refuse to be framed |
| Does money move through the app? | No. No card details, no payment gateway, no wallet. The statement can carry the shop's own UPI ID; the customer pays from their own UPI app straight to the shop, and the page says the ID was not checked by us |
| Can the model write wrong money? | Not on its own. It only reports what it heard; every sum is our code, the amount he said beats the model's, and a question never writes |

Full page: https://khata-bolo.vercel.app/privacy

## Health

| URL | What it does |
|---|---|
| https://khata-bolo.vercel.app/api/health | Instant: version, region, whether speech and understanding are configured |
| https://khata-bolo.vercel.app/api/health?deep=1 | Live: opens speech-to-text, speaks one word, asks the language model one tiny question, and reports each with its time in ms. Kept for a minute, so it cannot be used to run up our bill |

## Run it

```bash
git clone https://github.com/Atishyy27/voice-khata && cd voice-khata
npm install
cp .env.example .env.local     # SARVAM_API_KEY is enough; the other keys turn on the fallbacks
npx tsx scripts/dev.ts         # http://localhost:3000
npm test
```

Or `docker compose up --build`.

