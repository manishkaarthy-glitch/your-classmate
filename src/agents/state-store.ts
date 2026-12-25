import fs from 'node:fs';
import path from 'node:path';
import { SharedConversationState } from './schemas';

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'your-classmate-data')
  : path.join(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'conversations.json');

function ensureFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STATE_FILE)) fs.writeFileSync(STATE_FILE, JSON.stringify({}, null, 2));
}

function readAll(): Record<string, SharedConversationState> {
  ensureFile();
  return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
}

function writeAll(all: Record<string, SharedConversationState>) {
  ensureFile();
  fs.writeFileSync(STATE_FILE, JSON.stringify(all, null, 2));
}

/**
 * Strictly partitioned by studentId: a student can NEVER load another student's conversation state.
 */
export function loadConversationState(
  studentId: string,
  conversationId: string
): SharedConversationState {
  const all = readAll();
  const key = `${studentId}::${conversationId}`;
  const existing = all[key];
  if (existing && existing.studentId === studentId) {
    return existing;
  }

  return {
    conversationId,
    studentId,
    lastSourceReferences: [],
    consecutiveConfusionCount: 0,
    misconceptions: [],
    awaitingEscalationConsent: false,
    turns: [],
    updatedAt: new Date().toISOString(),
  };
}

export function saveConversationState(state: SharedConversationState): void {
  const all = readAll();
  const key = `${state.studentId}::${state.conversationId}`;
  all[key] = {
    ...state,
    // Keep last 20 turns compactly; older turns can be summarized in Wave 2 memory
    turns: state.turns.slice(-20),
    updatedAt: new Date().toISOString(),
  };
  writeAll(all);
}
