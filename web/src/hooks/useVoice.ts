import { useCallback, useEffect, useRef, useState } from 'react';

/* ------------------------------ Recognition ----------------------------- */

type VoiceStatus = 'idle' | 'requesting' | 'listening' | 'review' | 'error';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
  length: number;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechRecognitionResultLike };
}
interface SpeechRecognitionErrorLike {
  error: string;
  message?: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
}
type RecognitionConstructor = new () => SpeechRecognitionLike;

function getRecognitionConstructor(): RecognitionConstructor | null {
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export const voiceSupportStatus = (() => {
  if (typeof window === 'undefined') return false;
  return Boolean(getRecognitionConstructor());
})();

export function useVoiceInput(onFinal: (transcript: string) => void) {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalRef = useRef('');
  const supported = voiceSupportStatus;

  const cleanup = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.onstart = null;
    recognition.onend = null;
    recognition.onerror = null;
    recognition.onresult = null;
    try {
      recognition.abort();
    } catch {
      /* already stopped */
    }
    recognitionRef.current = null;
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const stop = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    try {
      recognition.stop();
    } catch {
      /* ignore */
    }
  }, []);

  const start = useCallback(() => {
    if (!supported) {
      setStatus('error');
      setError('This browser does not support speech recognition. Chrome or Edge work best — you can type instead.');
      return;
    }
    cleanup();
    setError(null);
    setInterim('');
    finalRef.current = '';

    const Constructor = getRecognitionConstructor();
    if (!Constructor) return;

    const recognition = new Constructor();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setStatus('listening');

    recognition.onresult = (event) => {
      let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result) continue;
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) finalRef.current += text;
        else interimText += text;
      }
      setInterim(interimText || finalRef.current);
    };

    recognition.onerror = (event) => {
      const messages: Record<string, string> = {
        'not-allowed': 'Microphone access was blocked. Allow it in your browser settings, or type your message instead.',
        'service-not-allowed': 'Speech recognition is blocked in this browser context. Typing still works.',
        'no-speech': 'We did not hear anything. Try again a little closer to the mic.',
        'audio-capture': 'No microphone was found on this device. You can type instead.',
        network: 'Speech recognition needs a network connection in this browser.',
        aborted: '',
      };
      const message = messages[event.error] ?? 'Speech recognition stopped unexpectedly. You can try again or type.';
      if (message) {
        setError(message);
        setStatus('error');
      } else {
        setStatus('idle');
      }
    };

    recognition.onend = () => {
      const transcript = finalRef.current.trim();
      if (transcript) {
        setInterim(transcript);
        setStatus('review');
        onFinal(transcript);
      } else {
        setStatus((current) => (current === 'error' ? current : 'idle'));
      }
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    setStatus('requesting');
    try {
      recognition.start();
    } catch {
      setStatus('error');
      setError('The microphone is already in use. Close other recording apps and try again.');
    }
  }, [cleanup, onFinal, supported]);

  const reset = useCallback(() => {
    cleanup();
    setStatus('idle');
    setInterim('');
    setError(null);
    finalRef.current = '';
  }, [cleanup]);

  return { supported, status, interim, error, start, stop, reset, setError };
}

/* -------------------------------- Synthesis ----------------------------- */

export function useSpeech() {
  const [enabled, setEnabledState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mh:tts') !== 'off';
    } catch {
      return true;
    }
  });
  const [speaking, setSpeaking] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setSpeakingId(null);
  }, [supported]);

  const speak = useCallback(
    (text: string, id?: string) => {
      if (!supported || !enabled || !text.trim()) return;
      window.speechSynthesis.cancel();
      const targetId = id ?? null;
      const utterance = new SpeechSynthesisUtterance(text.slice(0, 4000));
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.onstart = () => {
        setSpeaking(true);
        setSpeakingId(targetId);
      };
      utterance.onend = () => {
        setSpeaking(false);
        setSpeakingId(null);
      };
      utterance.onerror = () => {
        setSpeaking(false);
        setSpeakingId(null);
      };
      setSpeaking(true);
      setSpeakingId(targetId);
      window.speechSynthesis.speak(utterance);
    },
    [enabled, supported],
  );

  const setEnabled = useCallback((value: boolean) => {
    setEnabledState(value);
    try {
      localStorage.setItem('mh:tts', value ? 'on' : 'off');
    } catch {
      /* storage unavailable */
    }
    if (!value && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      setSpeakingId(null);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = () => {
      setSpeaking(false);
      setSpeakingId(null);
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  return { supported, enabled, setEnabled, speaking, speakingId, speak, stop };
}
