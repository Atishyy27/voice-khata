import WebSocket from "ws";
import type { SttEvents } from "./stt";
import { TTS_RATE } from "./tts";

const STT_URL = "wss://api.sarvam.ai/speech-to-text-realtime/ws";
const TTS_URL = "wss://api.sarvam.ai/text-to-speech/ws?model=bulbul:v4-flash&send_completion_event=true";
export const SARVAM_VOICE = process.env.SARVAM_VOICE || "simran_en_customer";
const OPEN_MS = 4000;
const PING_MS = 25_000; // both sockets close after 60 s without a message
const FIRST_AUDIO_MS = 5000;
const WHOLE_REPLY_MS = 25_000;

// Saaras realtime hears these itself. A language outside the list is heard through its nearest neighbour.
const STT_CODES = new Set(
  "en hi bn kn ml mr or pa ta te gu ur ne kok ks sd sa sat mni brx mai doi as".split(" ").map((c) => `${c}-IN`),
);
// Bulbul speaks these. Its code for Odia is od-IN, while realtime speech-to-text uses or-IN.
const TTS_CODES = new Set("hi bn ta te gu kn ml mr pa en".split(" ").map((c) => `${c}-IN`));

export const sttCode = (lang: string, via: string) => (STT_CODES.has(lang) ? lang : via);
export const ttsCode = (lang: string, via: string) => (lang === "or-IN" ? "od-IN" : TTS_CODES.has(lang) ? lang : via);

export const SILENCE_RMS = 60; // of 32768: below any speech a phone mic picks up

export function level(frame: Buffer): number {
  const n = Math.floor(frame.length / 2);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += frame.readInt16LE(i * 2) ** 2;
  return n ? Math.sqrt(sum / n) : 0;
}

function opened(ws: WebSocket, what: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => fail(`${what} did not connect`), OPEN_MS);
    const fail = (msg: string) => {
      clearTimeout(timer);
      reject(new Error(msg));
      try {
        ws.terminate();
      } catch {}
    };
    ws.once("open", () => {
      clearTimeout(timer);
      resolve();
    });
    ws.once("unexpected-response", (_q, res) => fail(`${what} refused (${res.statusCode})`));
    ws.once("error", (e) => fail(e.message));
    ws.once("close", (code) => fail(`${what} closed (${code})`));
  });
}

// Saaras v4 realtime in manual mode: the button marks the start and end of each turn, so a pause mid-sentence
// does not split an entry.
export class SarvamStt {
  private ws: WebSocket | null = null;
  private ready: Promise<void> | null = null;
  private ping: NodeJS.Timeout | undefined;
  private loudest = 0;
  private inTurn = false;

  constructor(
    private key: string,
    private lang: string,
    private keyterms: string[],
    private events: SttEvents,
  ) {}

  get isOpen() {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  open(): Promise<void> {
    if (this.ready && this.ws && this.ws.readyState <= WebSocket.OPEN) return this.ready;
    const q = new URLSearchParams({
      language_code: this.lang,
      model: "saaras:v4",
      stream_type: "fast",
      mode: "transcribe",
      endpointing: "manual",
      sample_rate: "16000",
      prompt: "kirana shop credit ledger, udhaar and payments, rupee amounts",
    });
    const terms = this.keyterms.map((t) => t.slice(0, 64)).filter(Boolean).slice(0, 50);
    if (terms.length) q.set("keyterms", JSON.stringify(terms));
    const ws = new WebSocket(`${STT_URL}?${q}`, { headers: { "api-subscription-key": this.key } });
    this.ws = ws;
    // A bad key or an empty balance is reported only after the socket opens, so "ready" means session.begin.
    this.ready = opened(ws, "Sarvam speech").then(() => new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Sarvam speech did not begin")), OPEN_MS);
      ws.on("message", (raw) => {
        const text = raw.toString();
        if (text.includes('"session.begin"')) {
          clearTimeout(timer);
          resolve();
        } else if (/"is_fatal":\s*true/.test(text)) {
          clearTimeout(timer);
          reject(new Error("Sarvam speech refused the session"));
        }
      });
      ws.once("close", (code) => {
        clearTimeout(timer);
        reject(new Error(`Sarvam speech closed (${code})`));
      });
    }));
    ws.on("error", () => {});
    ws.on("message", (raw) => this.onMessage(raw.toString()));
    ws.on("close", () => {
      clearInterval(this.ping);
      if (this.ws === ws) {
        this.ws = null;
        this.ready = null;
      }
      this.events.onClose();
    });
    this.ready.then(() => {
      this.ping = setInterval(() => this.json({ event: "ping" }), PING_MS);
      if (this.inTurn) this.json({ event: "speech_start" }); // pressed while reconnecting
    }, () => {});
    return this.ready;
  }

  private onMessage(raw: string) {
    let m: any;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    // With customer names as keyterms, Saaras can answer pure silence with a name (seen 28 Dec 2026).
    // Nothing said must never reach the ledger.
    const text = this.loudest < SILENCE_RMS ? "" : String(m.text ?? "");
    if (m.event === "transcript.partial") this.events.onPartial(text);
    else if (m.event === "transcript.final") this.events.onTranscript(text, m.language ?? this.lang, undefined);
    else if (m.event === "error") this.events.onError(`${m.code}: ${m.message}`);
  }

  private json(obj: object) {
    if (this.isOpen) this.ws!.send(JSON.stringify(obj));
  }

  start() {
    this.loudest = 0;
    this.inTurn = true;
    this.json({ event: "speech_start" });
    this.events.onSpeechStart();
  }

  send(frame: Buffer) {
    this.loudest = Math.max(this.loudest, level(frame));
    if (this.isOpen) this.ws!.send(frame);
  }

  commit() {
    this.inTurn = false;
    this.json({ event: "speech_end" });
  }

  close() {
    const ws = this.ws;
    this.ws = null;
    this.ready = null;
    clearInterval(this.ping);
    try {
      ws?.close();
    } catch {}
  }
}

// Bulbul v4 Flash. One socket per reply, opened ahead of time, so a cancelled reply cannot leak into the next one.
export class SarvamTts {
  private spare: { ws: WebSocket; ready: Promise<void> } | null = null;
  private active = new Set<WebSocket>();

  constructor(private key: string) {}

  warm(): Promise<void> {
    if (this.spare && this.spare.ws.readyState <= WebSocket.OPEN) return this.spare.ready;
    const ws = new WebSocket(TTS_URL, { headers: { "Api-Subscription-Key": this.key } });
    const ready = opened(ws, "Sarvam voice");
    ready.catch(() => {});
    const spare = { ws, ready };
    this.spare = spare;
    const ping = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('{"type":"ping"}'), PING_MS);
    ws.on("error", () => {});
    ws.on("close", () => {
      clearInterval(ping);
      if (this.spare === spare) this.spare = null;
    });
    return ready;
  }

  async speak(text: string, lang: string, onAudio: (pcm: Buffer) => void): Promise<void> {
    await this.warm();
    const { ws } = this.spare ?? { ws: null };
    if (!ws) throw new Error("Sarvam voice closed");
    this.spare = null;
    this.active.add(ws);
    this.warm().catch(() => {});
    try {
      await new Promise<void>((resolve, reject) => {
        let timer = setTimeout(() => finish(new Error("Sarvam voice timed out")), FIRST_AUDIO_MS);
        let heard = false;
        const finish = (err?: Error) => {
          clearTimeout(timer);
          ws.off("message", onMessage);
          ws.off("close", onClose);
          err ? reject(err) : resolve();
        };
        const onClose = () => finish(new Error(this.active.has(ws) ? "Sarvam voice closed" : "cancelled"));
        const onMessage = (raw: WebSocket.RawData) => {
          let m: any;
          try {
            m = JSON.parse(raw.toString());
          } catch {
            return;
          }
          if (m.type === "error") finish(new Error(String(m.data?.message ?? "Sarvam voice error")));
          else if (m.type === "audio" && m.data?.audio) {
            if (!heard) {
              heard = true;
              clearTimeout(timer);
              timer = setTimeout(() => finish(new Error("Sarvam voice timed out")), WHOLE_REPLY_MS);
            }
            onAudio(Buffer.from(m.data.audio, "base64"));
          } else if (m.type === "event" && m.data?.event_type === "final") finish();
        };
        ws.on("message", onMessage);
        ws.on("close", onClose);
        ws.send(
          JSON.stringify({
            type: "config",
            data: {
              language_code: lang,
              speaker: SARVAM_VOICE,
              output_audio_codec: "linear16",
              speech_sample_rate: TTS_RATE,
              min_buffer_size: 30,
              enable_preprocessing: true,
            },
          }),
        );
        ws.send(JSON.stringify({ type: "text", data: { text: text.slice(0, 2500) } }));
        ws.send('{"type":"flush"}');
      });
    } finally {
      this.active.delete(ws);
      try {
        ws.close();
      } catch {}
    }
  }

  cancel() {
    const live = [...this.active];
    this.active.clear();
    for (const ws of live) {
      try {
        ws.close();
      } catch {}
    }
  }

  close() {
    this.cancel();
    const s = this.spare;
    this.spare = null;
    try {
      s?.ws.close();
    } catch {}
  }
}
