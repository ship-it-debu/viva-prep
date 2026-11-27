interface BrowserSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopTts(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

export function speakTextWithBrowserTts(
  text: string,
  onStart?: () => void,
  onEnd?: () => void
): void {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    onEnd?.();
    return;
  }

  stopTts();
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const preferredVoice =
    voices.find((v) => v.lang === 'en-IN') ||
    voices.find((v) => v.lang.startsWith('en-GB')) ||
    voices.find((v) => v.lang.startsWith('en'));

  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }
  utterance.rate = 0.98;
  utterance.pitch = 1.0;

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utterance);
}

export class BrowserSpeechRecognizer {
  private recognition: BrowserSpeechRecognition | null = null;
  private isListening = false;
  private committedTranscript = '';
  private sessionFinalTranscript = '';

  start(callbacks: {
    onTranscript: (fullText: string, interim: string) => void;
    onError: (message: string) => void;
    onEnd: () => void;
  }): boolean {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError(
        'Browser speech recognition is not supported here. Please use Chrome/Edge on Android or desktop, or type/dictate your answer in the box below.'
      );
      return false;
    }

    this.stop();
    const rec = new Ctor();
    // Android Chrome behaves cleaner with continuous=true + tracking session results from index 0
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-IN';

    this.committedTranscript = '';
    this.sessionFinalTranscript = '';
    this.isListening = true;

    rec.onresult = (event) => {
      let currentFinal = '';
      let currentInterim = '';
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const piece = (result[0]?.transcript || '').trim();
        if (!piece) continue;
        if (result.isFinal) {
          currentFinal = `${currentFinal} ${piece}`.trim();
        } else {
          currentInterim = `${currentInterim} ${piece}`.trim();
        }
      }
      this.sessionFinalTranscript = currentFinal;
      const combined = `${this.committedTranscript} ${currentFinal} ${currentInterim}`
        .replace(/\s+/g, ' ')
        .trim();
      callbacks.onTranscript(combined, currentInterim);
    };

    rec.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      if (event.error === 'not-allowed') {
        this.isListening = false;
        callbacks.onError(
          'Microphone permission was denied. Allow microphone access in your browser settings or type your answer below.'
        );
        return;
      }
      callbacks.onError(`Mic recognition error: ${event.error}`);
    };

    rec.onend = () => {
      if (this.sessionFinalTranscript) {
        this.committedTranscript = `${this.committedTranscript} ${this.sessionFinalTranscript}`
          .replace(/\s+/g, ' ')
          .trim();
        this.sessionFinalTranscript = '';
      }
      if (this.isListening) {
        // Auto-restart if mobile browser pauses after brief silence while user hasn't clicked Stop
        try {
          rec.start();
          return;
        } catch {
          // Fall through to end
        }
      }
      this.isListening = false;
      callbacks.onEnd();
    };

    try {
      rec.start();
      this.recognition = rec;
      return true;
    } catch {
      this.isListening = false;
      callbacks.onError('Could not start microphone recognition.');
      return false;
    }
  }

  stop(): string {
    this.isListening = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }
    const merged = `${this.committedTranscript} ${this.sessionFinalTranscript}`
      .replace(/\s+/g, ' ')
      .trim();
    return merged;
  }
}
