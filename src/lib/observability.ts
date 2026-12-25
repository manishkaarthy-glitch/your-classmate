import fs from 'node:fs';
import path from 'node:path';

export interface TraceRecord {
  traceId: string;
  timestamp: string;
  question: string;
  chapterFilter?: string;
  retrievedChunks: Array<{
    id: string;
    sourceRef: string;
    chapterId: string;
    score: number;
  }>;
  modelUsed: string;
  abstained: boolean;
  groundedScore: number;
  verifiedCitations: string[];
  latencyMs: {
    retrieval: number;
    generation: number;
    total: number;
  };
  responseSummary: string;
  error?: string;
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'your-classmate-data')
  : path.join(process.cwd(), 'data');
const TRACES_FILE = path.join(DATA_DIR, 'traces.jsonl');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * Redact potential phone numbers or emails from student questions before logging.
 */
export function redactPii(text: string): string {
  return text
    .replace(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, '[REDACTED_PHONE]')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]');
}

export function createTraceId(): string {
  return `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function logTrace(record: TraceRecord): void {
  try {
    ensureDataDir();
    const safeRecord: TraceRecord = {
      ...record,
      question: redactPii(record.question),
      responseSummary: redactPii(record.responseSummary).slice(0, 400),
    };
    fs.appendFileSync(TRACES_FILE, `${JSON.stringify(safeRecord)}\n`, 'utf8');
  } catch (err) {
    console.warn('[Observability] Could not write trace:', err);
  }
}

export function readRecentTraces(limit = 20): TraceRecord[] {
  if (!fs.existsSync(TRACES_FILE)) return [];
  const lines = fs
    .readFileSync(TRACES_FILE, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean);
  return lines
    .slice(-limit)
    .reverse()
    .map((line) => JSON.parse(line) as TraceRecord);
}
