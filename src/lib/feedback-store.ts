import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { redactPii } from './observability';

export const ResponseFeedbackSchema = z.object({
  traceId: z.string().min(3),
  rating: z.enum(['positive', 'negative']),
  comment: z.string().trim().max(500).optional().default(''),
});

export type ResponseFeedbackInput = z.infer<typeof ResponseFeedbackSchema>;

export interface ResponseFeedbackRecord extends ResponseFeedbackInput {
  id: string;
  timestamp: string;
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'your-classmate-data')
  : path.join(process.cwd(), 'data');
const FEEDBACK_FILE = path.join(DATA_DIR, 'response-feedback.jsonl');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function saveResponseFeedback(input: ResponseFeedbackInput): ResponseFeedbackRecord {
  const parsed = ResponseFeedbackSchema.parse(input);
  ensureDataDir();
  const record: ResponseFeedbackRecord = {
    id: `rfb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    traceId: parsed.traceId,
    rating: parsed.rating,
    comment: redactPii(parsed.comment || ''),
    timestamp: new Date().toISOString(),
  };
  fs.appendFileSync(FEEDBACK_FILE, `${JSON.stringify(record)}\n`, 'utf8');
  return record;
}

export function readRecentFeedback(limit = 30): ResponseFeedbackRecord[] {
  if (!fs.existsSync(FEEDBACK_FILE)) return [];
  const lines = fs
    .readFileSync(FEEDBACK_FILE, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean);
  return lines
    .slice(-limit)
    .reverse()
    .map((line) => JSON.parse(line) as ResponseFeedbackRecord);
}
