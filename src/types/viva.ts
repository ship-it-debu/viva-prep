export type IscSubject =
  | 'Computer Science'
  | 'Physics'
  | 'Chemistry'
  | 'Biology'
  | 'Mathematics'
  | 'Commerce'
  | 'Accounts'
  | 'Economics'
  | 'Psychology';

export type FileKind = 'pdf' | 'docx' | 'image' | 'code' | 'text';

export interface UploadedProjectFile {
  id: string;
  name: string;
  kind: FileKind;
  mimeType: string;
  size: number;
  extractedText: string;
  /** Base64 data URL (without prefix in payload, stored as data:...;base64,... for preview & multimodal) */
  imageDataUrls?: string[];
  pageCount?: number;
  parseStatus: 'ok' | 'partial' | 'unreadable';
  parseNote?: string;
}

export interface SyllabusChapterMatch {
  id: string;
  classLevel: 'Class 12';
  unit: string;
  chapter: string;
  relevance: string;
}

export interface ProjectAnalysis {
  subject: IscSubject;
  topic: string;
  claimedObjective: string;
  methodologyOrApparatus: string;
  dataOrResults: string;
  diagramsAndFigures: string;
  formulasAndEquations: string;
  codeSummary: string;
  syllabusChapters: SyllabusChapterMatch[];
  isTooThin: boolean;
  thinReason: string;
  missingOrUnreadable: string[];
}

export type QuestionType =
  | 'opening'
  | 'choice_justification'
  | 'syllabus_theory'
  | 'formula_definition'
  | 'what_if'
  | 'errors_limitations'
  | 'code_walkthrough'
  | 'followup_probe';

export type Verdict = 'Correct' | 'Partly correct' | 'Incorrect';

export interface AnswerFeedback {
  verdict: Verdict;
  score: number; // 0 to 5
  gotRight: string;
  wrongOrMissing: string;
  modelAnswer: string;
  deliveryNote: string | null;
  needsFollowUp: boolean;
  followUpFocus?: string;
}

export interface VivaTurn {
  id: string;
  questionNumber: number; // 1-based main question counter or sub-probe
  question: string;
  questionType: QuestionType;
  syllabusTag: string;
  projectAnchor: string;
  userTranscript: string;
  answerOutcome: 'answered' | 'dont_know' | 'skipped' | 'pending';
  feedback: AnswerFeedback | null;
  isFollowUp: boolean;
  durationSeconds?: number;
}

export interface WeakTopicItem {
  topic: string;
  classLevel: string;
  rank: number;
  whatToRevise: string;
}

export interface LikelyVivaQuestion {
  question: string;
  whyAsked: string;
  modelAnswer: string;
}

export interface SessionReport {
  readiness: 'Ready' | 'Needs work' | 'Not ready';
  totalScore: number;
  maxScore: number;
  percentage: number;
  summaryNote: string;
  weakTopics: WeakTopicItem[];
  likelyRealQuestions: LikelyVivaQuestion[];
  worstSpeakingHabits: string[];
  generatedAt: string;
}

export type AppStep = 'upload' | 'scanned' | 'viva' | 'report';

export type VoiceEngineMode = 'speech_api' | 'gemini_live';

export interface VivaSessionState {
  version: number;
  step: AppStep;
  files: UploadedProjectFile[];
  typedNotes: string;
  analysis: ProjectAnalysis | null;
  targetQuestionCount: number;
  turns: VivaTurn[];
  report: SessionReport | null;
  ttsEnabled: boolean;
  preferredEngine: VoiceEngineMode;
  lastUpdatedAt: string;
}
