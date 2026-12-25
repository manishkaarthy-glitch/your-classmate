import { GoogleGenAI } from '@google/genai';
import { TutorOutput, TutorOutputSchema } from './guardrails';
import { ScoredRagChunk } from './rag';
import { verifyGroundedness } from './groundedness';
import { extractCanonicalFormula, normalizeEquationsToLatex } from './formula-formatter';

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

// Zero-hallucination gate. We answer only when the retrieved textbook text really contains the
// student's topic: >= 60% of the (IDF-weighted) meaningful query words must appear in some
// retrieved chunk. This works for 1-word queries ("inertia") AND long ones, unlike a fixed score.
export const MIN_IDF_COVERAGE = 0.6;
export const MIN_TOP_SCORE = 4;

export function shouldAbstain(chunks: ScoredRagChunk[]): boolean {
  if (chunks.length === 0) return true;
  const bestCoverage = Math.max(...chunks.map((c) => c.idfCoverage ?? 0));
  const bestScore = Math.max(...chunks.map((c) => c.score));
  return bestCoverage < MIN_IDF_COVERAGE || bestScore < MIN_TOP_SCORE;
}

export interface TutorStyleOptions {
  extraInstruction?: string;
  priorMisconception?: string;
}

function buildSystemPrompt(chunks: ScoredRagChunk[], opts: TutorStyleOptions): string {
  const evidence = chunks
    .map((c, i) => `[Source ${i + 1}: ${c.sourceRef}]\n${c.content.slice(0, 1200)}`)
    .join('\n\n---\n\n');

  return [
    'You are Your ClassMate, a friendly Tamil Nadu State Board (Samacheer Kalvi) Class 11 Physics tutor for 16-year-old students preparing for board exams.',
    '',
    'GROUNDING RULES (mandatory):',
    '1. Use ONLY facts, definitions and formulas that appear in the TEXTBOOK EVIDENCE below. Never invent facts.',
    '2. If the core topic is completely missing from the evidence, say so briefly and set "suggestEscalation": true. Otherwise answer directly; do not add meta-comments about the textbook.',
    '3. Cite ONLY the exact Source references shown in brackets (e.g. "Vol 1 · Unit 3 · p. 134") in "sourceReferences".',
    '',
    'ANSWER QUALITY RULES:',
    '4. "explanation": 2-4 short, simple sentences that directly answer the question. For numericals, state the final numeric answer with its SI unit here as well.',
    '5. "steps": for numericals use Marks-Recipe order — Given, Unit Check, Formula, Substitution, Final Answer (with SI unit). For derivations / 5-mark answers use numbered exam-style points (statement, setup, key steps, result). For plain concepts give 2-4 key points.',
    '6. You MAY do arithmetic and build ONE short worked example when the student asks for it, but only with formulas that appear in the evidence. Double-check every calculation.',
    '7. "followUpQuestion": ONE short check-question at Class 11 level that the student can answer in 1-2 sentences from your explanation. No trivia, no page/table look-ups, nothing beyond the syllabus.',
    '8. Write ALL maths in valid LaTeX: use $...$ inline, put the main equation in "formulaLatex" (no outer $$), use \\frac{a}{b}, \\sqrt{x}, subscripts and superscripts.',
    '9. Use simple English. If the student wrote Tamil-English (Tanglish), still answer in simple English.',
    opts.extraInstruction ? `10. SPECIAL INSTRUCTION FOR THIS REPLY: ${opts.extraInstruction}` : '',
    opts.priorMisconception
      ? `11. Only if relevant, gently address this earlier misconception of the student: ${opts.priorMisconception}`
      : '',
    '',
    'Return ONLY valid JSON: { "explanation": string, "steps": string[], "formulaLatex": string (optional), "followUpQuestion": string, "sourceReferences": string[], "pyqTags": string[], "suggestEscalation": boolean }.',
    '',
    'TEXTBOOK EVIDENCE:',
    evidence,
  ]
    .filter((line) => line !== '')
    .join('\n');
}

export function buildAbstentionOutput(question: string): TutorOutput {
  return {
    explanation: `I couldn't find "${question}" in your Class 11 Physics textbooks (Vol 1 & 2), so I won't guess. Try the exact topic name (for example "escape speed", "banking of roads" or "Carnot engine"), or post it in the doubt group for Sir.`,
    steps: [],
    followUpQuestion: 'Which Class 11 Physics unit (1–11) is this doubt from?',
    sourceReferences: [],
    pyqTags: [],
    suggestEscalation: true,
  };
}

function buildLocalGroundedResponse(question: string, chunks: ScoredRagChunk[]): TutorOutput {
  const top = chunks[0];
  const cleanSnippet = normalizeEquationsToLatex(
    (top.rawContent || top.content)
      .replace(/^\[[^\]]+\]\s*/, '')
      .trim()
      .slice(0, 520)
  );

  const refs = Array.from(new Set(chunks.slice(0, 3).map((c) => c.sourceRef)));
  const pyqTags = Array.from(
    new Set(chunks.filter((c) => c.sourceType === 'pyq').map((c) => c.sourceRef))
  );
  const formulaLatex = extractCanonicalFormula(question, cleanSnippet);

  return {
    explanation: `From your Class 11 Physics textbook (${top.sourceRef}): ${cleanSnippet}${cleanSnippet.length >= 520 ? '...' : ''}`,
    steps: chunks.slice(0, 3).map((c) => `[${c.sourceRef}] ${c.sectionTitle || c.title}`),
    formulaLatex,
    followUpQuestion: `Can you state the key idea of "${top.sectionTitle || top.title}" in your own words?`,
    sourceReferences: refs,
    pyqTags,
    suggestEscalation: false,
  };
}

export interface GatewayResult {
  output: TutorOutput;
  modelUsed: string;
  abstained: boolean;
  groundedScore: number;
  verifiedCitations: string[];
}

/**
 * Single outbound Model Gateway with strict zero-hallucination abstention,
 * Gemini 3.5 Flash Lite -> 3.1 Flash Lite failover, and post-generation groundedness verification.
 */
export async function generateTutorAnswer(
  question: string,
  chunks: ScoredRagChunk[],
  opts: TutorStyleOptions = {}
): Promise<GatewayResult> {
  if (shouldAbstain(chunks)) {
    return {
      output: buildAbstentionOutput(question),
      modelUsed: 'abstention-gate',
      abstained: true,
      groundedScore: 0,
      verifiedCitations: [],
    };
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    const localOut = buildLocalGroundedResponse(question, chunks);
    const check = verifyGroundedness(localOut, chunks);
    return {
      output: { ...localOut, sourceReferences: check.verifiedCitations },
      modelUsed: 'local-textbook-rag',
      abstained: false,
      groundedScore: check.groundedScore,
      verifiedCitations: check.verifiedCitations,
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const systemInstruction = buildSystemPrompt(chunks, opts);

  for (const model of [PRIMARY_MODEL, FALLBACK_MODEL]) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: question,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          temperature: 0.2,
          // 5-mark derivations need room; truncated JSON used to silently fail
          maxOutputTokens: 1400,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) continue;

      const validated = TutorOutputSchema.safeParse(JSON.parse(rawText));
      if (!validated.success) continue;

      const check = verifyGroundedness(validated.data, chunks);
      return {
        output: {
          ...validated.data,
          sourceReferences: check.verifiedCitations,
          suggestEscalation: validated.data.suggestEscalation || !check.isGrounded,
        },
        modelUsed: model,
        abstained: false,
        groundedScore: check.groundedScore,
        verifiedCitations: check.verifiedCitations,
      };
    } catch (err) {
      console.warn(`[ModelGateway] ${model} failed, trying fallback.`, err);
    }
  }

  // Safe non-generative fallback: verified textbook snippet instead of a guess
  const fallbackOut = buildLocalGroundedResponse(question, chunks);
  const check = verifyGroundedness(fallbackOut, chunks);
  return {
    output: { ...fallbackOut, suggestEscalation: true, sourceReferences: check.verifiedCitations },
    modelUsed: 'safe-textbook-fallback',
    abstained: false,
    groundedScore: check.groundedScore,
    verifiedCitations: check.verifiedCitations,
  };
}
