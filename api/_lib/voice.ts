import { langInfo, viaLocale } from "./languages";
import { SarvamStt, SarvamTts, sttCode, ttsCode } from "./sarvam";
import { spokenText } from "./sister";
import { SttStream, type SttEvents } from "./stt";
import { TtsSocket } from "./tts";

// Sarvam first, Gnani as the fallback, for hearing and for speaking. Either key alone is enough to run.
export type Provider = "sarvam" | "gnani";
const sarvamKey = () => process.env.SARVAM_API_KEY ?? "";
const gnaniKey = () => process.env.GNANI_API_KEY ?? "";
export const voiceReady = () => Boolean(sarvamKey() || gnaniKey());

export class Ears {
  provider: Provider = sarvamKey() ? "sarvam" : "gnani";
  private live: SarvamStt | SttStream;

  constructor(private lang: string, private names: string[], private events: SttEvents) {
    this.live = this.make();
  }

  private make() {
    const via = viaLocale(this.lang);
    return this.provider === "sarvam"
      ? new SarvamStt(sarvamKey(), sttCode(this.lang, via), this.names, this.events)
      : new SttStream(gnaniKey(), via, this.names, this.events);
  }

  get isOpen() {
    return this.live.isOpen;
  }

  async open() {
    try {
      await this.live.open();
    } catch (e) {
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
  private sarvam = sarvamKey() ? new SarvamTts(sarvamKey()) : null;
  private gnani = gnaniKey() ? new TtsSocket(gnaniKey()) : null;

  async warm() {
    if (this.sarvam) {
      try {
        return await this.sarvam.warm();
      } catch (e) {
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
        if (heard || !this.gnani || (e as Error).message === "cancelled") throw e;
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
