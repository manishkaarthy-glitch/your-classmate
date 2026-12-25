import fs from 'node:fs';
import path from 'node:path';
import { LOCAL_RAG_CHUNKS } from '@/data/physics-data';
import { RagChunk } from '@/types';
import { rerankChunks } from './reranker';

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'of', 'to', 'a', 'an', 'and', 'or', 'for', 'on', 'with',
  'how', 'what', 'why', 'when', 'where', 'can', 'you', 'me', 'tell', 'give',
  'please', 'explain', 'solve', 'find', 'this', 'that', 'from', 'are', 'be',
  'about', 'between', 'derive', 'state', 'define', 'write', 'short', 'note',
  'does', 'do', 'did', 'it', 'its', 'by', 'as', 'at', 'was', 'were', 'will',
  'would', 'should', 'could', 'which', 'who', 'whom', 'there', 'their', 'then',
  'than', 'also', 'into', 'some', 'any', 'one', 'two', 'has', 'have', 'had',
  'mark', 'marks', 'answer', 'question', 'sir',
  // Common Tanglish question/filler particles so "escape speed na enna" -> ["escape", "speed"]
  'na', 'enna', 'eppadi', 'epdi', 'yen', 'en', 'ethuku', 'edhu', 'entha',
  'sollu', 'sollunga', 'puriyala', 'konjam', 'panna', 'pannunga', 'pathi',
  'pathhi', 'kudu', 'kudunga', 'bro', 'anna', 'akka', 'ma',
]);

// Physics synonym expansion for dense semantic matching
const PHYSICS_SYNONYMS: Record<string, string[]> = {
  velocity: ['speed', 'motion', 'displacement'],
  speed: ['velocity', 'motion'],
  gravity: ['gravitation', 'gravitational', 'earth'],
  gravitation: ['gravity', 'escape', 'orbital', 'kepler'],
  heat: ['thermodynamics', 'thermal', 'temperature', 'carnot'],
  thermodynamics: ['heat', 'entropy', 'carnot', 'mayer', 'isothermal', 'adiabatic'],
  pendulum: ['oscillation', 'shm', 'harmonic', 'periodic'],
  shm: ['harmonic', 'oscillation', 'pendulum', 'restoring'],
  sound: ['wave', 'doppler', 'frequency', 'longitudinal'],
  friction: ['force', 'motion', 'banking', 'inclined'],
  inertia: ['newton', 'rest', 'motion', 'force', 'mass'],
  fluid: ['bernoulli', 'pressure', 'viscosity', 'capillary', 'surface'],
};

export interface ScoredRagChunk extends RagChunk {
  score: number;
  termCoverage: number;
  /** IDF-weighted fraction of the (meaningful) query terms found in this chunk, 0..1 */
  idfCoverage?: number;
  bm25Rank?: number;
  semanticRank?: number;
  rrfScore?: number;
  rerankScore?: number;
  volume?: number;
  pageNumber?: number;
  sectionTitle?: string;
  contentKind?: string;
  rawContent?: string;
}

interface IndexedDoc {
  chunk: ScoredRagChunk;
  tf: Map<string, number>;
  charTrigrams: Map<string, number>;
  trigramNorm: number;
  length: number;
  titleLower: string;
  contentLower: string;
}

interface HybridIndex {
  docs: IndexedDoc[];
  df: Map<string, number>;
  avgDocLen: number;
}

let cachedIndex: HybridIndex | null = null;

/** Lower-cased, punctuation-free, stop-word-free tokens (NOT stemmed; used for phrase matching). */
export function rawTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

/**
 * Light suffix stemmer so "accelerates", "accelerating" and "acceleration" all match,
 * and "velocities" matches "velocity". Applied identically to index and query.
 */
export function stem(word: string): string {
  if (word.length <= 4 || /\d/.test(word)) return word;
  let s = word;
  if (s.endsWith('ies') && s.length > 5) {
    s = `${s.slice(0, -3)}y`;
  } else {
    const stripped = s.replace(/(ations|ation|ings|ing|edly|ed|es|s)$/, '');
    if (stripped.length >= 4) s = stripped;
  }
  if (s.length > 4 && s.endsWith('e')) s = s.slice(0, -1);
  return s;
}

function tokenize(text: string): string[] {
  return rawTokens(text).map(stem);
}

/** Only meaningful words count towards "is this question actually in the textbook?" */
function isCoverageToken(t: string): boolean {
  return (/^[a-z]+$/.test(t) && t.length >= 3) || /^\d{4}$/.test(t);
}

/**
 * Character 3-gram + Physics-synonym dense-like vector for semantic similarity
 * (handles spelling variants, plurals, and Physics terminology without external API latency).
 */
function buildSemanticVec(text: string, expandSynonyms = false): { vec: Map<string, number>; norm: number } {
  const vec = new Map<string, number>();

  for (const raw of rawTokens(text)) {
    const tok = stem(raw);
    vec.set(`w:${tok}`, (vec.get(`w:${tok}`) || 0) + 1.5);
    if (tok.length >= 4) {
      for (let i = 0; i <= tok.length - 3; i++) {
        const tri = tok.slice(i, i + 3);
        vec.set(`g:${tri}`, (vec.get(`g:${tri}`) || 0) + 0.5);
      }
    }
    if (expandSynonyms && PHYSICS_SYNONYMS[raw]) {
      for (const syn of PHYSICS_SYNONYMS[raw]) {
        const s = stem(syn);
        vec.set(`w:${s}`, (vec.get(`w:${s}`) || 0) + 0.8);
      }
    }
  }

  let sumSq = 0;
  for (const v of vec.values()) sumSq += v * v;
  return { vec, norm: Math.sqrt(sumSq) || 1 };
}

function loadJsonChunks(filename: string): ScoredRagChunk[] {
  const filePath = path.join(process.cwd(), 'data', filename);
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(raw)) return [];
    return raw.map((c) => ({ ...c, score: 0, termCoverage: 0 }));
  } catch (err) {
    console.warn(`[RAG] Failed to load data/${filename}:`, err);
    return [];
  }
}

function getIndex(): HybridIndex {
  if (cachedIndex) return cachedIndex;

  const textbookChunks = loadJsonChunks('textbook-chunks.json');
  const pyqChunks = loadJsonChunks('pyq-chunks.json');
  const allChunks: ScoredRagChunk[] = [
    ...textbookChunks,
    ...pyqChunks,
    ...LOCAL_RAG_CHUNKS.map((c) => ({ ...c, score: 0, termCoverage: 0 })),
  ];

  const df = new Map<string, number>();
  let totalLen = 0;

  const docs: IndexedDoc[] = allChunks.map((chunk) => {
    const fullText = `${chunk.title} ${chunk.content}`;
    const tokens = tokenize(fullText);
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    for (const uniqueTerm of tf.keys()) df.set(uniqueTerm, (df.get(uniqueTerm) || 0) + 1);

    const { vec, norm } = buildSemanticVec(fullText, false);
    totalLen += tokens.length;

    return {
      chunk,
      tf,
      charTrigrams: vec,
      trigramNorm: norm,
      length: tokens.length || 1,
      titleLower: chunk.title.toLowerCase(),
      contentLower: chunk.content.toLowerCase(),
    };
  });

  cachedIndex = {
    docs,
    df,
    avgDocLen: totalLen / Math.max(1, docs.length),
  };
  return cachedIndex;
}

export function getIndexedChunkCount(): number {
  return getIndex().docs.length;
}

/**
 * Full Hybrid Search (stemmed BM25 + Semantic Vector Similarity fused via RRF)
 * followed by Second-Stage Physics-Aware Reranking.
 * Each returned chunk carries `idfCoverage`, used by the zero-hallucination gate.
 */
export function retrieveRelevantChunks(
  query: string,
  chapterId?: string,
  limit = 5
): ScoredRagChunk[] {
  const index = getIndex();
  const rawQ = rawTokens(query);
  const queryTokens = Array.from(new Set(rawQ.map(stem)));
  const coverageTokens = queryTokens.filter(isCoverageToken);
  if (queryTokens.length === 0 || coverageTokens.length === 0) return [];

  const queryLower = query.toLowerCase().trim();
  const N = index.docs.length;
  const k1 = 1.5;
  const b = 0.75;

  const idfOf = (t: string) => {
    const d = index.df.get(t) ?? 0;
    return Math.log(1 + (N - d + 0.5) / (d + 0.5));
  };
  const coverageIdf = coverageTokens.map((t) => ({ t, idf: idfOf(t) }));
  const totalCoverageIdf = coverageIdf.reduce((s, x) => s + x.idf, 0) || 1;

  // Phrases are built from consecutive UNSTEMMED query words (e.g. "escape speed")
  const phrases: string[] = [];
  for (let i = 0; i < rawQ.length - 1; i++) {
    phrases.push(`${rawQ[i]} ${rawQ[i + 1]}`);
  }

  const qSem = buildSemanticVec(query, true);

  const bm25List: Array<{ idx: number; score: number; coverage: number; idfCoverage: number }> = [];
  const semList: Array<{ idx: number; score: number }> = [];

  for (let i = 0; i < index.docs.length; i++) {
    const doc = index.docs[i];

    // 1. Lexical BM25
    let bm25 = 0;
    let matchedTerms = 0;
    for (const term of queryTokens) {
      const f = doc.tf.get(term) || 0;
      if (f === 0) continue;
      matchedTerms++;
      const docFreq = index.df.get(term) || 1;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      bm25 += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (doc.length / index.avgDocLen))));
    }

    if (matchedTerms > 0) {
      const coverage = matchedTerms / queryTokens.length;
      let matchedIdf = 0;
      for (const x of coverageIdf) {
        if (doc.tf.has(x.t)) matchedIdf += x.idf;
      }
      const idfCoverage = matchedIdf / totalCoverageIdf;

      let boost = coverage * 3.0;
      for (const phrase of phrases) {
        if (doc.contentLower.includes(phrase)) boost += 3.5;
        if (doc.titleLower.includes(phrase)) boost += 2.5;
      }
      if (chapterId && doc.chunk.chapterId === chapterId) boost += 4.0;
      if (
        doc.chunk.sourceType === 'formula' &&
        /\b(formula|equation|unit|kelvin|si|efficiency|law)\b/.test(queryLower)
      ) {
        boost += 4.0;
      }
      if (
        doc.chunk.sourceType === 'pyq' &&
        /(public|quarterly|half|yearly|pyq|previous|repeated|2025|2024|2023|2022|2020|2019|mark)/.test(queryLower)
      ) {
        boost += 3.5;
      }
      bm25List.push({
        idx: i,
        score: Number((bm25 + boost).toFixed(2)),
        coverage: Number(coverage.toFixed(2)),
        idfCoverage: Number(idfCoverage.toFixed(3)),
      });
    }

    // 2. Semantic Vector Cosine Similarity
    let dot = 0;
    for (const [k, qv] of qSem.vec) {
      const dv = doc.charTrigrams.get(k);
      if (dv) dot += qv * dv;
    }
    if (dot > 0) {
      const cos = dot / (qSem.norm * doc.trigramNorm);
      if (cos > 0.08) {
        semList.push({ idx: i, score: cos });
      }
    }
  }

  bm25List.sort((a, b) => b.score - a.score);
  semList.sort((a, b) => b.score - a.score);

  // Reciprocal Rank Fusion (RRF, k = 60) over top 40 from each retriever
  const RRF_K = 60;
  const fusedMap = new Map<
    number,
    {
      bm25Rank?: number;
      semanticRank?: number;
      bm25Score: number;
      coverage: number;
      idfCoverage: number;
      rrf: number;
    }
  >();

  bm25List.slice(0, 40).forEach((item, rank) => {
    fusedMap.set(item.idx, {
      bm25Rank: rank + 1,
      bm25Score: item.score,
      coverage: item.coverage,
      idfCoverage: item.idfCoverage,
      rrf: 1 / (RRF_K + rank + 1),
    });
  });

  semList.slice(0, 40).forEach((item, rank) => {
    const existing = fusedMap.get(item.idx);
    if (existing) {
      existing.semanticRank = rank + 1;
      existing.rrf += 1 / (RRF_K + rank + 1);
    } else {
      fusedMap.set(item.idx, {
        semanticRank: rank + 1,
        bm25Score: 0,
        coverage: 0,
        idfCoverage: 0,
        rrf: 1 / (RRF_K + rank + 1),
      });
    }
  });

  const topCandidates: ScoredRagChunk[] = Array.from(fusedMap.entries())
    .sort((a, b) => b[1].rrf - a[1].rrf)
    .slice(0, 20)
    .map(([idx, meta]) => ({
      ...index.docs[idx].chunk,
      score: meta.bm25Score,
      termCoverage: meta.coverage,
      idfCoverage: meta.idfCoverage,
      bm25Rank: meta.bm25Rank,
      semanticRank: meta.semanticRank,
      rrfScore: Number(meta.rrf.toFixed(4)),
    }));

  // Second-Stage Physics-Aware Reranker -> final top-K
  return rerankChunks(query, topCandidates, limit, chapterId);
}
