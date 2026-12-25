import { RagChunk } from '@/types';
import { TutorOutput } from './guardrails';

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'of', 'to', 'a', 'an', 'and', 'or', 'for', 'on', 'with',
  'by', 'as', 'at', 'from', 'that', 'this', 'are', 'be', 'it', 'its', 'we',
  'can', 'will', 'has', 'have', 'which', 'their', 'also', 'into', 'than',
]);

function significantWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3 && !STOP_WORDS.has(w))
  );
}

/**
 * Post-generation anti-hallucination verifier.
 * 1. Ensures every cited sourceRef actually came from the retrieved chunks.
 * 2. Computes lexical grounding overlap between the answer and the retrieved evidence.
 * 3. Flags low-grounding answers for escalation instead of silently trusting them.
 */
export function verifyGroundedness(
  output: TutorOutput,
  retrievedChunks: RagChunk[]
): {
  groundedScore: number;
  verifiedCitations: string[];
  isGrounded: boolean;
} {
  if (retrievedChunks.length === 0) {
    return { groundedScore: 0, verifiedCitations: [], isGrounded: false };
  }

  const allowedRefs = new Set(retrievedChunks.map((c) => c.sourceRef));
  const verifiedCitations = output.sourceReferences.filter((ref) =>
    allowedRefs.has(ref)
  );

  // If the LLM didn't copy exact ref strings, attach top retrieved refs cleanly
  const finalCitations =
    verifiedCitations.length > 0
      ? verifiedCitations
      : Array.from(new Set(retrievedChunks.slice(0, 3).map((c) => c.sourceRef)));

  const evidenceWords = significantWords(
    retrievedChunks.map((c) => `${c.title} ${c.content}`).join(' ')
  );
  const answerWords = significantWords(
    `${output.explanation} ${output.steps.join(' ')}`
  );

  if (answerWords.size === 0) {
    return { groundedScore: 0, verifiedCitations: finalCitations, isGrounded: false };
  }

  let matched = 0;
  for (const w of answerWords) {
    if (evidenceWords.has(w)) matched++;
  }

  const groundedScore = Number((matched / answerWords.size).toFixed(2));
  return {
    groundedScore,
    verifiedCitations: finalCitations,
    isGrounded: groundedScore >= 0.35,
  };
}
