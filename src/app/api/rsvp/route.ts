import { NextResponse } from 'next/server';
import { z } from 'zod';
import { LIVE_SESSIONS } from '@/data/physics-data';
import { listRsvpRecords, saveRsvpRecord } from '@/lib/persistence';

const RsvpSchema = z.object({
  sessionId: z.string().min(1),
  studentName: z.string().trim().min(2).max(80),
  grade: z.enum(['11', '12']).default('11'),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = RsvpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid RSVP' }, { status: 400 });
    }
    const session = LIVE_SESSIONS.find((s) => s.id === parsed.data.sessionId);
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }
    await saveRsvpRecord({
      sessionId: parsed.data.sessionId,
      studentName: parsed.data.studentName,
      grade: parsed.data.grade,
      createdAt: new Date().toISOString(),
    });
    const all = await listRsvpRecords();
    const added = all.filter((r) => r.sessionId === session.id).length;

    return NextResponse.json({
      success: true,
      meetUrl: session.meetUrl,
      rsvpCount: session.rsvpCount + added,
    });
  } catch {
    return NextResponse.json({ error: 'Could not save RSVP' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  // Public anonymous counts only (no student names!) so /sessions ranks highest-demand meets first
  if (url.searchParams.get('public') === '1') {
    const all = await listRsvpRecords();
    const counts: Record<string, number> = {};
    for (const s of LIVE_SESSIONS) {
      counts[s.id] = s.rsvpCount + all.filter((r) => r.sessionId === s.id).length;
    }
    return NextResponse.json({ counts });
  }

  const passcode = request.headers.get('x-admin-passcode') || url.searchParams.get('passcode');
  const expected = process.env.ADMIN_DEMO_PASSCODE || 'physimate-admin-2026';
  if (passcode !== expected) {
    return NextResponse.json({ error: 'Forbidden — admin access only' }, { status: 403 });
  }
  const rsvps = await listRsvpRecords();
  return NextResponse.json({ rsvps });
}
