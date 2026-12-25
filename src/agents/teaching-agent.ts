import { retrieveRelevantChunks, ScoredRagChunk } from '@/lib/rag';
import { generateTutorAnswer } from '@/lib/model-gateway';
import {
  QueryUnderstandingOutput,
  SharedConversationState,
  TeachingOutput,
  TeachingOutputSchema,
} from './schemas';

/**
 * Agent 3 — Teaching Agent
 * Retrieves textbook + PYQ passages (Hybrid Search + Reranking), then asks the model for a
 * grounded, student-friendly answer. For "explain again / simpler / give an example" follow-ups it
 * re-uses the PREVIOUS question for retrieval, so the tutor remembers what the topic was.
 */
export async function runTeachingAgent(params: {
  question: string;
  queryInfo: QueryUnderstandingOutput;
  state: SharedConversationState;
}): Promise<{ output: TeachingOutput; retrievedChunks: ScoredRagChunk[] }> {
  const { question, queryInfo, state } = params;

  // Conversational memory: a bare "explain again" means "explain the previous topic again"
  const retrievalQuery = queryInfo.standaloneQuestion ?? question;
  const retrievedChunks = retrieveRelevantChunks(retrievalQuery, queryInfo.unitId, 5);

  const instructions: string[] = [];
  if (queryInfo.isContextualFollowUp) {
    instructions.push(
      'The student did not fully understand your previous explanation of this topic. Re-explain the SAME topic in much simpler words, using one everyday analogy or a tiny worked example.'
    );
  }
  if (queryInfo.intent === 'worked_example') {
    instructions.push(
      'The student wants a numerical solved: show the complete Marks Recipe in "steps" and state the final numeric answer with its SI unit inside "explanation" too.'
    );
  }
  if (queryInfo.studentLevel === 'exam_ready') {
    instructions.push(
      'Write it as a board-exam answer: definition/statement first, then numbered scoring points.'
    );
  }

  const gateway = await generateTutorAnswer(retrievalQuery, retrievedChunks, {
    extraInstruction: instructions.join(' ') || undefined,
    priorMisconception: state.misconceptions[state.misconceptions.length - 1],
  });

  const output = TeachingOutputSchema.parse({
    explanation: gateway.output.explanation,
    steps: gateway.output.steps,
    formulaLatex: gateway.output.formulaLatex,
    examples: retrievedChunks
      .filter((c) => c.contentKind === 'worked_example')
      .slice(0, 2)
      .map((c) => c.title),
    followUpQuestion: gateway.output.followUpQuestion,
    sourceReferences: gateway.verifiedCitations,
    abstained: gateway.abstained,
    groundedScore: gateway.groundedScore,
    modelUsed: gateway.modelUsed,
  });

  return { output, retrievedChunks };
}
