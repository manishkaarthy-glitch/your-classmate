import { NextResponse } from 'next/server';
import { ResponseFeedbackSchema, saveResponseFeedback } from '@/lib/feedback-store';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ResponseFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid feedback' },
        { status: 400 }
      );
    }

    const record = saveResponseFeedback(parsed.data);
    return NextResponse.json({ success: true, record });
  } catch (err) {
    console.error('[/api/response-feedback error]', err);
    return NextResponse.json({ error: 'Could not save response feedback' }, { status: 500 });
  }
}
