import { NextResponse } from 'next/server';
import { SITE_CONFIG } from '@/config/site';
import { ChatRequestSchema } from '@/lib/guardrails';
import { checkAndIncrementDailyUsage, peekDailyUsage } from '@/lib/persistence';
import { isSmallTalk } from '@/agents/query-agent';
import { runPhysicsOrchestrator } from '@/agents/orchestrator';

function getDailyLimit() {
  return Number(process.env.DAILY_AI_LIMIT || SITE_CONFIG.dailyAiLimit);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid request' },
        { status: 400 }
      );
    }

    const { question, chapterId, clientKey } = parsed.data;
    const studentId = clientKey || request.headers.get('x-forwarded-for') || 'guest_student';
    const conversationId =
      typeof body.conversationId === 'string' && body.conversationId.trim()
        ? body.conversationId.trim()
        : 'default_conv';

    const limit = getDailyLimit();
    // Greetings like "hi" never cost the student one of their free daily doubts
    const quota = isSmallTalk(question)
      ? await peekDailyUsage(studentId, limit)
      : await checkAndIncrementDailyUsage(studentId, limit);

    if (!quota.allowed) {
      const quotaTraceId = `quota_${Date.now()}`;
      return NextResponse.json({
        traceId: quotaTraceId,
        conversationId,
        agentsInvoked: ['orchestrator'],
        replyText: `You have used all ${limit} free AI doubts for today! Your free quota resets tomorrow. Meanwhile, post your doubt in our free WhatsApp group so Sir can cover it in the next live Google Meet.`,
        steps: [],
        sourceReferences: [],
        abstained: true,
        groundedScore: 0,
        modelUsed: 'quota-limit',
        remainingToday: 0,
        latencyMs: 1,
        feedbackPrompt: {
          traceId: quotaTraceId,
          options: ['positive', 'negative'],
          commentPlaceholder: 'Write how the response is...',
        },
      });
    }

    const result = await runPhysicsOrchestrator({
      studentId,
      conversationId,
      message: question,
      chapterId,
    });

    return NextResponse.json({
      ...result,
      remainingToday: quota.remaining,
    });
  } catch (err) {
    console.error('[/api/chat error]', err);
    return NextResponse.json(
      { error: 'Unable to answer right now. Please try again or use WhatsApp doubt support.' },
      { status: 500 }
    );
  }
}
