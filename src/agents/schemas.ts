import { z } from 'zod';

// Shared enums across the 5-agent system
export const IntentEnum = z.enum([
  'smalltalk',
  'new_explanation',
  'clarification',
  'worked_example',
  'answer_attempt',
  'escalation_request',
  'out_of_scope',
]);

export const StudentLevelEnum = z.enum(['beginner', 'intermediate', 'exam_ready']);

export const NextAgentEnum = z.enum(['teaching', 'evaluation', 'escalation', 'smalltalk']);

// Agent 2: Query Understanding Output Contract
export const QueryUnderstandingSchema = z.object({
  intent: IntentEnum,
  unitId: z.string().optional(),
  topic: z.string(),
  studentLevel: StudentLevelEnum,
  isFollowUpAnswer: z.boolean(),
  /** Student asked to re-explain / simplify the PREVIOUS topic ("explain again", "give an example") */
  isContextualFollowUp: z.boolean().default(false),
  /** Self-contained question used for retrieval when the message only makes sense with history */
  standaloneQuestion: z.string().optional(),
  detectedMisconception: z.string().optional(),
  recommendedNextAgent: NextAgentEnum,
});
export type QueryUnderstandingOutput = z.infer<typeof QueryUnderstandingSchema>;

// Agent 3: Teaching Agent Output Contract
export const TeachingOutputSchema = z.object({
  explanation: z.string().min(5),
  steps: z.array(z.string()).default([]),
  formulaLatex: z.string().optional(),
  examples: z.array(z.string()).default([]),
  followUpQuestion: z.string().min(3),
  sourceReferences: z.array(z.string()).default([]),
  abstained: z.boolean().default(false),
  groundedScore: z.number().min(0).max(1).default(0),
  modelUsed: z.string(),
});
export type TeachingOutput = z.infer<typeof TeachingOutputSchema>;

// Agent 4: Concept Evaluation Output Contract (Rubric-based, never just a number)
export const RubricVerdictEnum = z.enum([
  'unrelated',
  'mastered',
  'partial',
  'misconception',
  'needs_retry',
]);

export const ConceptEvaluationSchema = z.object({
  verdict: RubricVerdictEnum,
  rubricChecks: z.object({
    conceptualCorrectness: z.boolean(),
    reasoningClarity: z.boolean(),
    usesCorrectPhysicsTerms: z.boolean(),
  }),
  evidence: z.string(),
  detectedMisconception: z.string().optional(),
  feedbackToStudent: z.string(),
  recommendedAction: z.enum(['continue', 'explain_differently', 'give_example', 'consider_escalation']),
});
export type ConceptEvaluationOutput = z.infer<typeof ConceptEvaluationSchema>;

// Agent 5: Human Escalation Output Contract (Consent-based, NEVER auto-books)
export const EscalationOutputSchema = z.object({
  shouldOfferTeacher: z.boolean(),
  reason: z.string(),
  requiresStudentConsent: z.literal(true),
  consentPrompt: z.string(),
  teacherHandoffSummary: z.object({
    studentId: z.string(),
    topic: z.string(),
    unitId: z.string().optional(),
    originalQuestion: z.string(),
    attemptsCount: z.number(),
    identifiedMisconceptions: z.array(z.string()),
    suggestedSlotWindow: z.string(),
  }),
});
export type EscalationOutput = z.infer<typeof EscalationOutputSchema>;

// Shared Conversation State persisted per authenticated student
export interface ConversationTurn {
  role: 'student' | 'assistant';
  text: string;
  agentPath?: string[];
  timestamp: string;
}

export interface SharedConversationState {
  conversationId: string;
  studentId: string;
  currentUnitId?: string;
  currentTopic?: string;
  lastFollowUpQuestion?: string;
  /** The last real student question answered by the Teaching Agent (for "explain again" follow-ups) */
  lastTeachingQuestion?: string;
  /** Explanation the student last saw (reference answer for the Concept Evaluation Agent) */
  lastTeachingExplanation?: string;
  lastSourceReferences: string[];
  consecutiveConfusionCount: number;
  misconceptions: string[];
  awaitingEscalationConsent: boolean;
  turns: ConversationTurn[];
  updatedAt: string;
}

// Final Orchestrator Response Contract (includes traceId + feedbackPrompt)
export interface OrchestratorResponse {
  traceId: string;
  conversationId: string;
  agentsInvoked: string[];
  replyText: string;
  formulaLatex?: string;
  steps: string[];
  followUpQuestion?: string;
  sourceReferences: string[];
  evaluation?: ConceptEvaluationOutput;
  escalation?: EscalationOutput;
  abstained: boolean;
  groundedScore: number;
  modelUsed: string;
  latencyMs: number;
  feedbackPrompt: {
    traceId: string;
    options: ['positive', 'negative'];
    commentPlaceholder: string;
  };
}
