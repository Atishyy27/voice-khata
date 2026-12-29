import { allResting, keyOrder, keysOf, restKey } from "./keys";
import { langInfo, viaLocale } from "./languages";
import { SarvamStt, SarvamTts, sttCode, ttsCode } from "./sarvam";
import { spokenText } from "./sister";
import { SttStream, type SttEvents } from "./stt";
import { TtsSocket } from "./tts";

// Sarvam first, Gnani as the fallback, for hearing and for speaking. Either key alone is enough to run.
export type Provider = "sarvam" | "gnani";
// A Sarvam key out of credit rests ten minutes; while every key rests, new sessions start on Gnani straight away.
const sarvamKey = () => (allResting("SARVAM") ? "" : keysOf("SARVAM")[0] ?? "");
const credit = (e: unknown) => (/credit|402|quota/i.test(String((e as Error)?.message ?? e)) ? 402 : 0);
const gnaniKey = () => keysOf("GNANI")[0] ?? "";
export const voiceReady = () => Boolean(sarvamKey() || gnaniKey());

// Gnani carries the name hints in a header: a stored name of any length once made it refuse the session (431).
const hints = (names: string[]) => names.filter((n) => typeof n === "string" && n.length <= 40).slice(0, 50);

export class Ears {
  provider: Provider = sarvamKey() ? "sarvam" : "gnani";
  private live: SarvamStt | SttStream;
  private keys = keyOrder("SARVAM");

  constructor(private lang: string, private names: string[], private events: SttEvents) {
    this.live = this.make();
  }

  private make() {
    const via = viaLocale(this.lang);
    return this.provider === "sarvam"
      ? new SarvamStt(this.keys[0], sttCode(this.lang, via), this.names, this.events)
      : new SttStream(gnaniKey(), via, hints(this.names), this.events);
  }

  get isOpen() {
    return this.live.isOpen;
  }

  async open(): Promise<void> {
    try {
      await this.live.open();
    } catch (e) {
      if (this.provider === "sarvam") {
        restKey(this.keys[0], Date.now(), credit(e));
        if (this.keys.length > 1) {
          this.keys.shift();
          this.live.close();
          this.live = this.make();
          return this.open();
        }
      }
      if (this.provider === "gnani" || !gnaniKey()) throw e;
      this.events.onError(`sarvam: ${(e as Error).message}; using gnani`);
      this.live.close();
      this.provider = "gnani";
      this.live = this.make();
      await this.live.open();
    }
  }

  start() {
    if (this.live instanceof SarvamStt) this.live.start();
  }
  send(frame: Buffer) {
    this.live.send(frame);
  }
  commit() {
    this.live.commit();
  }
  close() {
    this.live.close();
  }
}

export class Mouth {
  provider: Provider = sarvamKey() ? "sarvam" : "gnani";
  private keys = keyOrder("SARVAM");
  private sarvam = this.keys.length && sarvamKey() ? new SarvamTts(this.keys[0]) : null;
  private gnani = gnaniKey() ? new TtsSocket(gnaniKey()) : null;

  // Moves to the next key. false = this was the last one.
  private nextKey(e?: unknown): boolean {
    restKey(this.keys[0], Date.now(), credit(e));
    if (this.keys.length < 2) return false;
    this.keys.shift();
    this.sarvam?.close();
    this.sarvam = new SarvamTts(this.keys[0]);
    return true;
  }

  async warm(): Promise<void> {
    if (this.sarvam) {
      try {
        return await this.sarvam.warm();
      } catch (e) {
        if (this.nextKey(e)) return this.warm();
        if (!this.gnani) throw e;
      }
    }
    await this.gnani?.warm();
  }

  async speak(text: string, lang: string, onAudio: (pcm: Buffer) => void): Promise<void> {
    const via = langInfo(lang).via;
    if (this.sarvam) {
      let heard = false;
      try {
        this.provider = "sarvam";
        const code = ttsCode(lang, via);
        // Odia has its own Sarvam voice; other borrowed voices still need the respelling.
        await this.sarvam.speak(lang === "or-IN" ? text : spokenText(lang, text), code, (pcm) => {
          heard = true;
          onAudio(pcm);
        });
        return;
      } catch (e) {
        if (heard || (e as Error).message === "cancelled") throw e;
        if (this.nextKey(e)) return this.speak(text, lang, onAudio);
        if (!this.gnani) throw e;
        // The rest of this visit speaks on Gnani, instead of asking the empty key before every reply.
        this.sarvam.close();
        this.sarvam = null;
        console.error(JSON.stringify({ ev: "tts_fallback", message: (e as Error).message }));
      }
    }
    if (!this.gnani) throw new Error("no voice provider");
    this.provider = "gnani";
    await this.gnani.speak(spokenText(lang, text), via, onAudio);
  }

  cancel() {
    this.sarvam?.cancel();
    this.gnani?.cancel();
  }
  close() {
    this.sarvam?.close();
    this.gnani?.close();
  }
}
