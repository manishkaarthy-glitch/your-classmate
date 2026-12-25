'use client';

import {
  CheckCircle2,
  Flame,
  MessageCircle,
  Share2,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { LIVE_SESSIONS } from '@/data/physics-data';
import { Tilt3DCard } from '@/components/Tilt3DCard';
import { buildWhatsAppDoubtLink, buildWhatsAppShareLink } from '@/lib/whatsapp';
import { LiveSession } from '@/types';

export default function SessionsPage() {
  const [selectedSession, setSelectedSession] = useState<LiveSession | null>(null);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState<'11' | '12'>('11');
  const [counts, setCounts] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const s of LIVE_SESSIONS) init[s.id] = s.rsvpCount;
    return init;
  });
  const [registeredIds, setRegisteredIds] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  // Load live registration counts from Supabase/backend so highest demand always ranks #1
  useEffect(() => {
    fetch('/api/rsvp?public=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.counts) setCounts(data.counts);
      })
      .catch(() => {});

    try {
      const saved = JSON.parse(window.localStorage.getItem('physimate_registered_sessions') || '{}');
      if (saved && typeof saved === 'object') setRegisteredIds(saved);
    } catch {
      // ignore
    }
  }, []);

  // Automatically sort future Google Meet sessions by highest registrations first!
  const rankedSessions = useMemo(() => {
    return [...LIVE_SESSIONS].sort(
      (a, b) => (counts[b.id] ?? b.rsvpCount) - (counts[a.id] ?? a.rsvpCount)
    );
  }, [counts]);

  const topCount = Math.max(1, ...rankedSessions.map((s) => counts[s.id] ?? s.rsvpCount));

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedSession || !name.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: selectedSession.id,
          studentName: name,
          grade,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCounts((prev) => ({ ...prev, [selectedSession.id]: data.rsvpCount }));
        setRegisteredIds((prev) => {
          const next = { ...prev, [selectedSession.id]: true };
          window.localStorage.setItem('physimate_registered_sessions', JSON.stringify(next));
          return next;
        });
        setSelectedSession(null);
        setName('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-950/40 px-3 py-1 text-xs font-bold text-amber-300">
          <Trophy className="h-3.5 w-3.5" />
          Highest Registrations Happen First!
        </span>
        <h1 className="mt-2 text-2xl font-black text-white">
          Register for Future Live Google Meets
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Pick the topics you need most and register free. Whichever session gets the{' '}
          <strong className="text-white">highest student registrations</strong> is conducted first—and the Google Meet link is posted in our WhatsApp Group!
        </p>
      </div>

      {/* WhatsApp Doubt Community Banner */}
      <Tilt3DCard
        intensity={6}
        className="rounded-2xl border border-emerald-500/40 bg-black/95 p-4 shadow-[0_12px_32px_rgba(0,0,0,0.9)]"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-emerald-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Free WhatsApp Doubt Group
            </div>
            <p className="mt-1 text-xs text-zinc-300">
              Post your doubts anytime inside the group—Sir reviews them and shares the Google Meet link there!
            </p>
          </div>
          <a
            href={buildWhatsAppDoubtLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-3d inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-green-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-green-500"
          >
            <MessageCircle className="h-4 w-4" />
            Join Doubt Group
          </a>
        </div>
      </Tilt3DCard>

      {/* Demand-Ranked Future Google Meet Sessions */}
      <div className="space-y-4">
        {rankedSessions.map((session, idx) => {
          const regCount = counts[session.id] ?? session.rsvpCount;
          const pct = Math.round((regCount / topCount) * 100);
          const isTop = idx === 0;
          const isRegistered = Boolean(registeredIds[session.id]);

          return (
            <Tilt3DCard
              key={session.id}
              intensity={6}
              className={`glass-card p-5 ${
                isTop ? 'border-amber-400/60 shadow-[0_0_32px_rgba(251,191,36,0.18)]' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 ${
                      isTop
                        ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                        : 'bg-white/10 text-zinc-300'
                    }`}
                  >
                    {isTop && <Flame className="h-3.5 w-3.5 text-amber-400" />}
                    #{idx + 1} {isTop ? 'Happening First' : 'In Queue'}
                  </span>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300">
                    FREE · Class {session.grade}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-cyan-300">
                  <Users className="h-3.5 w-3.5" /> {regCount} registered
                </span>
              </div>

              <h2 className="mt-2.5 text-lg font-extrabold text-white">{session.title}</h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                {session.durationMin} min Live Google Meet · Link shared in WhatsApp Group
              </p>

              {/* Demand Progress Bar */}
              <div className="mt-3">
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      isTop
                        ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                        : 'bg-gradient-to-r from-indigo-500 to-cyan-400'
                    }`}
                  />
                </div>
              </div>

              <ul className="mt-3 space-y-1.5 text-xs text-zinc-300">
                {session.syllabusBullets.map((b) => (
                  <li key={b} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap gap-2">
                {isRegistered ? (
                  <a
                    href={buildWhatsAppDoubtLink()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-3d inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Registered! Join WhatsApp Group for Meet Link
                  </a>
                ) : (
                  <button
                    onClick={() => setSelectedSession(session)}
                    className="btn-3d inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 px-4 py-2 text-xs font-bold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Register Free (Vote to Happen First)
                  </button>
                )}

                <a
                  href={buildWhatsAppShareLink(
                    `🎓 Vote & Register FREE for "${session.title}" on Your ClassMate! Highest-registered Google Meet happens first — join with me!`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
                >
                  <Share2 className="h-3.5 w-3.5" /> Share to Boost Rank
                </a>
              </div>
            </Tilt3DCard>
          );
        })}
      </div>

      {/* Registration Modal */}
      {selectedSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleRegister}
            className="w-full max-w-sm space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-white shadow-2xl"
          >
            <h3 className="text-base font-extrabold">Register Free for Future Google Meet</h3>
            <p className="text-xs text-zinc-400">{selectedSession.title}</p>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your first name"
              className="w-full rounded-xl border border-zinc-700 bg-black px-3 py-2 text-sm outline-none focus:border-cyan-400"
            />
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value as '11' | '12')}
              className="w-full rounded-xl border border-zinc-700 bg-black px-3 py-2 text-sm"
            >
              <option value="11">Class 11</option>
              <option value="12">Class 12</option>
            </select>
            <p className="text-[11px] text-zinc-400">
              Your registration boosts this session’s priority! Highest-registered sessions go live first.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                className="flex-1 rounded-xl border border-zinc-700 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn-3d flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 py-2 text-xs font-bold text-white"
              >
                {submitting ? 'Registering...' : 'Register Free'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
