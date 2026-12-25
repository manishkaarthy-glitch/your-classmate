import { GoogleGenAI } from '@google/genai';
import {
  ConceptEvaluationOutput,
  ConceptEvaluationSchema,
  SharedConversationState,
} from './schemas';

/**
 * Agent 4 — Concept Evaluation Agent
 * Grades a student's reply to the tutor's follow-up question with a conceptual rubric.
 * Order of checks:
 *   1. Known textbook misconceptions (instant, deterministic, costs no quota)
 *   2. Gemini rubric judge, given the explanation the student actually saw as the reference answer
 *   3. Deterministic fallback when the model is unavailable
 * Verdict "unrelated" means the student did NOT answer but asked something new — the orchestrator
 * then re-routes the message to the Teaching Agent instead of marking the student wrong.
 */
export async function runConceptEvaluationAgent(params: {
  studentReply: string;
  state: SharedConversationState;
}): Promise<ConceptEvaluationOutput> {
  const { studentReply, state } = params;
  const lower = studentReply.toLowerCase().trim();
  const followUp = state.lastFollowUpQuestion || 'Explain the Physics concept.';

  // 1. Classic Class 11 misconceptions
  let deterministicMisconception: string | undefined;
  if (/gravity pulls both objects equally|same force on heavy and light/i.test(lower)) {
    deterministicMisconception =
      'Confused equal gravitational acceleration (g) with equal gravitational force (F = mg).';
  } else if (/celsius|centigrade/i.test(lower) && /carnot|efficiency/i.test(followUp.toLowerCase())) {
    deterministicMisconception =
      'Used Celsius instead of Kelvin (T(K) = °C + 273) for Carnot efficiency.';
  } else if (/subtract/i.test(lower) && /error/i.test(followUp.toLowerCase())) {
    deterministicMisconception = 'Assumed measurement errors subtract instead of always adding.';
  }

  if (deterministicMisconception) {
    return ConceptEvaluationSchema.parse({
      verdict: 'misconception',
      rubricChecks: {
        conceptualCorrectness: false,
        reasoningClarity: false,
        usesCorrectPhysicsTerms: true,
      },
      evidence: `Student wrote: "${studentReply}"`,
      detectedMisconception: deterministicMisconception,
      feedbackToStudent: `Good try! Watch out for a classic exam trap: ${deterministicMisconception} Let’s look at it with a simpler step.`,
      recommendedAction:
        state.consecutiveConfusionCount >= 1 ? 'consider_escalation' : 'explain_differently',
    });
  }

  // 2. Gemini rubric judge (with the real reference explanation)
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      'You are a fair, encouraging Class 11 Physics Concept Evaluation Agent for 16-year-old students.',
      `Topic: ${state.currentTopic || 'Class 11 Physics'}`,
      state.lastTeachingExplanation
        ? `Reference explanation the student was given: "${state.lastTeachingExplanation.slice(0, 700)}"`
        : '',
      `Check-question the tutor asked: "${followUp}"`,
      `Student message: "${studentReply}"`,
      '',
      'Decide the verdict:',
      '- "mastered": correct idea in the student\'s own words.',
      '- "partial": mostly right but incomplete.',
      '- "misconception": a clearly wrong idea (name it in detectedMisconception).',
      '- "needs_retry": the student says they do not know / gave nothing usable.',
      '- "unrelated": ONLY if the message is clearly NOT an attempt to answer — e.g. a brand-new question, a new topic request or a greeting.',
      'feedbackToStudent: max 2 short, kind sentences in simple English. For a misconception, include the correct idea in one sentence.',
      'Return ONLY JSON: { "verdict": "mastered"|"partial"|"misconception"|"needs_retry"|"unrelated", "rubricChecks": { "conceptualCorrectness": bool, "reasoningClarity": bool, "usesCorrectPhysicsTerms": bool }, "evidence": string, "detectedMisconception": string (optional), "feedbackToStudent": string, "recommendedAction": "continue"|"explain_differently"|"give_example"|"consider_escalation" }.',
    ]
      .filter(Boolean)
      .join('\n');

    for (const model of ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']) {
      try {
        const resp = await ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: 450 },
        });
        if (resp.text?.trim()) {
          const parsed = ConceptEvaluationSchema.safeParse(JSON.parse(resp.text.trim()));
          if (parsed.success) return parsed.data;
        }
      } catch {
        // try next model, then deterministic fallback
      }
    }
  }

  // 3. Deterministic fallback (offline / ₹0 demo)
  const expressesConfusion = /\b(don'?t know|dont know|confused|no idea|not sure|can'?t|help)\b/i.test(lower);
  if (expressesConfusion || lower.length < 4) {
    return ConceptEvaluationSchema.parse({
      verdict: 'needs_retry',
      rubricChecks: {
        conceptualCorrectness: false,
        reasoningClarity: false,
        usesCorrectPhysicsTerms: false,
      },
      evidence: `Student expressed uncertainty: "${studentReply}"`,
      feedbackToStudent: 'No worries! Let’s break it down with an easier everyday example.',
      recommendedAction:
        state.consecutiveConfusionCount >= 1 ? 'consider_escalation' : 'give_example',
    });
  }

  const hasPhysicsTerms =
    /\b(force|mass|acceleration|velocity|energy|momentum|unit|kelvin|si|proportional|constant|gravity|inertia|pressure|frequency|period)\b/i.test(
      lower
    );

  if (hasPhysicsTerms && lower.split(/\s+/).length >= 5) {
    return ConceptEvaluationSchema.parse({
      verdict: 'mastered',
      rubricChecks: {
        conceptualCorrectness: true,
        reasoningClarity: true,
        usesCorrectPhysicsTerms: true,
      },
      evidence: `Student explained using accurate Physics terms: "${studentReply}"`,
      feedbackToStudent: 'Spot on! You explained the concept clearly. Ready for the next doubt or a numerical?',
      recommendedAction: 'continue',
    });
  }

  return ConceptEvaluationSchema.parse({
    verdict: 'partial',
    rubricChecks: {
      conceptualCorrectness: true,
      reasoningClarity: false,
      usesCorrectPhysicsTerms: hasPhysicsTerms,
    },
    evidence: `Brief or partially complete answer: "${studentReply}"`,
    feedbackToStudent:
      'You are on the right track! Try adding the exact formula or SI unit to make it a full-marks board exam answer.',
    recommendedAction: 'give_example',
  });
}
