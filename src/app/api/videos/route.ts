import { NextResponse } from 'next/server';
import { z } from 'zod';
import { VIDEOS } from '@/data/physics-data';
import { listCustomVideos, saveCustomVideo } from '@/lib/persistence';

const AddVideoSchema = z.object({
  title: z.string().trim().min(4).max(160),
  description: z.string().trim().max(400).default(''),
  category: z.enum(['intro', 'concept', 'recorded_live', 'course']).default('concept'),
  chapterId: z.string().trim().optional(),
  youtubeUrl: z.string().url(),
  customThumbnailUrl: z.string().url().optional().or(z.literal('')),
  durationLabel: z.string().trim().max(30).default('10:00'),
  isFree: z.boolean().default(true),
  courseLabel: z.string().trim().max(60).optional(),
});

export async function GET() {
  const custom = await listCustomVideos();
  return NextResponse.json({ videos: [...custom, ...VIDEOS] });
}

export async function POST(request: Request) {
  const passcode = request.headers.get('x-admin-passcode');
  const expected = process.env.ADMIN_DEMO_PASSCODE || 'physimate-admin-2026';
  if (passcode !== expected) {
    return NextResponse.json({ error: 'Forbidden — admin access only' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = AddVideoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid video payload' },
        { status: 400 }
      );
    }

    const video = {
      id: `vid_${Date.now().toString(36)}`,
      ...parsed.data,
      customThumbnailUrl: parsed.data.customThumbnailUrl || undefined,
      teacherOnlySafe: true,
    };

    await saveCustomVideo(video);
    return NextResponse.json({ success: true, video });
  } catch {
    return NextResponse.json({ error: 'Could not save video' }, { status: 500 });
  }
}
