// Thin wrapper around the browser Web Speech API (SpeechRecognition). In Chrome the audio is processed
// by Google's service, in Safari by Apple's; the page states this before recording.
type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult:
    ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecCtor = new () => Rec;

function ctor(): RecCtor | null {
  const w = globalThis as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const speechSupported = () => ctor() !== null;

export interface Dictation {
  stop(): void;
}

/**
 * Starts continuous English dictation. `onText(final, interim)` gets the text recognised so far in this session.
 * Browsers end recognition after silence; while not stopped we restart it.
 */
export function startDictation(
  onText: (finalText: string, interim: string) => void,
  onError: (message: string) => void,
  lang = 'en-US',
): Dictation | null {
  const C = ctor();
  if (!C) return null;
  let finalText = '';
  let stopped = false;
  let rec: Rec;
  const begin = () => {
    rec = new C();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += (finalText ? ' ' : '') + r[0].transcript.trim();
        else interim += r[0].transcript;
      }
      onText(finalText, interim.trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      stopped = true;
      onError(
        e.error === 'not-allowed' || e.error === 'service-not-allowed'
          ? 'Mikrofon izni verilmedi.'
          : e.error === 'network'
            ? 'Ses tanıma servisine ulaşılamadı (ağ).'
            : `Ses tanıma hatası: ${e.error}`,
      );
    };
    rec.onend = () => {
      if (!stopped) begin();
    };
    rec.start();
  };
  begin();
  return {
    stop() {
      stopped = true;
      rec.stop();
    },
  };
}
