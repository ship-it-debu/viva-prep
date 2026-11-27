import { VivaSessionState } from '../types/viva';

const SESSION_STORAGE_KEY = 'viva_prep_session_v1';
const API_KEY_STORAGE_KEY = 'viva_prep_gemini_api_key_v1';

export function createDefaultSessionState(): VivaSessionState {
  return {
    version: 1,
    step: 'upload',
    files: [],
    typedNotes: '',
    analysis: null,
    targetQuestionCount: 10,
    turns: [],
    report: null,
    ttsEnabled: true,
    preferredEngine: 'speech_api',
    lastUpdatedAt: new Date().toISOString(),
  };
}

export function loadSessionState(): VivaSessionState {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return createDefaultSessionState();
    const parsed = JSON.parse(raw) as Partial<VivaSessionState>;
    if (!parsed || typeof parsed !== 'object') {
      return createDefaultSessionState();
    }
    return {
      ...createDefaultSessionState(),
      ...parsed,
      files: Array.isArray(parsed.files) ? parsed.files : [],
      turns: Array.isArray(parsed.turns) ? parsed.turns : [],
    };
  } catch {
    return createDefaultSessionState();
  }
}

export function saveSessionState(state: VivaSessionState): void {
  const payload: VivaSessionState = {
    ...state,
    lastUpdatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // If large base64 images exceed localStorage quota (~5MB), strip heavy imageDataUrls while preserving extractedText + Q&A!
    try {
      const slimmed: VivaSessionState = {
        ...payload,
        files: payload.files.map((f) => ({
          ...f,
          imageDataUrls: undefined,
          parseNote: f.imageDataUrls?.length
            ? `${f.parseNote || ''} (Image preview trimmed in localStorage cache)`.trim()
            : f.parseNote,
        })),
      };
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(slimmed));
    } catch {
      // Ignore storage failure silently
    }
  }
}

export function clearSessionState(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadStoredApiKey(): string {
  try {
    const envKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
    const saved = localStorage.getItem(API_KEY_STORAGE_KEY) || '';
    return saved || envKey || '';
  } catch {
    return '';
  }
}

export function saveStoredApiKey(key: string): void {
  try {
    if (key.trim()) {
      localStorage.setItem(API_KEY_STORAGE_KEY, key.trim());
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}
