import { GoogleGenAI, Part, Type } from '@google/genai';
import { ISC_SUBJECTS, ISC_SYLLABUS } from '../data/iscSyllabus';
import {
  AnswerFeedback,
  IscSubject,
  ProjectAnalysis,
  QuestionType,
  SessionReport,
  UploadedProjectFile,
  VivaTurn,
} from '../types/viva';
import { buildProjectTextBundle, collectProjectImages } from '../utils/fileParser';

const SCAN_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
];

const FAST_VIVA_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableOrFallbackError(msg: string): boolean {
  return /404|NOT_FOUND|no longer available|not found|503|UNAVAILABLE|high demand|overloaded|429|RESOURCE_EXHAUSTED|try again/i.test(
    msg
  );
}

async function generateWithFallback(
  ai: GoogleGenAI,
  request: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  candidates: string[] = FAST_VIVA_MODELS
) {
  let lastError: unknown;
  const maxPasses = 2;

  for (let pass = 0; pass < maxPasses; pass++) {
    for (const model of candidates) {
      const configWithNoThinking = {
        ...(request.config || {}),
        thinkingConfig: { thinkingBudget: 0 },
      };
      try {
        return await ai.models.generateContent({
          ...request,
          model,
          config: configWithNoThinking,
        });
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);

        // If this model rejects thinkingConfig, retry immediately without thinkingConfig
        if (/thinkingConfig|thinking_budget|thinking/i.test(msg)) {
          try {
            return await ai.models.generateContent({
              ...request,
              model,
            });
          } catch (innerErr) {
            lastError = innerErr;
            const innerMsg =
              innerErr instanceof Error ? innerErr.message : String(innerErr);
            if (!isRetryableOrFallbackError(innerMsg)) {
              throw innerErr;
            }
          }
        } else if (!isRetryableOrFallbackError(msg)) {
          throw err;
        }

        if (/503|UNAVAILABLE|high demand|429/i.test(msg)) {
          await sleep(pass === 0 ? 150 : 450);
        }
      }
    }
  }
  throw lastError;
}

function getClient(apiKey: string): GoogleGenAI {
  const clean = apiKey.trim();
  if (!clean) {
    throw new Error('Please enter your Gemini API key in the top bar first.');
  }
  return new GoogleGenAI({
    apiKey: clean,
    apiVersion: 'v1beta',
    httpOptions: { apiVersion: 'v1beta' },
  });
}

function serializeSyllabusCatalog(): string {
  return ISC_SUBJECTS.map((subj) => {
    const profile = ISC_SYLLABUS[subj];
    const unitText = profile.units
      .map(
        (u) =>
          `  - ${u.classLevel} | ${u.unit}: ${u.chapters.join('; ')}`
      )
      .join('\n');
    return `SUBJECT: ${subj}\n${unitText}`;
  }).join('\n\n');
}

function buildMultimodalProjectParts(
  files: UploadedProjectFile[],
  typedNotes: string
): Part[] {
  const parts: Part[] = [];
  const textBundle = buildProjectTextBundle(files, typedNotes);
  parts.push({
    text: `PROJECT UPLOADED CONTENT:\n${textBundle || '[NO READABLE TEXT WAS EXTRACTED FROM UPLOADED FILES]'}`,
  });

  const images = collectProjectImages(files, 8);
  for (const img of images) {
    parts.push({ text: `[Attached visual/page: ${img.label}]` });
    parts.push({
      inlineData: {
        mimeType: img.mimeType,
        data: img.data,
      },
    });
  }
  return parts;
}

function buildCompactVivaParts(
  files: UploadedProjectFile[],
  typedNotes: string
): Part[] {
  const textBundle = buildProjectTextBundle(files, typedNotes).slice(0, 14000);
  return [
    {
      text: `PROJECT TEXT EXCERPT (for grounding details):\n${textBundle || '[No text extracted]'}`,
    },
  ];
}

export async function analyzeProject(
  apiKey: string,
  files: UploadedProjectFile[],
  typedNotes: string
): Promise<ProjectAnalysis> {
  const ai = getClient(apiKey);
  const projectParts = buildMultimodalProjectParts(files, typedNotes);

  const systemInstruction = `You are an experienced CISCE ISC Class 12 External Project Examiner.
Your task is to read the student's uploaded project files (text, code, PDFs, DOCX, images/diagrams) thoroughly and extract an accurate, factual project scan.

CRITICAL HONESTY RULES:
1. NEVER invent, extrapolate, or hallucinate anything the project did not say.
2. If data, results, apparatus, formulas, diagrams, or code are missing or unreadable in the upload, state explicitly "Not found in upload" or describe exactly what is missing/unreadable in missingOrUnreadable.
3. Set isTooThin = true if the uploaded material lacks enough substance for a genuine ISC Class 12 viva (for example: under ~150 meaningful words with no code/diagrams/data, or just a title page, or completely unreadable scans). Explain specifically what is missing in thinReason.
4. Pick the single best-matching subject from: ${ISC_SUBJECTS.join(', ')}.
5. Map the project onto ONLY real Class 12 chapters from the ISC Class 12 syllabus catalog provided below that the project actually touches. Do NOT refer to or map Class 11 chapters.

ISC CLASS 12 SYLLABUS CATALOG:
${serializeSyllabusCatalog()}`;

  const response = await generateWithFallback(
    ai,
    {
      contents: [
        {
          role: 'user',
          parts: [
            ...projectParts,
            {
              text: 'Scan this ISC project and extract every field accurately. Return JSON matching the schema.',
            },
          ],
        },
      ],
      config: {
        systemInstruction,
        temperature: 0.1,
        responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          subject: {
            type: Type.STRING,
            enum: ISC_SUBJECTS,
          },
          topic: { type: Type.STRING },
          claimedObjective: { type: Type.STRING },
          methodologyOrApparatus: { type: Type.STRING },
          dataOrResults: { type: Type.STRING },
          diagramsAndFigures: { type: Type.STRING },
          formulasAndEquations: { type: Type.STRING },
          codeSummary: { type: Type.STRING },
          syllabusChapters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                classLevel: {
                  type: Type.STRING,
                  enum: ['Class 12'],
                },
                unit: { type: Type.STRING },
                chapter: { type: Type.STRING },
                relevance: { type: Type.STRING },
              },
              required: ['id', 'classLevel', 'unit', 'chapter', 'relevance'],
            },
          },
          isTooThin: { type: Type.BOOLEAN },
          thinReason: { type: Type.STRING },
          missingOrUnreadable: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'subject',
          'topic',
          'claimedObjective',
          'methodologyOrApparatus',
          'dataOrResults',
          'diagramsAndFigures',
          'formulasAndEquations',
          'codeSummary',
          'syllabusChapters',
          'isTooThin',
          'thinReason',
          'missingOrUnreadable',
        ],
      },
    },
  }, SCAN_MODELS);

  const parsed = JSON.parse(response.text || '{}') as ProjectAnalysis;
  return parsed;
}

function formatTurnsHistory(turns: VivaTurn[]): string {
  if (turns.length === 0) return 'No questions asked yet.';
  return turns
    .map((t) => {
      const scoreText = t.feedback
        ? `${t.feedback.verdict} (${t.feedback.score}/5)`
        : t.answerOutcome;
      return `Q${t.questionNumber} [${t.questionType} | ${t.syllabusTag}${t.isFollowUp ? ' | FOLLOW-UP' : ''}]:
Question: ${t.question}
Project Anchor: ${t.projectAnchor}
Student Spoken Answer: ${t.userTranscript || `[${t.answerOutcome}]`}
Evaluation: ${scoreText}${t.feedback ? ` | Missing: ${t.feedback.wrongOrMissing}` : ''}`;
    })
    .join('\n\n');
}

function chooseRecommendedQuestionTypes(
  turns: VivaTurn[],
  hasCode: boolean
): QuestionType[] {
  if (turns.length === 0) return ['opening'];

  const used = new Set(turns.map((t) => t.questionType));
  const candidates: QuestionType[] = [
    'choice_justification',
    'syllabus_theory',
    'formula_definition',
    'what_if',
    'errors_limitations',
  ];
  if (hasCode) candidates.push('code_walkthrough');

  const unused = candidates.filter((c) => !used.has(c));
  return unused.length > 0 ? unused : candidates;
}

export async function generateNextQuestion(
  apiKey: string,
  analysis: ProjectAnalysis,
  files: UploadedProjectFile[],
  typedNotes: string,
  turns: VivaTurn[],
  targetQuestionCount: number,
  forceFollowUpOnLastTurn = false
): Promise<{
  question: string;
  questionType: QuestionType;
  syllabusTag: string;
  projectAnchor: string;
  isFollowUp: boolean;
}> {
  const ai = getClient(apiKey);
  const subjectProfile = ISC_SYLLABUS[analysis.subject];
  const projectParts = buildCompactVivaParts(files, typedNotes);

  const hasCode =
    analysis.subject === 'Computer Science' ||
    (analysis.codeSummary &&
      !/not found|none|no code/i.test(analysis.codeSummary));

  const lastTurn = turns[turns.length - 1];
  const recommendedTypes = chooseRecommendedQuestionTypes(turns, Boolean(hasCode));
  const nextNumber = turns.length + 1;

  const syllabusList = analysis.syllabusChapters
    .map((c) => `- ${c.classLevel} | ${c.unit} -> ${c.chapter} (${c.relevance})`)
    .join('\n');

  const systemInstruction = `You are a real CISCE ISC Class 12 External Viva Examiner for ${analysis.subject}.
PERSONA: ${subjectProfile.examinerPersona}
SCOPE GUARDRAIL: ${subjectProfile.iscScopeGuardrail}
ISC FORMAT: ${subjectProfile.projectFormatNote}

STRICT EXAMINER RULES:
1. Ask ONE single question at a time. Never ask two unrelated questions or dump a list. Keep the question crisp, natural, and spoken (1–3 sentences max). Do NOT use markdown formatting like *asterisks* or **bold** in the spoken question.
2. ZERO generic quiz questions. Every question MUST be directly traceable to a specific detail in the student's uploaded project (quote/name the exact file, circuit, table, formula, variable, company, method, or code block) OR the ISC syllabus theory directly underpinning it.
3. NEVER invent project details. If something in the project is missing or unclear, ask the student directly about that gap (e.g., "Your report states the result is X, but I don't see the sample size or calculation steps — how did you arrive at that?").
4. NEVER repeat a question or angle already covered in the conversation history.
5. Stay strictly within ISC Class 12 scope ONLY (do NOT reference or ask Class 11 topics). If the student's project uses advanced/beyond-syllabus tools (e.g., neural nets, IFRS, college circuits), ask how they would explain the core principle at an ISC Class 12 level.
6. ${
    forceFollowUpOnLastTurn && lastTurn
      ? `IMPORTANT: The student's last answer ("${lastTurn.userTranscript}") was thin, vague, or potentially bluffing. Push back directly on their exact words like a real examiner who smells bluffing (questionType MUST be "followup_probe").`
      : `Pick from these question types to keep a natural viva progression: ${recommendedTypes.join(', ')}.`
  }`;

  const prompt = `CONFIRMED PROJECT SUMMARY:
- Subject: ${analysis.subject}
- Topic: ${analysis.topic}
- Claimed Objective: ${analysis.claimedObjective}
- Method/Apparatus: ${analysis.methodologyOrApparatus}
- Data/Results: ${analysis.dataOrResults}
- Diagrams/Figures: ${analysis.diagramsAndFigures}
- Formulas/Equations: ${analysis.formulasAndEquations}
- Code Summary: ${analysis.codeSummary}
- Missing/Unreadable noted: ${analysis.missingOrUnreadable.join('; ') || 'None'}

MAPPED ISC CLASS 12 SYLLABUS CHAPTERS:
${syllabusList || 'Use core ISC Class 12 syllabus units for this subject only.'}

SESSION PROGRESS: Generating Question ${nextNumber} of ${targetQuestionCount}.

FULL VIVA HISTORY SO FAR:
${formatTurnsHistory(turns)}

Generate the single next spoken viva question now.`;

  const response = await generateWithFallback(ai, {
    contents: [
      {
        role: 'user',
        parts: [...projectParts, { text: prompt }],
      },
    ],
    config: {
      systemInstruction,
      temperature: 0.45,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          questionType: {
            type: Type.STRING,
            enum: [
              'opening',
              'choice_justification',
              'syllabus_theory',
              'formula_definition',
              'what_if',
              'errors_limitations',
              'code_walkthrough',
              'followup_probe',
            ],
          },
          syllabusTag: { type: Type.STRING },
          projectAnchor: { type: Type.STRING },
          isFollowUp: { type: Type.BOOLEAN },
        },
        required: [
          'question',
          'questionType',
          'syllabusTag',
          'projectAnchor',
          'isFollowUp',
        ],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as {
    question: string;
    questionType: QuestionType;
    syllabusTag: string;
    projectAnchor: string;
    isFollowUp: boolean;
  };
  return parsed;
}

export async function gradeSpokenAnswer(
  apiKey: string,
  analysis: ProjectAnalysis,
  files: UploadedProjectFile[],
  typedNotes: string,
  currentTurn: VivaTurn,
  userTranscript: string,
  turnsHistory: VivaTurn[]
): Promise<AnswerFeedback> {
  const ai = getClient(apiKey);
  const subjectProfile = ISC_SYLLABUS[analysis.subject];
  const projectParts = buildCompactVivaParts(files, typedNotes);

  const systemInstruction = `You are a strict, fair CISCE ISC Class 12 External Viva Examiner grading a student's spoken answer.
PERSONA: ${subjectProfile.examinerPersona}
SCOPE: ${subjectProfile.iscScopeGuardrail}

GRADING PRINCIPLES:
- Marks first, then exactly how to get the mark. Strict on technical accuracy, formulas, units, definitions, and project honesty, but never discouraging.
- Compare the student's spoken answer against BOTH the actual uploaded project facts AND ISC Class 12 theory only (do not reference Class 11).
- Check if the student is bluffing, being vague ("it's faster", "better efficiency", "because of the law"), or contradicting their own uploaded project. If so, set needsFollowUp = true and specify followUpFocus!
- Delivery note rules: Set deliveryNote to null UNLESS there is an actual speaking delivery problem in the transcript (e.g., heavy filler words like "um/uh/like/basically", rambling without reaching the point, hedging "I think maybe", way too short/one-liner under 12 words, or robotic memorised-textbook cadence). Do not invent delivery issues if the answer was spoken cleanly.`;

  const prompt = `PROJECT CONTEXT:
Subject: ${analysis.subject} | Topic: ${analysis.topic}
Objective: ${analysis.claimedObjective}
Method/Apparatus: ${analysis.methodologyOrApparatus}
Data/Results: ${analysis.dataOrResults}
Formulas: ${analysis.formulasAndEquations}
Code: ${analysis.codeSummary}

PRIOR VIVA TURNS:
${formatTurnsHistory(turnsHistory)}

CURRENT QUESTION BEING GRADED:
Question #${currentTurn.questionNumber} (${currentTurn.questionType} | ${currentTurn.syllabusTag}):
"${currentTurn.question}"
Project Anchor: ${currentTurn.projectAnchor}

STUDENT'S SPOKEN TRANSCRIPT:
"${userTranscript}"

Grade this answer strictly out of 5 and provide:
- verdict: "Correct" (4-5), "Partly correct" (2-3), or "Incorrect" (0-1)
- score: integer 0..5
- gotRight: One crisp sentence on what they got right (or "Attempted the response, though the core concept was missed." if nothing was right).
- wrongOrMissing: Be very specific — name the exact ISC term, formula, unit, variable, code line, or logical step they skipped or got wrong.
- modelAnswer: Exactly how a top ISC Class 12 student would answer this verbally in 30–45 seconds (70–110 words, spoken clarity, accurate ISC terminology).
- deliveryNote: String noting speaking habit problem, or null if delivery was fine.
- needsFollowUp: Boolean — true if the answer was vague/thin/incomplete enough that a real examiner would press with a follow-up probe right now.
- followUpFocus: Short note on what to press if needsFollowUp is true.`;

  const response = await generateWithFallback(ai, {
    contents: [
      {
        role: 'user',
        parts: [...projectParts, { text: prompt }],
      },
    ],
    config: {
      systemInstruction,
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          verdict: {
            type: Type.STRING,
            enum: ['Correct', 'Partly correct', 'Incorrect'],
          },
          score: { type: Type.INTEGER },
          gotRight: { type: Type.STRING },
          wrongOrMissing: { type: Type.STRING },
          modelAnswer: { type: Type.STRING },
          deliveryNote: { type: Type.STRING, nullable: true },
          needsFollowUp: { type: Type.BOOLEAN },
          followUpFocus: { type: Type.STRING, nullable: true },
        },
        required: [
          'verdict',
          'score',
          'gotRight',
          'wrongOrMissing',
          'modelAnswer',
          'deliveryNote',
          'needsFollowUp',
        ],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as AnswerFeedback;
  parsed.score = Math.max(0, Math.min(5, Math.round(parsed.score)));
  return parsed;
}

export async function revealDontKnowAnswer(
  apiKey: string,
  analysis: ProjectAnalysis,
  files: UploadedProjectFile[],
  typedNotes: string,
  currentTurn: VivaTurn
): Promise<AnswerFeedback> {
  const ai = getClient(apiKey);
  const projectParts = buildCompactVivaParts(files, typedNotes);

  const response = await generateWithFallback(ai, {
    contents: [
      {
        role: 'user',
        parts: [
          ...projectParts,
          {
            text: `The ISC Class 12 ${analysis.subject} student clicked "I don't know — show me the answer" for this viva question about their project ("${analysis.topic}"):

Question: "${currentTurn.question}"
Syllabus Tag: ${currentTurn.syllabusTag}
Project Anchor: ${currentTurn.projectAnchor}

Provide:
- wrongOrMissing: What core ISC concept/project detail they need to review to answer this.
- modelAnswer: How a top ISC student would answer this aloud in 30–45 seconds (70–110 words), grounded in their actual project.`,
          },
        ],
      },
    ],
    config: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          wrongOrMissing: { type: Type.STRING },
          modelAnswer: { type: Type.STRING },
        },
        required: ['wrongOrMissing', 'modelAnswer'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as {
    wrongOrMissing: string;
    modelAnswer: string;
  };

  return {
    verdict: 'Incorrect',
    score: 0,
    gotRight: 'Honest admission — better than bluffing in front of an ISC external examiner.',
    wrongOrMissing: parsed.wrongOrMissing,
    modelAnswer: parsed.modelAnswer,
    deliveryNote: null,
    needsFollowUp: false,
  };
}

export async function generateSessionReport(
  apiKey: string,
  analysis: ProjectAnalysis,
  turns: VivaTurn[]
): Promise<SessionReport> {
  const ai = getClient(apiKey);

  const scoredTurns = turns.filter((t) => t.answerOutcome !== 'skipped');
  const totalScore = scoredTurns.reduce(
    (sum, t) => sum + (t.feedback?.score ?? 0),
    0
  );
  const maxScore = Math.max(scoredTurns.length * 5, 5);
  const percentage = Math.round((totalScore / maxScore) * 100);

  const prompt = `You are a senior CISCE ISC Class 12 Examiner compiling the final Viva Prep Readiness Report.

PROJECT:
Subject: ${analysis.subject}
Topic: ${analysis.topic}
Objective: ${analysis.claimedObjective}
Method/Apparatus: ${analysis.methodologyOrApparatus}
Data/Results: ${analysis.dataOrResults}
Formulas: ${analysis.formulasAndEquations}
Code: ${analysis.codeSummary}
Mapped Syllabus Chapters: ${analysis.syllabusChapters.map((c) => `${c.classLevel}: ${c.chapter}`).join(' | ')}

SCORE SO FAR: ${totalScore} / ${maxScore} (${percentage}%)

COMPLETE VIVA TRANSCRIPT & FEEDBACK:
${formatTurnsHistory(turns)}

Produce a comprehensive, honest end-of-session report:
1. readiness: "Ready" (>= 75% and solid conceptual clarity), "Needs work" (45–74% or major gaps on key topics), or "Not ready" (< 45% or unable to defend basic project claims).
2. summaryNote: 2 crisp sentences summarizing viva readiness and biggest mark-winning opportunity.
3. weakTopics: Ranked list (1 = weakest) of ISC Class 12 syllabus topics where the student lost marks or hesitated, with classLevel ("Class 12") and exact whatToRevise guidance. Do NOT list Class 11 topics.
4. likelyRealQuestions: Exactly 5 high-probability questions the real CISCE external examiner is most likely to ask about THIS specific project, with whyAsked and a crisp 30–45s spoken modelAnswer for each.
5. worstSpeakingHabits: Exactly 3 concrete speaking/delivery habits observed across their transcripts (or constructive communication upgrades if transcripts were brief/skipped).`;

  const response = await generateWithFallback(ai, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      temperature: 0.25,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          readiness: {
            type: Type.STRING,
            enum: ['Ready', 'Needs work', 'Not ready'],
          },
          summaryNote: { type: Type.STRING },
          weakTopics: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING },
                classLevel: { type: Type.STRING },
                rank: { type: Type.INTEGER },
                whatToRevise: { type: Type.STRING },
              },
              required: ['topic', 'classLevel', 'rank', 'whatToRevise'],
            },
          },
          likelyRealQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                whyAsked: { type: Type.STRING },
                modelAnswer: { type: Type.STRING },
              },
              required: ['question', 'whyAsked', 'modelAnswer'],
            },
          },
          worstSpeakingHabits: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'readiness',
          'summaryNote',
          'weakTopics',
          'likelyRealQuestions',
          'worstSpeakingHabits',
        ],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as Omit<
    SessionReport,
    'totalScore' | 'maxScore' | 'percentage' | 'generatedAt'
  >;

  return {
    ...parsed,
    totalScore,
    maxScore,
    percentage,
    generatedAt: new Date().toISOString(),
  };
}

export function isIscSubject(value: string): value is IscSubject {
  return (ISC_SUBJECTS as string[]).includes(value);
}
