// Engineered by uncoalesced
import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function speakPlainText(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-IN';
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore unsupported synthesis environments.
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore.
  }
}

export function useLiveSpeech(onFinalPhrase: (phrase: string) => void) {
  const ctor = getSpeechCtor();
  const supported = Boolean(ctor);

  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wantListeningRef = useRef(false);
  const onPhraseRef = useRef(onFinalPhrase);
  onPhraseRef.current = onFinalPhrase;

  const stop = useCallback(() => {
    wantListeningRef.current = false;
    setListening(false);
    setInterimText('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors.
      }
      recognitionRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    if (!ctor) {
      setError('Live microphone speech recognition is not supported in this browser. Use manual entry or live demo below.');
      return;
    }
    setError(null);
    wantListeningRef.current = true;

    const rec = new ctor();
    rec.lang = 'en-IN';
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript?.trim() ?? '';
        if (!transcript) continue;
        if (result.isFinal) {
          onPhraseRef.current(transcript);
        } else {
          interim += (interim ? ' ' : '') + transcript;
        }
      }
      setInterimText(interim);
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setError('Microphone access was blocked. Allow microphone permission or type what the caller said below.');
        wantListeningRef.current = false;
        setListening(false);
      } else if (ev.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setError(`Speech listener note: ${ev.error}`);
      }
    };

    rec.onend = () => {
      if (wantListeningRef.current) {
        try {
          rec.start();
        } catch {
          wantListeningRef.current = false;
          setListening(false);
        }
      } else {
        setListening(false);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setError('Could not start microphone listener. Check browser microphone permissions.');
      wantListeningRef.current = false;
      setListening(false);
    }
  }, [ctor]);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return { supported, listening, interimText, error, start, stop };
}
