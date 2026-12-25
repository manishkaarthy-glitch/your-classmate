import { CHAPTERS } from '@/data/physics-data';
import {
  QueryUnderstandingOutput,
  QueryUnderstandingSchema,
  SharedConversationState,
} from './schemas';

// Ordered MOST-SPECIFIC FIRST so "moment of inertia" -> Unit 5 (not Unit 3's "inertia")
// and "escape velocity" -> Unit 6 (not Unit 2's "velocity").
const UNIT_KEYWORDS: Array<{ unitId: string; pattern: RegExp }> = [
  { unitId: 'unit-6', pattern: /\b(escape (speed|velocity)|orbital (speed|velocity)|satellites?|kepler\w*|gravitation\w*|acceleration due to gravity|gravity)\b/i },
  { unitId: 'unit-5', pattern: /\b(moment of inertia|radius of gyration|angular momentum|torque|rigid bod(y|ies)|cent(re|er) of mass|parallel axis|perpendicular axis|rolling)\b/i },
  { unitId: 'unit-9', pattern: /\b(kinetic theory|ideal gas|rms speed|degrees of freedom|equipartition|mean free path|avogadro)\b/i },
  { unitId: 'unit-8', pattern: /\b(thermodynamic\w*|carnot|mayer\w*|isothermal|adiabatic|calorimetry|latent heat|specific heat|heat engine|first law|entropy|heat|temperature)\b/i },
  { unitId: 'unit-10', pattern: /\b(shm|simple harmonic|pendulum|spring constant|oscillat\w*|resonance|damped)\b/i },
  { unitId: 'unit-11', pattern: /\b(wave\w*|doppler|beats|standing wave|organ pipe|transverse|longitudinal|sound|harmonics?)\b/i },
  { unitId: 'unit-7', pattern: /\b(elastic\w*|hooke\w*|young'?s modulus|bulk modulus|surface tension|capillar\w*|jurin\w*|viscosity|stokes|bernoulli\w*|reynolds|stress|strain|fluids?)\b/i },
  { unitId: 'unit-4', pattern: /\b(work[- ]energy|kinetic energy|potential energy|conservative|collisions?|vertical circle|power|work done|work)\b/i },
  { unitId: 'unit-3', pattern: /\b(newton\w*|(?<!moment of )inertia|momentum|impulse|friction|banking|pulley|tension|laws? of motion|free body|equilibrium|centripetal|force)\b/i },
  { unitId: 'unit-2', pattern: /\b(kinematic\w*|projectile|vectors?|velocity|acceleration|displacement|relative velocity|speed)\b/i },
  { unitId: 'unit-1', pattern: /\b(dimension\w*|homogeneity|errors?|significant figures?|measurement|vernier|screw gauge|si units?)\b/i },
];

/** Returns the Samacheer Kalvi unit id a piece of text is about, if any. */
export function detectUnitFromText(text: string): string | undefined {
  for (const u of UNIT_KEYWORDS) {
    if (u.pattern.test(text)) return u.unitId;
  }
  return undefined;
}

const QUESTION_STARTERS =
  /^(what|why|how|when|where|which|who|whom|whose|can|could|is|are|was|were|do|does|did|will|would|should|derive|state|define|explain|describe|calculate|find|solve|give|write|list|tell|show|prove|discuss|compare|differentiate|distinguish|mention|name|illustrate|obtain|determine|evaluate|sketch|draw|difference|meaning|formula|formulae|unit|units|example|examples|numerical|numericals|problem|definition|derivation|theorem|law|principle|importance|applications?|types?|advantages?|limitations?)\b/i;

// Tanglish (Tamil written in English letters) question markers
const TANGLISH_QUESTION = /\b(enna|eppadi|yen|sollu|solluga|vilakkam|vilakku|theriyuma|epdi)\b/i;

// Student wants the PREVIOUS topic explained again / more simply / with an example
const CLARIFY =
  /\b(again|simpler|simple words|simple way|easier|easy way|once more|explain more|in detail|more detail|didn'?t (get|understand)|don'?t understand|dont understand|not clear|puriyala|purila|example please|give (me )?(an? )?(another )?example|another example|elaborate)\b/i;

const CONFUSION =
  /\b(don'?t know|dont know|not sure|no idea|confused|can'?t (do|solve|understand))\b/i;

const GREETING =
  /^(hi+|hello+|hey+|hai|vanakkam|namaste|good (morning|afternoon|evening|night)|thanks?|thank you|thx|ok|okay|bye|test|testing|yo)\b/;
const GREETING_FILLER = new Set([
  'hi', 'hello', 'hey', 'hai', 'vanakkam', 'namaste', 'good', 'morning', 'afternoon', 'evening',
  'night', 'thanks', 'thank', 'thx', 'ok', 'okay', 'bye', 'test', 'testing', 'yo', 'sir', 'madam',
  'mam', 'miss', 'teacher', 'bro', 'anna', 'there', 'all', 'everyone', 'you', 'so', 'much', 'a',
  'lot', 'very', 'physimate', 'classmate', 'bot', 'ai', 'tutor',
]);

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'does', 'what',
  'which', 'when', 'where', 'into', 'than', 'then', 'there', 'their', 'about', 'your',
]);

function significantWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3 && !STOPWORDS.has(w))
      .map((w) => w.replace(/(ing|ed|es|s)$/, ''))
  );
}

function overlapCount(a: string, b: string): number {
  const wa = significantWords(a);
  const wb = significantWords(b);
  let n = 0;
  for (const w of wa) if (wb.has(w)) n++;
  return n;
}

/** "hi", "hello sir", "thanks!" — never a physics doubt, never needs retrieval or a daily-quota credit. */
export function isSmallTalk(message: string): boolean {
  const t = message
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t || !GREETING.test(t)) return false;
  const words = t.split(' ');
  if (words.length > 6) return false;
  if (detectUnitFromText(t)) return false;
  return words.every((w) => GREETING_FILLER.has(w));
}

/**
 * Agent 2 — Query Understanding Agent
 * Deterministic (zero LLM quota) classification of intent, Physics unit, student level,
 * conversational follow-ups and next-agent routing.
 *
 * Key rule: a message is only an "answer to the tutor's follow-up question" when it really
 * looks like one. New topics, new questions, greetings and "explain again" requests are NEVER
 * graded as wrong answers.
 */
export function runQueryUnderstandingAgent(
  message: string,
  state: SharedConversationState,
  explicitChapterId?: string
): QueryUnderstandingOutput {
  const text = message.trim();
  const lower = text.toLowerCase();
  const wordCount = lower.split(/\s+/).filter(Boolean).length;

  const asksForTeacher =
    /\b(call sir|talk to sir|human teacher|google meet|book a slot|whatsapp sir|need live help|connect me to sir)\b/i.test(
      lower
    );

  const smalltalk = isSmallTalk(text);
  const keywordUnit = detectUnitFromText(lower);
  const pending = Boolean(state.lastFollowUpQuestion);

  const startsLikeQuestion =
    /\?\s*$/.test(text) || QUESTION_STARTERS.test(lower) || TANGLISH_QUESTION.test(lower);
  const isClarification = CLARIFY.test(lower);

  // Re-explain / simplify the PREVIOUS topic (message has no physics topic of its own)
  const isContextualFollowUp =
    isClarification && !keywordUnit && Boolean(state.lastTeachingQuestion);
  const standaloneQuestion = isContextualFollowUp ? state.lastTeachingQuestion : undefined;

  // Is this a brand-new topic rather than an answer to the pending follow-up?
  const overlap = overlapCount(text, state.lastFollowUpQuestion ?? '');
  const newTopic =
    Boolean(keywordUnit && state.currentUnitId && keywordUnit !== state.currentUnitId) ||
    Boolean(keywordUnit && wordCount <= 4 && overlap === 0);

  const isFollowUpAnswer =
    pending &&
    !asksForTeacher &&
    !smalltalk &&
    !isClarification &&
    !startsLikeQuestion &&
    !newTopic;

  // Intent
  let intent: QueryUnderstandingOutput['intent'] = 'new_explanation';
  if (smalltalk) intent = 'smalltalk';
  else if (asksForTeacher) intent = 'escalation_request';
  else if (isFollowUpAnswer) intent = 'answer_attempt';
  else if (isClarification) intent = 'clarification';
  else if (/\b(numerical|calculate|example|problem|solve)\b|\d+/.test(lower)) intent = 'worked_example';

  // Unit: explicit UI chapter > keywords > (only for conversational continuations) the active unit
  let unitId = explicitChapterId || keywordUnit;
  if (!unitId && (isContextualFollowUp || isFollowUpAnswer) && state.currentUnitId) {
    unitId = state.currentUnitId;
  }

  const matchedChapter = CHAPTERS.find((c) => c.id === unitId);
  const topic = matchedChapter ? matchedChapter.title : state.currentTopic || 'Class 11 Physics';

  const studentLevel: QueryUnderstandingOutput['studentLevel'] =
    /\b(5 mark|2 mark|3 mark|public exam|derive|proof|board exam)\b/i.test(lower)
      ? 'exam_ready'
      : /\b(basic|simple|beginner|easy)\b/i.test(lower)
      ? 'beginner'
      : 'intermediate';

  const recommendedNextAgent: QueryUnderstandingOutput['recommendedNextAgent'] = smalltalk
    ? 'smalltalk'
    : intent === 'escalation_request'
    ? 'escalation'
    : intent === 'answer_attempt'
    ? 'evaluation'
    : 'teaching';

  return QueryUnderstandingSchema.parse({
    intent,
    unitId,
    topic,
    studentLevel,
    isFollowUpAnswer: isFollowUpAnswer || (pending && CONFUSION.test(lower) && !startsLikeQuestion && !newTopic),
    isContextualFollowUp,
    standaloneQuestion,
    detectedMisconception: state.misconceptions[state.misconceptions.length - 1],
    recommendedNextAgent,
  });
}
