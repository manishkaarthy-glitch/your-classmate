import fs from 'node:fs';
import path from 'node:path';
import { getSupabaseAdmin } from './supabase';
import { VideoItem } from '@/types';

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'your-classmate-data')
  : path.join(process.cwd(), 'data');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJsonFile<T>(filename: string, fallback: T): T {
  const full = path.join(DATA_DIR, filename);
  if (!fs.existsSync(full)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filename: string, data: unknown) {
  ensureDir();
  fs.writeFileSync(path.join(DATA_DIR, filename), JSON.stringify(data, null, 2), 'utf8');
}

// --- 1. Persistent Daily AI Quota ---
/** Read today's usage WITHOUT consuming a credit (used for greetings like "hi"). */
export async function peekDailyUsage(
  userKey: string,
  limit: number
): Promise<{ allowed: boolean; remaining: number; used: number }> {
  const today = new Date().toISOString().slice(0, 10);
  const sb = getSupabaseAdmin();
  let used = 0;

  if (sb) {
    const { data } = await sb
      .from('daily_usage')
      .select('request_count')
      .eq('user_key', userKey)
      .eq('usage_date', today)
      .maybeSingle();
    used = data?.request_count ?? 0;
  } else {
    const store = readJsonFile<Record<string, { date: string; count: number }>>('daily-usage.json', {});
    const cur = store[userKey];
    used = cur && cur.date === today ? cur.count : 0;
  }
  return { allowed: used < limit, remaining: Math.max(0, limit - used), used };
}

export async function checkAndIncrementDailyUsage(
  userKey: string,
  limit: number
): Promise<{ allowed: boolean; remaining: number; used: number }> {
  const today = new Date().toISOString().slice(0, 10);
  const sb = getSupabaseAdmin();

  if (sb) {
    const { data } = await sb
      .from('daily_usage')
      .select('request_count')
      .eq('user_key', userKey)
      .eq('usage_date', today)
      .maybeSingle();

    const used = data?.request_count ?? 0;
    if (used >= limit) {
      return { allowed: false, remaining: 0, used };
    }
    const nextUsed = used + 1;
    await sb.from('daily_usage').upsert({
      user_key: userKey,
      usage_date: today,
      request_count: nextUsed,
    });
    return { allowed: true, remaining: Math.max(0, limit - nextUsed), used: nextUsed };
  }

  // Persistent local JSON fallback (survives server restarts!)
  const store = readJsonFile<Record<string, { date: string; count: number }>>('daily-usage.json', {});
  const cur = store[userKey];
  const used = cur && cur.date === today ? cur.count : 0;
  if (used >= limit) {
    return { allowed: false, remaining: 0, used };
  }
  const nextUsed = used + 1;
  store[userKey] = { date: today, count: nextUsed };
  writeJsonFile('daily-usage.json', store);
  return { allowed: true, remaining: Math.max(0, limit - nextUsed), used: nextUsed };
}

// --- 2. Persistent Live Session RSVPs ---
export interface RsvpRecord {
  sessionId: string;
  studentName: string;
  grade: '11' | '12';
  createdAt: string;
}

export async function saveRsvpRecord(entry: RsvpRecord): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from('session_rsvps').insert({
      session_id: entry.sessionId,
      student_name: entry.studentName,
      grade: entry.grade,
    });
    return;
  }
  const list = readJsonFile<RsvpRecord[]>('rsvps.json', []);
  list.push(entry);
  writeJsonFile('rsvps.json', list);
}

export async function listRsvpRecords(): Promise<RsvpRecord[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from('session_rsvps')
      .select('session_id, student_name, grade, created_at')
      .order('created_at', { ascending: false })
      .limit(100);
    return (data || []).map((r) => ({
      sessionId: r.session_id,
      studentName: r.student_name,
      grade: r.grade as '11' | '12',
      createdAt: r.created_at,
    }));
  }
  return readJsonFile<RsvpRecord[]>('rsvps.json', []).reverse();
}

// --- 3. Persistent Student Feedback & Topic Requests ---
export interface GeneralFeedbackRecord {
  id: string;
  category: string;
  message: string;
  pagePath?: string;
  createdAt: string;
}

export async function saveGeneralFeedback(entry: GeneralFeedbackRecord): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from('student_feedback').insert({
      category: entry.category,
      message: entry.message,
      page_path: entry.pagePath,
    });
    return;
  }
  const list = readJsonFile<GeneralFeedbackRecord[]>('general-feedback.json', []);
  list.push(entry);
  writeJsonFile('general-feedback.json', list);
}

export async function listGeneralFeedback(): Promise<GeneralFeedbackRecord[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from('student_feedback')
      .select('id, category, message, page_path, created_at')
      .order('created_at', { ascending: false })
      .limit(100);
    return (data || []).map((r) => ({
      id: r.id,
      category: r.category,
      message: r.message,
      pagePath: r.page_path || undefined,
      createdAt: r.created_at,
    }));
  }
  return readJsonFile<GeneralFeedbackRecord[]>('general-feedback.json', []).reverse();
}

// --- 4. Persistent Founder-Added YouTube Videos ---
export async function listCustomVideos(): Promise<VideoItem[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data } = await sb
      .from('videos')
      .select('*')
      .eq('is_published', true)
      .order('created_at', { ascending: false });
    return (data || []).map((v) => ({
      id: v.id,
      title: v.title,
      description: v.description || '',
      category: v.category,
      chapterId: v.chapter_id || undefined,
      youtubeUrl: v.youtube_url,
      customThumbnailUrl: v.custom_thumbnail_url || undefined,
      durationLabel: v.duration_label || 'Video',
      isFree: Boolean(v.is_free),
      courseLabel: v.course_label || undefined,
      teacherOnlySafe: Boolean(v.teacher_only_safe),
    }));
  }
  return readJsonFile<VideoItem[]>('custom-videos.json', []);
}

export async function saveCustomVideo(video: VideoItem): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    await sb.from('videos').upsert({
      id: video.id,
      title: video.title,
      description: video.description,
      category: video.category,
      chapter_id: video.chapterId || null,
      youtube_url: video.youtubeUrl,
      custom_thumbnail_url: video.customThumbnailUrl || null,
      duration_label: video.durationLabel,
      is_free: video.isFree,
      course_label: video.courseLabel || null,
      teacher_only_safe: video.teacherOnlySafe,
      is_published: true,
    });
    return;
  }
  const list = readJsonFile<VideoItem[]>('custom-videos.json', []);
  list.unshift(video);
  writeJsonFile('custom-videos.json', list);
}
