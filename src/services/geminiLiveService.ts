import { GoogleGenAI, LiveServerMessage, Modality, Session } from '@google/genai';
import { ISC_SYLLABUS } from '../data/iscSyllabus';
import { ProjectAnalysis } from '../types/viva';

const LIVE_MODELS = [
  'gemini-3.8-live',
  'gemini-2.5-flash-native-audio-preview-12-2025',
  'gemini-live-2.5-flash-native-audio',
];

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface LiveVivaCallbacks {
  onStatusChange: (
    status: 'disconnected' | 'connecting' | 'connected' | 'fallback',
    message?: string
  ) => void;
  onUserTranscriptChunk: (text: string, isFinal: boolean) => void;
  onExaminerAudioState: (speaking: boolean) => void;
  onExaminerTextChunk?: (text: string) => void;
}

export class GeminiLiveVoiceClient {
  private session: Session | null = null;
  private captureCtx: AudioContext | null = null;
  private playbackCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private nextPlayTime = 0;
  private activeSources: AudioBufferSourceNode[] = [];
  private isMicStreaming = false;
  private callbacks: LiveVivaCallbacks;
  private inputTranscriptAcc = '';

  constructor(callbacks: LiveVivaCallbacks) {
    this.callbacks = callbacks;
  }

  async connect(apiKey: string, analysis: ProjectAnalysis): Promise<boolean> {
    const cleanKey = apiKey.trim();
    if (!cleanKey) {
      this.callbacks.onStatusChange('fallback', 'No API key provided.');
      return false;
    }

    this.disconnect();
    this.callbacks.onStatusChange('connecting', 'Connecting to Gemini Live Audio...');

    const ai = new GoogleGenAI({
      apiKey: cleanKey,
      apiVersion: 'v1beta',
      httpOptions: { apiVersion: 'v1beta' },
    });
    const persona = ISC_SYLLABUS[analysis.subject].examinerPersona;
    const systemInstruction = `You are the voice of a CISCE ISC Class 12 External Viva Examiner for ${analysis.subject}.
Persona: ${persona}
Student's Project: "${analysis.topic}". Objective: ${analysis.claimedObjective}.
When the app sends you a [READ_QUESTION] instruction, speak ONLY that exact question aloud clearly and naturally, as an Indian ISC board examiner would, and then wait silently for the student's spoken answer.
Do not answer your own question. Keep your voice calm, crisp, and authoritative.`;

    for (const model of LIVE_MODELS) {
      try {
        const session = await ai.live.connect({
          model,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction,
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
          callbacks: {
            onopen: () => {
              this.callbacks.onStatusChange(
                'connected',
                `Gemini Live Audio ready (${model})`
              );
            },
            onmessage: (msg: LiveServerMessage) => {
              this.handleServerMessage(msg);
            },
            onerror: (err: unknown) => {
              const reason =
                err instanceof Error ? err.message : 'Live WebSocket error';
              this.callbacks.onStatusChange('fallback', reason);
            },
            onclose: () => {
              this.stopPlayback();
            },
          },
        });
        this.session = session;
        return true;
      } catch {
        // Try next live model candidate
      }
    }

    this.callbacks.onStatusChange(
      'fallback',
      'Gemini Live Audio unavailable for this key/browser — using Web Speech API.'
    );
    return false;
  }

  private handleServerMessage(msg: LiveServerMessage): void {
    const sc = msg.serverContent;
    if (!sc) return;

    if (sc.interrupted) {
      this.stopPlayback();
    }

    if (sc.interimInputTranscription?.text) {
      this.callbacks.onUserTranscriptChunk(
        `${this.inputTranscriptAcc} ${sc.interimInputTranscription.text}`.trim(),
        false
      );
    }

    if (sc.inputTranscription?.text) {
      this.inputTranscriptAcc = `${this.inputTranscriptAcc} ${sc.inputTranscription.text}`.trim();
      this.callbacks.onUserTranscriptChunk(this.inputTranscriptAcc, true);
    }

    if (sc.outputTranscription?.text && this.callbacks.onExaminerTextChunk) {
      this.callbacks.onExaminerTextChunk(sc.outputTranscription.text);
    }

    const parts = sc.modelTurn?.parts || [];
    for (const part of parts) {
      if (part.inlineData?.data && part.inlineData.mimeType?.includes('audio/pcm')) {
        this.enqueuePcm24k(part.inlineData.data);
      }
    }
  }

  private enqueuePcm24k(base64Pcm: string): void {
    try {
      if (!this.playbackCtx) {
        this.playbackCtx = new AudioContext({ sampleRate: 24000 });
      }
      if (this.playbackCtx.state === 'suspended') {
        void this.playbackCtx.resume();
      }

      const bytes = base64ToUint8Array(base64Pcm);
      const samples = new Int16Array(
        bytes.buffer,
        bytes.byteOffset,
        Math.floor(bytes.byteLength / 2)
      );
      if (samples.length === 0) return;

      const audioBuffer = this.playbackCtx.createBuffer(1, samples.length, 24000);
      const floatChannel = audioBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        floatChannel[i] = samples[i] / 32768;
      }

      const source = this.playbackCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.playbackCtx.destination);

      const now = this.playbackCtx.currentTime;
      if (this.nextPlayTime < now) {
        this.nextPlayTime = now + 0.02;
      }
      source.start(this.nextPlayTime);
      this.nextPlayTime += audioBuffer.duration;
      this.activeSources.push(source);
      this.callbacks.onExaminerAudioState(true);

      source.onended = () => {
        this.activeSources = this.activeSources.filter((s) => s !== source);
        if (this.activeSources.length === 0) {
          this.callbacks.onExaminerAudioState(false);
        }
      };
    } catch {
      this.callbacks.onExaminerAudioState(false);
    }
  }

  stopPlayback(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Ignore already-stopped source
      }
    }
    this.activeSources = [];
    this.nextPlayTime = 0;
    this.callbacks.onExaminerAudioState(false);
  }

  async speakQuestion(questionText: string): Promise<boolean> {
    if (!this.session) return false;
    try {
      this.stopPlayback();
      await this.session.sendClientContent({
        turns: [
          {
            role: 'user',
            parts: [
              {
                text: `[READ_QUESTION] Read this exact viva question aloud to the student clearly and concisely, then wait for their answer: "${questionText}"`,
              },
            ],
          },
        ],
        turnComplete: true,
      });
      return true;
    } catch {
      return false;
    }
  }

  async startMicCapture(): Promise<boolean> {
    if (!this.session) return false;
    this.inputTranscriptAcc = '';
    this.stopPlayback();

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      this.captureCtx = new AudioContext({ sampleRate: 16000 });
      this.sourceNode = this.captureCtx.createMediaStreamSource(this.mediaStream);
      this.processorNode = this.captureCtx.createScriptProcessor(4096, 1, 1);

      this.isMicStreaming = true;
      this.processorNode.onaudioprocess = (event) => {
        if (!this.isMicStreaming || !this.session) return;
        const float32 = event.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(float32.length);
        for (let i = 0; i < float32.length; i++) {
          const clamped = Math.max(-1, Math.min(1, float32[i]));
          pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
        }
        const b64 = arrayBufferToBase64(pcm16.buffer);
        try {
          void this.session.sendRealtimeInput({
            audio: {
              data: b64,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } catch {
          // Ignore transient send error
        }
      };

      this.sourceNode.connect(this.processorNode);
      this.processorNode.connect(this.captureCtx.destination);
      return true;
    } catch {
      this.stopMicCapture();
      return false;
    }
  }

  stopMicCapture(): string {
    this.isMicStreaming = false;
    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode.onaudioprocess = null;
      this.processorNode = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.captureCtx) {
      void this.captureCtx.close();
      this.captureCtx = null;
    }
    if (this.session) {
      try {
        void this.session.sendRealtimeInput({ audioStreamEnd: true });
      } catch {
        // Ignore
      }
    }
    return this.inputTranscriptAcc.trim();
  }

  isConnected(): boolean {
    return this.session !== null;
  }

  disconnect(): void {
    this.stopMicCapture();
    this.stopPlayback();
    if (this.session) {
      try {
        this.session.close();
      } catch {
        // Ignore
      }
      this.session = null;
    }
    if (this.playbackCtx) {
      void this.playbackCtx.close();
      this.playbackCtx = null;
    }
  }
}
