import assert from 'node:assert/strict';

const BASE = process.env.TEST_BASE_URL || 'http://localhost:3000';
const ADMIN_PASSCODE = process.env.ADMIN_DEMO_PASSCODE || 'physimate-admin-2026';

async function main() {
  // 1. Health check
  const hRes = await fetch(`${BASE}/api/health`);
  assert.equal(hRes.status, 200);
  const health = await hRes.json();
  console.log('1. /api/health ->', health.status, '| chunks:', health.indexedChunks, '| gemini:', health.geminiConfigured);
  assert.equal(health.status, 'ok');
  assert.ok(health.indexedChunks > 2000, 'Expected >2000 indexed Textbook + PYQ chunks');

  // 2. Live 5-Agent RAG Chat (Teaching Agent path)
  const chatRes = await fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: 'State Parallel Axis Theorem and write its formula',
      chapterId: 'unit-5',
      clientKey: 'verify_bot_1',
      conversationId: 'verify_conv_1',
    }),
  });
  assert.equal(chatRes.status, 200);
  const chat = await chatRes.json();
  console.log('2. /api/chat (Physics) -> agents:', chat.agentsInvoked, '| model:', chat.modelUsed, '| citations:', chat.sourceReferences);
  assert.ok(chat.traceId, 'traceId required');
  assert.equal(chat.abstained, false, 'Should answer valid Physics question');
  assert.ok(chat.sourceReferences.length > 0, 'Must include verified citations');

  // 3. Zero-Hallucination Abstention check (out-of-syllabus query)
  const badRes = await fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: 'Who won the 2023 cricket world cup',
      clientKey: 'verify_bot_2',
      conversationId: 'verify_conv_2',
    }),
  });
  const bad = await badRes.json();
  console.log('3. /api/chat (Out-of-syllabus) -> abstained:', bad.abstained, '| agents:', bad.agentsInvoked);
  assert.equal(bad.abstained, true, 'Must abstain on out-of-syllabus query');

  // 4. Response 👍/👎 Feedback endpoint linked to traceId
  const fbRes = await fetch(`${BASE}/api/response-feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      traceId: chat.traceId,
      rating: 'positive',
      comment: 'Crystal clear formula and exact textbook page citation!',
    }),
  });
  assert.equal(fbRes.status, 200);
  console.log('4. /api/response-feedback -> 200 OK (linked to', chat.traceId, ')');

  // 5. Admin Security Check (403 without passcode, 200 with passcode)
  const denyRes = await fetch(`${BASE}/api/admin/traces`);
  assert.equal(denyRes.status, 403, 'Admin endpoint MUST deny unauthorized requests');
  const allowRes = await fetch(`${BASE}/api/admin/traces`, {
    headers: { 'x-admin-passcode': ADMIN_PASSCODE },
  });
  assert.equal(allowRes.status, 200);
  const tracesData = await allowRes.json();
  console.log('5. /api/admin/traces -> 403 denied / 200 allowed | traces:', tracesData.traces.length);

  // 6. Videos API public read
  const vidRes = await fetch(`${BASE}/api/videos`);
  assert.equal(vidRes.status, 200);
  const vidData = await vidRes.json();
  console.log('6. /api/videos -> 200 OK | count:', vidData.videos.length);

  console.log('\nALL END-TO-END BACKEND CHECKS PASSED!');
}

main().catch((err) => {
  console.error('Backend verification failed:', err);
  process.exit(1);
});
