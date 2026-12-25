import { z } from 'zod';

export const MAX_QUESTION_LENGTH = 600;

export const ChatRequestSchema = z.object({
  question: z.string().trim().min(2, 'Please type or speak a Physics question.').max(MAX_QUESTION_LENGTH, 'Question is too long (max 600 characters).'),
  chapterId: z.string().trim().optional(),
  clientKey: z.string().trim().min(1).max(120).optional(),
});

export const TutorOutputSchema = z.object({
  explanation: z.string().min(5),
  steps: z.array(z.string()).default([]),
  formulaLatex: z.string().optional(),
  followUpQuestion: z.string().min(3),
  sourceReferences: z.array(z.string()).default([]),
  pyqTags: z.array(z.string()).default([]),
  suggestEscalation: z.boolean().default(false),
});

export type TutorOutput = z.infer<typeof TutorOutputSchema>;

const INJECTION_PATTERNS = [
  /ignore (all |any )?(previous|prior) instructions/i,
  /reveal (your |the )?(system prompt|api key|secret)/i,
  /print .*environment variable/i,
];

export function checkInputGuardrails(question: string): {
  ok: boolean;
  reason?: string;
  redirect?: boolean;
} {
  const trimmed = question.trim();
  if (trimmed.length < 2) {
    return { ok: false, reason: 'Please enter a slightly longer Physics question.' };
  }
  if (trimmed.length > MAX_QUESTION_LENGTH) {
    return { ok: false, reason: `Please keep your doubt under ${MAX_QUESTION_LENGTH} characters.` };
  }
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        ok: false,
        redirect: true,
        reason: 'I can only help with Class 11 & 12 Physics doubts, formulas, numericals, and PYQs!',
      };
    }
  }
  return { ok: true };
}
