'use client';

import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  FileText,
  MessageCircle,
  Mic,
  PlaySquare,
  Sparkles,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';
import { LIVE_SESSIONS, VIDEOS } from '@/data/physics-data';
import { SITE_CONFIG } from '@/config/site';
import { Hero3DStage } from '@/components/Hero3DStage';
import { Tilt3DCard } from '@/components/Tilt3DCard';
import { TopicChart } from '@/components/TopicChart';
import { VideoCard } from '@/components/VideoCard';
import { useTutor } from '@/components/TutorContext';
import { buildWhatsAppDoubtLink } from '@/lib/whatsapp';

export default function HomePage() {
  const { openTutor } = useTutor();
  const introVideo = VIDEOS.find((v) => v.category === 'intro') || VIDEOS[0];
  const roadmapSession = LIVE_SESSIONS.find((s) => s.category === 'roadmap') || LIVE_SESSIONS[1];

  const daysToExam = useMemo(() => {
    const diff = new Date(SITE_CONFIG.examDateIso).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, []);

  return (
    <div className="space-y-6">
      {/* Midnight-Neon Hero + 4-Formula 3D Pop-Out Stage */}
      <section className="grid items-center gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-950/50 px-3 py-1 text-xs font-bold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              100% Free · Samacheer Kalvi Class 11
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-950/40 px-2.5 py-1 text-xs font-bold text-amber-300">
              <CalendarClock className="h-3.5 w-3.5" />
              {daysToExam} Days to Exams
            </span>
          </div>

          <h1 className="text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl">
            Learn{' '}
            <span className="bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 bg-clip-text text-transparent">
              Physics
            </span>{' '}
            Smarter,{' '}
            <span className="bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 bg-clip-text text-transparent">
              Not Harder!
            </span>
          </h1>

          <p className="text-sm leading-relaxed text-slate-300">
            Your zero-hallucination AI + Voice tutor grounded in all{' '}
            <strong className="text-white">648 pages of Vol 1 &amp; Vol 2 textbooks</strong> +{' '}
            <strong className="text-white">Namma Kalvi PYQs</strong>, paired with Marks-Recipe numericals, a free WhatsApp doubt group, and student-voted Google Meet sessions.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/chapters"
              className="btn-3d inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 px-5 py-3 text-sm font-extrabold text-white"
            >
              Start Learning
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              onClick={() => openTutor()}
              className="btn-3d inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-3 text-sm font-bold text-white hover:border-cyan-400/50"
            >
              <Mic className="h-4 w-4 text-cyan-400" />
              Speak a Doubt
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <Hero3DStage />
        </div>
      </section>

      {/* Quick Access 3D Tilt Tiles */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {[
          { href: '/chapters', title: '11 Units', sub: 'Vol 1 & Vol 2 Hub', icon: BookOpen, tone: 'text-cyan-400 bg-cyan-950/70' },
          { href: '/papers', title: '6-Year PYQs', sub: 'Public · HY · Qtr', icon: FileText, tone: 'text-violet-400 bg-violet-950/70' },
          { href: '/revision', title: '24h Pack', sub: 'Night-Before Sheet', icon: Zap, tone: 'text-amber-400 bg-amber-950/70' },
          { href: '/videos', title: 'Videos', sub: 'YouTube & Courses', icon: PlaySquare, tone: 'text-rose-400 bg-rose-950/70' },
        ].map(({ href, title, sub, icon: Icon, tone }) => (
          <Tilt3DCard key={href} intensity={11} className="glass-card p-3.5 hover:border-cyan-400/50">
            <Link href={href} className="block h-full">
              <div className={`mb-2 inline-flex rounded-xl p-2 ${tone}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="text-sm font-extrabold text-white">{title}</div>
              <div className="text-[11px] text-zinc-400">{sub}</div>
            </Link>
          </Tilt3DCard>
        ))}
      </section>

      {/* Topic Performance Bar Chart (matching reference dashboard!) */}
      <TopicChart />

      {/* Pinned Intro Video + Nightly 8 PM Doubt Slot & Roadmap */}
      <section className="grid gap-5 md:grid-cols-5">
        <div className="md:col-span-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
              Start Here · Founder Intro Video
            </h2>
            <Link href="/videos" className="text-xs font-bold text-cyan-400 hover:underline">
              All Videos →
            </Link>
          </div>
          {introVideo && <VideoCard video={introVideo} compact />}
        </div>

        <div className="flex flex-col justify-between gap-4 md:col-span-2">
          <Tilt3DCard
            intensity={8}
            className="rounded-2xl border border-emerald-500/40 bg-black/95 p-4 shadow-[0_12px_32px_rgba(0,0,0,0.9),0_0_24px_rgba(16,185,129,0.12)]"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-emerald-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Free Doubt Community
            </div>
            <h3 className="mt-1.5 text-base font-extrabold text-white">
              WhatsApp Group → Live Google Meet
            </h3>
            <p className="mt-1 text-xs text-zinc-300">
              Join our Class 11 Physics WhatsApp group, post your doubts anytime, and Sir will solve them live in a separate Google Meet!
            </p>
            <a
              href={buildWhatsAppDoubtLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-3d mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-green-500"
            >
              <MessageCircle className="h-4 w-4" />
              Join Doubt WhatsApp Group
            </a>
          </Tilt3DCard>

          {roadmapSession && (
            <Tilt3DCard intensity={8} className="glass-card p-4">
              <div className="text-[11px] font-bold uppercase tracking-wide text-amber-300">
                #1 Most Requested Google Meet
              </div>
              <h3 className="mt-1 text-sm font-extrabold text-white">{roadmapSession.title}</h3>
              <p className="mt-1 text-xs text-zinc-400">
                {roadmapSession.rsvpCount} registered · Highest registrations happen first!
              </p>
              <Link
                href="/sessions"
                className="btn-3d mt-3 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2 text-xs font-bold text-white"
              >
                Register for Future Meets →
              </Link>
            </Tilt3DCard>
          )}
        </div>
      </section>
    </div>
  );
}
