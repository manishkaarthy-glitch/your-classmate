import { SITE_CONFIG } from '@/config/site';
import {
  EscalationOutput,
  EscalationOutputSchema,
  SharedConversationState,
} from './schemas';

/**
 * Agent 5 — Human Escalation Agent
 * Assesses whether to offer a human teacher (8:00 PM night 10-min Google Meet slot).
 * CRITICAL RULE: NEVER autonomously books a slot — always requires explicit student consent!
 */
export function runHumanEscalationAgent(params: {
  reason: string;
  originalQuestion: string;
  state: SharedConversationState;
}): EscalationOutput {
  const { reason, originalQuestion, state } = params;

  return EscalationOutputSchema.parse({
    shouldOfferTeacher: true,
    reason,
    requiresStudentConsent: true,
    consentPrompt: `Would you like to post this doubt in our free Physics WhatsApp Group so Sir can solve it live in the next Google Meet? Tap "Join Doubt Group" to continue.`,
    teacherHandoffSummary: {
      studentId: state.studentId,
      topic: state.currentTopic || 'Class 11 Physics',
      unitId: state.currentUnitId,
      originalQuestion,
      attemptsCount: state.consecutiveConfusionCount,
      identifiedMisconceptions: state.misconceptions,
      suggestedSlotWindow: SITE_CONFIG.doubtSlotSchedule,
    },
  });
}
