import fs from 'node:fs';
import path from 'node:path';

const tracesPath = path.join(process.cwd(), 'data', 'traces.jsonl');
const feedbackPath = path.join(process.cwd(), 'data', 'response-feedback.jsonl');

function readJsonl(filePath) {
  if (!fs.existsSync(filePath)) return [];
  return fs
    .readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

const traces = readJsonl(tracesPath);
const feedbacks = readJsonl(feedbackPath);
const feedbackByTrace = new Map();
for (const fb of feedbacks) {
  feedbackByTrace.set(fb.traceId, fb);
}

console.log(`\n=== PhysiMate Observability Inspector ===`);
console.log(`Total traces: ${traces.length} | Total feedback entries: ${feedbacks.length}\n`);

for (const t of traces.slice(-10).reverse()) {
  const fb = feedbackByTrace.get(t.traceId);
  console.log(`Trace: ${t.traceId} | ${t.timestamp}`);
  console.log(`  Q: ${t.question}`);
  console.log(
    `  Model: ${t.modelUsed} | Grounded: ${t.groundedScore} | Abstained: ${t.abstained} | Latency: ${t.latencyMs?.total ?? 0}ms`
  );
  console.log(`  Citations: ${(t.verifiedCitations || []).join(', ') || 'None'}`);
  console.log(`  Reply: ${t.responseSummary}`);
  if (fb) {
    console.log(
      `  Student Feedback: ${fb.rating === 'positive' ? 'POSITIVE (+)' : 'NEGATIVE (-)'}${fb.comment ? ` — "${fb.comment}"` : ''}`
    );
  }
  console.log('');
}
