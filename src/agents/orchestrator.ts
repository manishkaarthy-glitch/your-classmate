import { checkInputGuardrails } from '@/lib/guardrails';
import { runNemoInputRail, runNemoOutputRail } from '@/lib/nemo-guardrails';
import { createTraceId, logTrace } from '@/lib/observability';
import type { ScoredRagChunk } from '@/lib/rag';
import { loadConversationState, saveConversationState } from './state-store';
import { detectUnitFromText, runQueryUnderstandingAgent } from './query-agent';
import { runTeachingAgent } from './teaching-agent';
import { runConceptEvaluationAgent } from './evaluation-agent';
import { runHumanEscalationAgent } from './escalation-agent';
import { ConceptEvaluationOutput, EscalationOutput, OrchestratorResponse } from './schemas';

const SMALLTALK_REPLY =
  'Vanakkam! I’m Your ClassMate, your Class 11 Physics tutor. Ask me any doubt — a concept, a derivation, a numerical or a previous-year question. For example: “derive escape speed”, “banking of roads” or “Carnot engine efficiency”. You can also tap any glowing formula on the home page.';

/**
 * Agent 1 — Central Orchestrator
 * Conditional routing across Agents 2–5 (never every agent for every message):
 *   smalltalk            -> instant friendly reply (no retrieval, no quota)
 *   teacher request      -> Agent 5 only
 *   answer to follow-up  -> Agent 4 (if the student actually asked something new, re-route to Agent 3)
 *   everything else      -> Agent 3 (+ Agent 5 when the textbook has no evidence / repeated re-asks)
 */
export async function runPhysicsOrchestrator(params: {
  studentId: string;
  conversationId: string;
  message: string;
  chapterId?: string;
}): Promise<OrchestratorResponse> {
  const started = Date.now();
  const traceId = createTraceId();
  const agentsInvoked: string[] = ['orchestrator'];
  const state = loadConversationState(params.studentId, params.conversationId);

  const respond = (r: {
    replyText: string;
    modelUsed: string;
    steps?: string[];
    formulaLatex?: string;
    followUpQuestion?: string;
    sourceReferences?: string[];
    evaluation?: ConceptEvaluationOutput;
    escalation?: EscalationOutput;
    abstained?: boolean;
    groundedScore?: number;
    chunks?: ScoredRagChunk[];
    chapterFilter?: string;
  }): OrchestratorResponse => {
    const latencyMs = Date.now() - started;
    logTrace({
      traceId,
      timestamp: new Date().toISOString(),
      question: params.message,
      chapterFilter: r.chapterFilter ?? params.chapterId,
      retrievedChunks: (r.chunks ?? []).map((c) => ({
        id: c.id,
        sourceRef: c.sourceRef,
        chapterId: c.chapterId,
        score: c.rerankScore ?? c.score,
      })),
      modelUsed: r.modelUsed,
      abstained: r.abstained ?? false,
      groundedScore: r.groundedScore ?? 0,
      verifiedCitations: r.sourceReferences ?? [],
      latencyMs: { retrieval: 0, generation: latencyMs, total: latencyMs },
      responseSummary: r.replyText,
    });

    return {
      traceId,
      conversationId: params.conversationId,
      agentsInvoked,
      replyText: r.replyText,
      formulaLatex: r.formulaLatex,
      steps: r.steps ?? [],
      followUpQuestion: r.followUpQuestion,
      sourceReferences: r.sourceReferences ?? [],
      evaluation: r.evaluation,
      escalation: r.escalation,
      abstained: r.abstained ?? false,
      groundedScore: r.groundedScore ?? 0,
      modelUsed: r.modelUsed,
      latencyMs,
      feedbackPrompt: {
        traceId,
        options: ['positive', 'negative'],
        commentPlaceholder: 'Write how the response is...',
      },
    };
  };

  const recordAssistant = (text: string) => {
    state.turns.push({
      role: 'assistant',
      text,
      agentPath: [...agentsInvoked],
      timestamp: new Date().toISOString(),
    });
    saveConversationState(state);
  };

  // 1. Input guardrails (TypeScript rules + NVIDIA NeMo Guardrails sidecar when running)
  const guard = checkInputGuardrails(params.message);
  const nemoIn = guard.ok
    ? await runNemoInputRail(params.message)
    : { allowed: false, message: guard.reason, rail: 'ts-input' };
  if (!guard.ok || !nemoIn.allowed) {
    const blockReason = !guard.ok ? guard.reason : nemoIn.message;
    return respond({
      replyText: blockReason || 'Please ask a valid Class 11 Physics question.',
      modelUsed: `guardrail:${nemoIn.rail}`,
      abstained: true,
    });
  }

  state.turns.push({
    role: 'student',
    text: params.message,
    timestamp: new Date().toISOString(),
  });

  // 2. Agent 2 — Query Understanding
  agentsInvoked.push('query_understanding');
  let queryInfo = runQueryUnderstandingAgent(params.message, state, params.chapterId);

  // 3A. Greeting / small talk — friendly reply, no retrieval, no escalation
  if (queryInfo.intent === 'smalltalk') {
    recordAssistant(SMALLTALK_REPLY);
    return respond({ replyText: SMALLTALK_REPLY, modelUsed: 'agent-smalltalk', groundedScore: 1 });
  }

  if (queryInfo.unitId) state.currentUnitId = queryInfo.unitId;
  if (queryInfo.topic) state.currentTopic = queryInfo.topic;

  // 3B. Explicit request for the human teacher -> Agent 5 only
  if (queryInfo.recommendedNextAgent === 'escalation') {
    agentsInvoked.push('human_escalation');
    const escalation = runHumanEscalationAgent({
      reason: 'Student explicitly requested live teacher assistance.',
      originalQuestion: params.message,
      state,
    });
    state.awaitingEscalationConsent = true;
    recordAssistant(escalation.consentPrompt);
    return respond({
      replyText: escalation.consentPrompt,
      modelUsed: 'agent-escalation',
      escalation,
      groundedScore: 1,
      chapterFilter: queryInfo.unitId,
    });
  }

  // 3C. Student is answering the tutor's check-question -> Agent 4
  let rerouted = false;
  if (queryInfo.recommendedNextAgent === 'evaluation') {
    agentsInvoked.push('concept_evaluation');
    const evaluation = await runConceptEvaluationAgent({
      studentReply: params.message,
      state,
    });

    if (evaluation.verdict === 'unrelated') {
      // The student actually asked something new: never grade it as a wrong answer.
      rerouted = true;
      const newUnit = detectUnitFromText(params.message.toLowerCase()) ?? params.chapterId;
      queryInfo = {
        ...queryInfo,
        intent: 'new_explanation',
        isFollowUpAnswer: false,
        unitId: newUnit,
        recommendedNextAgent: 'teaching',
      };
      if (newUnit) state.currentUnitId = newUnit;
      state.lastFollowUpQuestion = undefined;
    } else {
      if (
        evaluation.detectedMisconception &&
        !state.misconceptions.includes(evaluation.detectedMisconception)
      ) {
        state.misconceptions.push(evaluation.detectedMisconception);
      }

      if (evaluation.verdict === 'mastered') {
        state.consecutiveConfusionCount = 0;
        state.lastFollowUpQuestion = undefined;
      } else if (evaluation.verdict === 'misconception' || evaluation.verdict === 'needs_retry') {
        // "partial" is progress, not confusion, so it does not count towards escalation
        state.consecutiveConfusionCount += 1;
      }

      let escalation: EscalationOutput | undefined;
      let replyText = evaluation.feedbackToStudent;
      let followUpQuestion: string | undefined;

      if (
        evaluation.recommendedAction === 'consider_escalation' ||
        state.consecutiveConfusionCount >= 2
      ) {
        agentsInvoked.push('human_escalation');
        escalation = runHumanEscalationAgent({
          reason: `Student struggled across ${state.consecutiveConfusionCount} consecutive attempts on ${state.currentTopic}.`,
          originalQuestion: params.message,
          state,
        });
        state.awaitingEscalationConsent = true;
        replyText = `${evaluation.feedbackToStudent}\n\n${escalation.consentPrompt}`;
      } else if (evaluation.verdict !== 'mastered') {
        followUpQuestion = state.lastFollowUpQuestion;
      }

      recordAssistant(replyText);
      return respond({
        replyText,
        modelUsed: 'agent-evaluation',
        followUpQuestion,
        sourceReferences: state.lastSourceReferences,
        evaluation,
        escalation,
        groundedScore: 1,
        chapterFilter: queryInfo.unitId,
      });
    }
  }

  // 3D. Default route: Agent 3 Teaching (Hybrid Search + Reranker + grounded answer)
  agentsInvoked.push('teaching');
  const { output: teaching, retrievedChunks } = await runTeachingAgent({
    question: params.message,
    queryInfo,
    state,
  });

  if (teaching.abstained) {
    state.lastFollowUpQuestion = undefined;
  } else {
    state.lastFollowUpQuestion = teaching.followUpQuestion;
    state.lastSourceReferences = teaching.sourceReferences;
    state.lastTeachingExplanation = teaching.explanation;
    if (!queryInfo.isContextualFollowUp) state.lastTeachingQuestion = params.message;
  }

  // Repeatedly asking to "explain again" is a signal the student is stuck; a new topic resets it
  if (queryInfo.isContextualFollowUp) state.consecutiveConfusionCount += 1;
  else state.consecutiveConfusionCount = 0;

  let escalation: EscalationOutput | undefined;
  const nemoOut = await runNemoOutputRail(teaching.explanation);
  let replyText = nemoOut.sanitized;

  if (teaching.abstained || state.consecutiveConfusionCount >= 3) {
    agentsInvoked.push('human_escalation');
    escalation = runHumanEscalationAgent({
      reason: teaching.abstained
        ? 'Textbook RAG abstained due to insufficient grounded evidence.'
        : 'Student asked for the same topic to be re-explained several times.',
      originalQuestion: params.message,
      state,
    });
    state.awaitingEscalationConsent = true;
    replyText = `${replyText}\n\n${escalation.consentPrompt}`;
  }

  recordAssistant(replyText);
  return respond({
    replyText,
    modelUsed: teaching.modelUsed,
    formulaLatex: teaching.formulaLatex,
    steps: teaching.steps,
    followUpQuestion: teaching.abstained ? undefined : teaching.followUpQuestion,
    sourceReferences: teaching.sourceReferences,
    escalation,
    abstained: teaching.abstained,
    groundedScore: teaching.groundedScore,
    chunks: retrievedChunks,
    chapterFilter: queryInfo.unitId,
  });
}
