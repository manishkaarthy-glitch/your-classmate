-- PhysiMate Production Schema (Supabase Postgres + pgvector + Strict RLS)
-- Run this in Supabase SQL Editor when you connect your Supabase project.

create extension if not exists vector;

-- 1. User Profiles (students default to 'student'; promote ONLY yourself to 'admin' manually)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  grade text not null default '11' check (grade in ('11', '12')),
  board text not null default 'TN State Board',
  role text not null default 'student' check (role in ('student', 'admin')),
  daily_ai_limit int not null default 8,
  streak_count int not null default 0,
  last_active_date date,
  created_at timestamptz not null default now()
);

-- 2. Syllabus Chapters & Study Items
create table if not exists public.chapters (
  id text primary key,
  volume int not null check (volume in (1, 2)),
  chapter_no int not null,
  title text not null,
  weightage_marks int not null default 5,
  difficulty text not null check (difficulty in ('Easy', 'Medium', 'Hard')),
  summary text,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.study_items (
  id text primary key,
  chapter_id text not null references public.chapters(id) on delete cascade,
  item_type text not null check (item_type in ('numerical', 'two_mark', 'five_mark', 'formula', 'mcq')),
  title text not null,
  question text not null,
  formula_latex text,
  steps jsonb,
  answer_text text,
  final_answer text,
  si_unit text,
  trap_warning text,
  marking_scheme jsonb,
  tags text[] default '{}',
  source_ref text,
  options jsonb,
  correct_index int,
  view_count int not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Unified Knowledge Chunks (Vol 1 & Vol 2 Textbook + Namma Kalvi PYQs for pgvector Hybrid RAG)
create table if not exists public.knowledge_chunks (
  id text primary key,
  source_type text not null check (source_type in ('textbook', 'pyq', 'formula')),
  chapter_id text,
  volume int,
  page_number int,
  section_title text,
  content_kind text,
  exam_type text,
  year int,
  source_ref text not null,
  title text not null,
  content text not null,
  embedding vector(768),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Videos & Courses (Custom thumbnail -> YouTube redirect; future paid-ready!)
create table if not exists public.videos (
  id text primary key,
  title text not null,
  description text,
  category text not null check (category in ('intro', 'concept', 'recorded_live', 'course')),
  chapter_id text,
  youtube_url text not null,
  custom_thumbnail_url text,
  duration_label text,
  is_free boolean not null default true,
  course_label text,
  teacher_only_safe boolean not null default true,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Live Sessions & Free RSVPs
create table if not exists public.live_sessions (
  id text primary key,
  slug text unique not null,
  title text not null,
  category text not null check (category in ('roadmap', 'numericals_live', 'daily_doubt_meet', 'revision_sprint')),
  grade text not null default '11',
  date_label text not null,
  time_label text not null,
  duration_min int not null default 60,
  syllabus_bullets jsonb default '[]',
  meet_url text not null,
  rsvp_count int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.session_rsvps (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  student_name text not null,
  grade text not null default '11',
  created_at timestamptz not null default now()
);

-- 6. AI Observability Traces & Per-Response 👍/👎 Feedback
create table if not exists public.ai_traces (
  trace_id text primary key,
  student_key text,
  question text not null,
  model_used text not null,
  abstained boolean not null default false,
  grounded_score numeric(4,2) default 0,
  verified_citations text[] default '{}',
  latency_ms int default 0,
  response_summary text,
  created_at timestamptz not null default now()
);

create table if not exists public.response_feedback (
  id uuid primary key default gen_random_uuid(),
  trace_id text not null,
  rating text not null check (rating in ('positive', 'negative')),
  comment text default '',
  created_at timestamptz not null default now()
);

-- 7. General Student Feedback & Topic Requests
create table if not exists public.student_feedback (
  id uuid primary key default gen_random_uuid(),
  page_path text,
  category text not null check (category in ('bug', 'wrong_answer', 'chapter_request', 'idea')),
  message text not null,
  created_at timestamptz not null default now()
);

-- 8. Daily AI Quota Tracker
create table if not exists public.daily_usage (
  user_key text not null,
  usage_date date not null default current_date,
  request_count int not null default 0,
  primary key (user_key, usage_date)
);

-- 9. WhatsApp Night Doubt Slots (8:00 PM - 10:00 PM IST, 10-min call + 10-min break)
create table if not exists public.doubt_slots (
  id uuid primary key default gen_random_uuid(),
  message_id text unique,
  student_name text not null default 'Student',
  student_phone text not null,
  doubt_text text not null,
  slot_time timestamptz not null unique,
  slot_end_time timestamptz not null,
  meet_link text not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'done', 'no_show', 'cancelled')),
  created_at timestamptz not null default now()
);

-- Vector similarity RPC for Hybrid RAG
create or replace function public.match_knowledge_chunks(
  query_embedding vector(768),
  match_count int default 8,
  filter_chapter_id text default null
)
returns table (
  id text,
  source_type text,
  chapter_id text,
  source_ref text,
  title text,
  content text,
  similarity float
)
language sql stable
as $$
  select
    kc.id, kc.source_type, kc.chapter_id, kc.source_ref, kc.title, kc.content,
    1 - (kc.embedding <=> query_embedding) as similarity
  from public.knowledge_chunks kc
  where kc.is_active = true
    and (filter_chapter_id is null or kc.chapter_id = filter_chapter_id)
  order by kc.embedding <=> query_embedding
  limit match_count;
$$;

-- Enable Row Level Security (RLS) on every table
alter table public.profiles enable row level security;
alter table public.chapters enable row level security;
alter table public.study_items enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.videos enable row level security;
alter table public.live_sessions enable row level security;
alter table public.session_rsvps enable row level security;
alter table public.ai_traces enable row level security;
alter table public.response_feedback enable row level security;
alter table public.student_feedback enable row level security;
alter table public.daily_usage enable row level security;
alter table public.doubt_slots enable row level security;

-- Public read for published educational content (zero login wall!)
create policy "Public read chapters" on public.chapters for select using (is_published = true);
create policy "Public read study_items" on public.study_items for select using (true);
create policy "Public read videos" on public.videos for select using (is_published = true);
create policy "Public read live_sessions" on public.live_sessions for select using (is_published = true);

-- Public insert for guest RSVPs & feedback
create policy "Public insert rsvps" on public.session_rsvps for insert with check (true);
create policy "Public insert feedback" on public.student_feedback for insert with check (true);
create policy "Public insert response_feedback" on public.response_feedback for insert with check (true);

-- Strict Admin-Only read/manage policies
create policy "Admin read traces" on public.ai_traces for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Admin read response_feedback" on public.response_feedback for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Admin read student_feedback" on public.student_feedback for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Admin read rsvps" on public.session_rsvps for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Admin manage doubt_slots" on public.doubt_slots for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Admin manage videos" on public.videos for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
