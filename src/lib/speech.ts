import { useEffect, useRef, useCallback, useState } from 'react';

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}
interface SpeechRecognitionResultList {
  length: number;
  [index: number]: { isFinal: boolean; [i: number]: { transcript: string } };
}
interface SRInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEvent) => void) | null;
  onerror: ((e: Event & { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SRConstructor = new () => SRInstance;

function getSR(): SRConstructor | null {
  if (typeof window === 'undefined') return null;
  return (
    (window as unknown as { SpeechRecognition?: SRConstructor }).SpeechRecognition ||
    (window as unknown as { webkitSpeechRecognition?: SRConstructor }).webkitSpeechRecognition ||
    null
  );
}

export type SpeechError =
  | { type: 'not-allowed'; message: string }
  | { type: 'network';     message: string }
  | { type: 'other';       message: string };

export interface UseSpeechOptions {
  wakeWord?: string;
  onFinal: (t: string) => void;
  onInterim?: (t: string) => void;
  onWakeWord?: () => void;
  onListening?: (v: boolean) => void;
  onError?: (e: SpeechError) => void;
  continuous?: boolean;
}

export function useSpeechRecognition(opts: UseSpeechOptions) {
  const {
    wakeWord = 'hey jarvis',
    onFinal, onInterim, onWakeWord, onListening, onError,
    continuous = false,
  } = opts;

  const recRef        = useRef<SRInstance | null>(null);
  const contRef       = useRef(continuous);
  const wakeModeRef   = useRef(false);
  const wakeActiveRef = useRef(false);
  const timerRef      = useRef<ReturnType<typeof setTimeout> | null>(null);
  const networkErrRef = useRef(0);   // count consecutive network errors
  const mountedRef    = useRef(true);

  const [isListening, setIsListening] = useState(false);
  const [wakeMode,    setWakeMode]    = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [permDenied,  setPermDenied]  = useState(false);

  useEffect(() => { contRef.current = continuous; }, [continuous]);
  useEffect(() => {
    setIsSupported(!!getSR());
    return () => { mountedRef.current = false; };
  }, []);

  const clearTimer = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  const stop = useCallback(() => {
    clearTimer();
    recRef.current?.abort();
    recRef.current = null;
    if (mountedRef.current) {
      setIsListening(false);
      setWakeMode(false);
    }
    wakeModeRef.current   = false;
    wakeActiveRef.current = false;
    networkErrRef.current = 0;
    onListening?.(false);
  }, [onListening]);

  const startRec = useCallback((inWakeMode: boolean) => {
    const SR = getSR();
    if (!SR) {
      onError?.({ type: 'other', message: 'Speech recognition not supported. Use Chrome or Edge.' });
      return;
    }

    // Abort previous instance cleanly
    try { recRef.current?.abort(); } catch { /* ignore */ }
    recRef.current = null;

    const rec = new SR();
    // NON-continuous so the browser session stays short — avoids network timeouts
    rec.continuous      = false;
    rec.interimResults  = true;
    rec.lang            = 'en-US';
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      if (!mountedRef.current) return;
      networkErrRef.current = 0;
      setIsListening(true);
      onListening?.(true);
    };

    rec.onresult = (e: SpeechRecognitionEvent) => {
      let interim = '', final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const t = r[0].transcript;
        if (r.isFinal) final += t + ' ';
        else interim += t;
      }
      if (interim) onInterim?.(interim);
      if (!final.trim()) return;

      const normalized = final.trim().toLowerCase();

      if (inWakeMode) {
        if (normalized.includes(wakeWord.toLowerCase())) {
          wakeActiveRef.current = true;
          onWakeWord?.();
          return;
        }
        if (wakeActiveRef.current) {
          wakeActiveRef.current = false;
          onFinal(final.trim());
        }
      } else {
        onFinal(final.trim());
      }
    };

    rec.onerror = (e: Event & { error: string }) => {
      if (!mountedRef.current) return;

      if (e.error === 'not-allowed' || e.error === 'permission-denied') {
        setPermDenied(true);
        setIsListening(false);
        onListening?.(false);
        onError?.({ type: 'not-allowed', message: 'Microphone access denied. Click the mic icon in your browser address bar to allow it.' });
        stop();
        return;
      }

      if (e.error === 'network') {
        networkErrRef.current += 1;
        // Silently retry up to 3 times, then surface a helpful message
        if (networkErrRef.current <= 3) return; // let onend restart
        setIsListening(false);
        onListening?.(false);
        onError?.({
          type: 'network',
          message: 'Speech recognition requires internet access and is blocked by some browsers (e.g. Brave). ' +
                   'Try Chrome or Edge, or use the text input below.',
        });
        stop();
        return;
      }

      // 'no-speech' and 'aborted' are normal — ignore silently
      if (e.error === 'no-speech' || e.error === 'aborted') return;

      onError?.({ type: 'other', message: `Speech error: ${e.error}. Try restarting the mic.` });
    };

    rec.onend = () => {
      if (!mountedRef.current) return;

      // Auto-restart when in continuous or wake-word mode
      if ((contRef.current || wakeModeRef.current) && networkErrRef.current <= 3) {
        timerRef.current = setTimeout(() => {
          if (mountedRef.current && (contRef.current || wakeModeRef.current)) {
            startRec(wakeModeRef.current);
          }
        }, 500);
      } else {
        setIsListening(false);
        onListening?.(false);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      // Already started — ignore
    }
  }, [wakeWord, onFinal, onInterim, onWakeWord, onListening, onError, stop]);

  const startListening = useCallback(() => {
    setPermDenied(false);
    wakeModeRef.current = false;
    setWakeMode(false);
    startRec(false);
  }, [startRec]);

  const startWakeWordMode = useCallback(() => {
    setPermDenied(false);
    wakeModeRef.current = true;
    setWakeMode(true);
    startRec(true);
  }, [startRec]);

  return { isListening, wakeMode, isSupported, permDenied, startListening, stopListening: stop, startWakeWordMode };
}

// ── Text-to-Speech ──────────────────────────────────────────────────────────────

export interface TTSOptions { rate?: number; pitch?: number; volume?: number; }

export function useTTS(opts: TTSOptions = {}) {
  const { rate = 1.0, pitch = 1.05, volume = 1.0 } = opts;
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices,     setVoices]     = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => { window.speechSynthesis.onvoiceschanged = null; };
  }, []);

  const speak = useCallback((text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate   = rate;
    utt.pitch  = pitch;
    utt.volume = volume;
    const best =
      voices.find((v) => v.lang.startsWith('en') && (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Premium'))) ||
      voices.find((v) => v.lang.startsWith('en-US')) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (best) utt.voice = best;
    utt.onstart = () => setIsSpeaking(true);
    utt.onend   = () => setIsSpeaking(false);
    utt.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utt);
  }, [rate, pitch, volume, voices]);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  return { speak, stopSpeaking, isSpeaking, isSupported: 'speechSynthesis' in window };
}
