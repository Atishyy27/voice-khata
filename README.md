# Voice Khata

A credit ledger (khata) that a kirana shopkeeper talks to. Hold one button, say "Ramesh ka 340 udhaar, kal 200 diya tha",
let go. The khata updates and the phone answers in your language. No typing.

**Try it:** https://khata-bolo.vercel.app (Chrome on Android; on a laptop, hold the space bar). No sign-up, no key.

Sarvam Year-End Hackathon, track: **Save More Money**. A small shop loses money when udhaar is forgotten, disputed or
too awkward to ask for. Voice Khata writes it down, keeps the proof, and asks politely.

## What existed before, and what is new

Voice Khata started in November 2026 on other speech and language providers, for two earlier events: BolBharat and
India Runs on Voice. The ledger rules, the chat screen and the household book come from that version.

| New for this hackathon (from 28 Dec 2026) | Where |
|---|---|
| Listening on **Saaras v4** realtime, with the button marking each turn | `api/_lib/sarvam.ts` |
| Speaking on **Bulbul v4 Flash**, streamed | `api/_lib/sarvam.ts` |
| Understanding on **Sarvam 105B**, as JSON | `api/_lib/parse.ts` |
| Automatic fallback to the earlier providers when Sarvam refuses or drops | `api/_lib/voice.ts` |
| The exact spoken words kept with every entry, to settle a dispute | `stampWords` in `api/_lib/session.ts` |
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
| **याद दिलाएँ** on a customer | speaks a polite reminder in that customer's language; you listen, then send the text yourself on WhatsApp |

The app never messages a customer on its own.

## Two books, one chat

The screen is a chat: speak (hold the mic) or type, and each turn shows what was heard, the reply, and cards for the
entries it wrote.

- **दुकान खाता** (default, BolBharat PS2): customer udhaar and jama, as above.
- **घर का खर्चा**: household spending for whoever runs the house. "chai 20, auto 50, sabzi 120" adds three expenses with
  categories; "Rahul ke saath dinner 1200, aadha mera" adds a split (your share ₹600, Rahul owes ₹600);
  "aaj kitna kharcha hua", "is mahine khane pe kitna" answer from the same records.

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

Reproduce with `npx tsx --env-file=.env.local scripts/sarvam-probe.ts`. Unit tests and types run on every push.

## Limits

- Hindi, English and Kannada have been run with speech. Other languages have replies that native speakers have not reviewed.
- The reminder lines are machine-written and were checked by translating them back, not by native speakers.
- The khata lives in one browser. Clearing its data clears the khata.

## Privacy

The khata is stored on the phone. The server holds it in memory while the page is open. Speech, words and customer names
go to Sarvam, or to the fallback providers if Sarvam fails. The page says it is an AI before it starts working. A public
demo Google Sheet can be switched on; it is off by default and the page says it is public. Keys stay on the server.

## Run it

```bash
git clone https://github.com/Atishyy27/voice-khata && cd voice-khata
npm install
cp .env.example .env.local     # SARVAM_API_KEY is enough; the other keys turn on the fallbacks
npx tsx scripts/dev.ts         # http://localhost:3000
npm test
```

Or `docker compose up --build`.

