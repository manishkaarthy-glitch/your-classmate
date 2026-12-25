import { checkInputGuardrails, TutorOutput } from './guardrails';
import { retrieveRelevantChunks } from './rag';
import { generateTutorAnswer } from './model-gateway';
import { createTraceId, logTrace } from './observability';
import { saveResponseFeedback, ResponseFeedbackInput } from './feedback-store';

export interface RagAnswerWithMeta extends TutorOutput {
  traceId: string;
  modelUsed: string;
  abstained: boolean;
  groundedScore: number;
  verifiedCitations: string[];
  latencyMs: {
    retrieval: number;
    generation: number;
    total: number;
  };
  /**
   * UI contract: every response carries its own feedback payload spec
   * (positive / negative buttons + bottom comment box tied to traceId).
   */
  feedbackPrompt: {
    traceId: string;
    options: ['positive', 'negative'];
    commentPlaceholder: string;
  };
}

/**
 * Unified Stage-1 RAG Pipeline:
 * Input Guardrails -> Contextual+Semantic BM25 Retrieval -> Zero-Hallucination Gateway
 * -> Groundedness Verification -> Observability Trace Logging -> Feedback Contract
 */
export async function askPhysicsRag(params: {
  question: string;
  chapterId?: string;
}): Promise<RagAnswerWithMeta> {
  const totalStart = Date.now();
  const traceId = createTraceId();

  const guard = checkInputGuardrails(params.question);
  if (!guard.ok) {
    const totalMs = Date.now() - totalStart;
    logTrace({
      traceId,
      timestamp: new Date().toISOString(),
      question: params.question,
      chapterFilter: params.chapterId,
      retrievedChunks: [],
      modelUsed: 'input-guardrail',
      abstained: true,
      groundedScore: 0,
      verifiedCitations: [],
      latencyMs: { retrieval: 0, generation: 0, total: totalMs },
      responseSummary: guard.reason || 'Blocked by input guardrail',
    });

    return {
      explanation: guard.reason || 'Please ask a valid Class 11 Physics question.',
      steps: [],
      followUpQuestion: 'Which unit (1 to 11) would you like help with?',
      sourceReferences: [],
      pyqTags: [],
      suggestEscalation: false,
      traceId,
      modelUsed: 'input-guardrail',
      abstained: true,
      groundedScore: 0,
      verifiedCitations: [],
      latencyMs: { retrieval: 0, generation: 0, total: totalMs },
      feedbackPrompt: {
        traceId,
        options: ['positive', 'negative'],
        commentPlaceholder: 'Write how this response was (helpful, unclear, missing steps)...',
      },
    };
  }

  const rStart = Date.now();
  const chunks = retrieveRelevantChunks(params.question, params.chapterId, 5);
  const retrievalMs = Date.now() - rStart;

  const gStart = Date.now();
  const result = await generateTutorAnswer(params.question, chunks);
  const generationMs = Date.now() - gStart;
  const totalMs = Date.now() - totalStart;

  logTrace({
    traceId,
    timestamp: new Date().toISOString(),
    question: params.question,
    chapterFilter: params.chapterId,
    retrievedChunks: chunks.map((c) => ({
      id: c.id,
      sourceRef: c.sourceRef,
      chapterId: c.chapterId,
      score: c.score,
    })),
    modelUsed: result.modelUsed,
    abstained: result.abstained,
    groundedScore: result.groundedScore,
    verifiedCitations: result.verifiedCitations,
    latencyMs: { retrieval: retrievalMs, generation: generationMs, total: totalMs },
    responseSummary: result.output.explanation,
  });

  return {
    ...result.output,
    traceId,
    modelUsed: result.modelUsed,
    abstained: result.abstained,
    groundedScore: result.groundedScore,
    verifiedCitations: result.verifiedCitations,
    latencyMs: { retrieval: retrievalMs, generation: generationMs, total: totalMs },
    feedbackPrompt: {
      traceId,
      options: ['positive', 'negative'],
      commentPlaceholder: 'Write how this response was (helpful, unclear, missing steps)...',
    },
  };
}

export function submitRagFeedback(input: ResponseFeedbackInput) {
  return saveResponseFeedback(input);
}
