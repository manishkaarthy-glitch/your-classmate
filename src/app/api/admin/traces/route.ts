import { NextResponse } from 'next/server';
import { readRecentTraces } from '@/lib/observability';
import { readRecentFeedback } from '@/lib/feedback-store';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const passcode = request.headers.get('x-admin-passcode') || url.searchParams.get('passcode');
  const expected = process.env.ADMIN_DEMO_PASSCODE || 'physimate-admin-2026';
  if (passcode !== expected) {
    return NextResponse.json({ error: 'Forbidden — admin access only' }, { status: 403 });
  }

  const traces = readRecentTraces(25);
  const feedbacks = readRecentFeedback(50);
  const feedbackByTrace: Record<string, { rating: string; comment: string; timestamp: string }> = {};
  for (const f of feedbacks) {
    feedbackByTrace[f.traceId] = {
      rating: f.rating,
      comment: f.comment || '',
      timestamp: f.timestamp,
    };
  }

  return NextResponse.json({ traces, feedbackByTrace });
}
