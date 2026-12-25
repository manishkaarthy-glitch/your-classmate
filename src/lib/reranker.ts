import { ScoredRagChunk } from './rag';

/**
 * Second-Stage Physics-Aware Cross-Feature Reranker
 * Takes the top-N Hybrid Search (BM25 + Semantic RRF) candidates and rescores them using:
 *  1. Exact bigram & trigram phrase overlap between query and chunk text/heading
 *  2. Section-heading & contextual-header alignment
 *  3. Numerical/Worked-Example intent alignment ("calculate", "find", "numerical", digits)
 *  4. Formula/Derivation intent alignment ("derive", "theorem", "formula", "equation")
 *  5. Penalizes noisy index/table-of-contents/exercise-only fragments when concept is requested
 */

const STOP = new Set([
  'the', 'is', 'in', 'of', 'to', 'a', 'an', 'and', 'or', 'for', 'on', 'with',
  'how', 'what', 'why', 'when', 'where', 'can', 'you', 'me', 'tell', 'give',
  'please', 'explain', 'this', 'that', 'from', 'are', 'be', 'about',
  'na', 'enna', 'eppadi', 'epdi', 'yen', 'en', 'ethuku', 'sollu', 'sollunga',
  'puriyala', 'konjam', 'pathi', 'pathhi', 'sir', 'bro', 'anna', 'akka',
]);

function cleanTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

export function rerankChunks(
  query: string,
  candidates: ScoredRagChunk[],
  limit = 5,
  preferredChapterId?: string
): ScoredRagChunk[] {
  if (candidates.length === 0) return [];

  const qLower = query.toLowerCase();
  const qToks = Array.from(new Set(cleanTokens(query)));
  const isNumericalQuery = /\b(numerical|calculate|find|mass|kg|m\/s|newton|joule|watt|example)\b|\d+/.test(qLower);
  const isDerivationQuery = /\b(derive|derivation|prove|theorem|equation|formula|expression)\b/.test(qLower);

  const bigrams: string[] = [];
  for (let i = 0; i < qToks.length - 1; i++) {
    bigrams.push(`${qToks[i]} ${qToks[i + 1]}`);
  }

  const reranked = candidates.map((chunk) => {
    const contentLower = (chunk.rawContent || chunk.content).toLowerCase();
    const headerLower = `${chunk.title} ${chunk.sectionTitle || ''}`.toLowerCase();

    let rerankBoost = 0;

    // 1. Exact bigram match in body & heading
    for (const bg of bigrams) {
      if (contentLower.includes(bg)) rerankBoost += 0.25;
      if (headerLower.includes(bg)) rerankBoost += 0.45;
    }

    // 2. Direct token match inside section heading
    let headerMatches = 0;
    for (const t of qToks) {
      if (headerLower.includes(t)) headerMatches++;
    }
    if (qToks.length > 0) {
      rerankBoost += (headerMatches / qToks.length) * 0.5;
    }

    // 3. Preferred unit alignment (e.g. "inertia" -> Unit 3 vs "moment of inertia" -> Unit 5)
    if (preferredChapterId && chunk.chapterId === preferredChapterId) {
      rerankBoost += 0.45;
    }
    if (
      /\binertia\b/.test(qLower) &&
      !/\b(moment|rotat|axis|rigid|angular|parallel|perpendicular)\b/.test(qLower) &&
      headerLower.includes('moment of inertia')
    ) {
      rerankBoost -= 0.4;
    }

    // 4. Intent-to-contentKind alignment
    if (isNumericalQuery && chunk.contentKind === 'worked_example') {
      rerankBoost += 0.35;
    }
    if (isDerivationQuery && (chunk.contentKind === 'concept' || /equation|theorem|derive|expression/.test(contentLower))) {
      rerankBoost += 0.25;
    }
    if (chunk.contentKind === 'exercise' && !/\b(mcq|exercise|question|pyq|mark)\b/.test(qLower)) {
      rerankBoost -= 0.25;
    }

    // Combine normalized hybrid RRF score (scaled) + rerank cross-features
    const finalRerankScore = Number(((chunk.rrfScore ?? 0) * 100 + rerankBoost).toFixed(3));

    return {
      ...chunk,
      rerankScore: finalRerankScore,
    };
  });

  return reranked
    .sort((a, b) => (b.rerankScore ?? 0) - (a.rerankScore ?? 0))
    .slice(0, limit);
}
