import { NextResponse } from 'next/server';
import { z } from 'zod';
import { listGeneralFeedback, saveGeneralFeedback } from '@/lib/persistence';

const FeedbackSchema = z.object({
  category: z.enum(['bug', 'wrong_answer', 'chapter_request', 'idea']),
  message: z.string().trim().min(5).max(500),
  pagePath: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = FeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid feedback' }, { status: 400 });
    }
    const item = {
      id: `fb_${Date.now().toString(36)}`,
      ...parsed.data,
      createdAt: new Date().toISOString(),
    };
    await saveGeneralFeedback(item);
    return NextResponse.json({ success: true, item });
  } catch {
    return NextResponse.json({ error: 'Could not save feedback' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const passcode = request.headers.get('x-admin-passcode') || url.searchParams.get('passcode');
  const expected = process.env.ADMIN_DEMO_PASSCODE || 'physimate-admin-2026';
  if (passcode !== expected) {
    return NextResponse.json({ error: 'Forbidden — admin access only' }, { status: 403 });
  }
  const feedback = await listGeneralFeedback();
  return NextResponse.json({ feedback });
}
