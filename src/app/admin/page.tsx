'use client';

import { Activity, Lock, LogOut, MessageSquare, ShieldCheck, Users } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { CHAPTERS, LIVE_SESSIONS, PYQ_PAPERS, VIDEOS } from '@/data/physics-data';
import { SITE_CONFIG } from '@/config/site';

interface TraceRow {
  traceId: string;
  timestamp: string;
  question: string;
  modelUsed: string;
  abstained: boolean;
  groundedScore: number;
  verifiedCitations: string[];
  latencyMs: { total: number };
  responseSummary: string;
}

interface FeedbackMeta {
  rating: string;
  comment: string;
  timestamp: string;
}

/**
 * Private Founder Admin Console (/admin)
 * - Zero links in student navigation.
 * - Includes Live Observability Layer (AI responses, citations, grounding, 👍/👎 feedback).
 */
export default function AdminPage() {
  const [passcode, setPasscode] = useState('');
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState('');
  const [rsvps, setRsvps] = useState<Array<{ sessionId: string; studentName: string; grade: string }>>([]);
  const [feedback, setFeedback] = useState<Array<{ id: string; category: string; message: string }>>([]);
  const [traces, setTraces] = useState<TraceRow[]>([]);
  const [feedbackByTrace, setFeedbackByTrace] = useState<Record<string, FeedbackMeta>>({});

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const headers = { 'x-admin-passcode': passcode };
      const [rsvpRes, fbRes, trRes] = await Promise.all([
        fetch('/api/rsvp', { headers }),
        fetch('/api/feedback', { headers }),
        fetch('/api/admin/traces', { headers }),
      ]);

      if (!rsvpRes.ok || !fbRes.ok || !trRes.ok) {
        setError('Invalid admin passcode.');
        return;
      }

      const [rsvpData, fbData, trData] = await Promise.all([
        rsvpRes.json(),
        fbRes.json(),
        trRes.json(),
      ]);
      setRsvps(rsvpData.rsvps || []);
      setFeedback(fbData.feedback || []);
      setTraces(trData.traces || []);
      setFeedbackByTrace(trData.feedbackByTrace || {});
      setAuthed(true);
    } catch {
      setError('Unable to verify right now.');
    }
  };

  if (!authed) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="glass-card w-full max-w-sm space-y-4 p-6 text-white"
        >
          <div className="flex items-center gap-2 text-cyan-400">
            <Lock className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Private Founder Access</span>
          </div>
          <h1 className="text-xl font-extrabold">Admin Sign In</h1>
          <p className="text-xs text-slate-400">
            Students cannot see or access this page. Enter your private admin passcode from <code>.env.local</code>.
          </p>
          <input
            type="password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Admin passcode"
            className="w-full rounded-xl border border-indigo-500/30 bg-[#090d20] px-3 py-2.5 text-sm outline-none focus:border-cyan-400"
          />
          {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}
          <button
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 py-2.5 text-sm font-bold text-white"
          >
            Unlock Console
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-500/25 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
            <ShieldCheck className="h-4 w-4" /> Private Founder Console + Observability
          </div>
          <h1 className="text-2xl font-black text-white">{SITE_CONFIG.appName} Admin</h1>
        </div>
        <button
          onClick={() => {
            setAuthed(false);
            setPasscode('');
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 px-3 py-2 text-xs font-semibold text-slate-200"
        >
          <LogOut className="h-3.5 w-3.5" /> Lock
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Units Live', CHAPTERS.length],
          ['PYQ Papers', PYQ_PAPERS.length],
          ['YouTube Videos', VIDEOS.length],
          ['AI Traces', traces.length],
        ].map(([label, value]) => (
          <div key={String(label)} className="glass-card p-4">
            <div className="text-xs text-slate-400">{label}</div>
            <div className="mt-1 text-2xl font-black text-white">{value}</div>
          </div>
        ))}
      </div>

      {/* Live AI Observability + 👍/👎 Student Feedback */}
      <section className="glass-card p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-white">
          <Activity className="h-4 w-4 text-cyan-400" />
          AI Observability Traces &amp; Response Feedback ({traces.length})
        </h2>
        {traces.length === 0 ? (
          <p className="text-xs text-slate-400">No AI traces recorded yet. Ask the AI Tutor a question!</p>
        ) : (
          <div className="space-y-2.5">
            {traces.map((t) => {
              const fb = feedbackByTrace[t.traceId];
              return (
                <div
                  key={t.traceId}
                  className="rounded-xl border border-indigo-500/20 bg-[#0b1026] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-cyan-300">{t.traceId}</span>
                    <span className="text-slate-400">
                      {t.modelUsed} · {t.latencyMs?.total ?? 0}ms · Grounded: {t.groundedScore} · Abstained:{' '}
                      {String(t.abstained)}
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-white">Q: {t.question}</p>
                  <p className="mt-0.5 text-slate-300">Reply: {t.responseSummary}</p>
                  <div className="mt-1 text-[11px] text-indigo-300">
                    Citations: {(t.verifiedCitations || []).join(', ') || 'None'}
                  </div>
                  {fb && (
                    <div
                      className={`mt-1.5 inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                        fb.rating === 'positive'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      Student Feedback: {fb.rating.toUpperCase()}
                      {fb.comment ? ` — "${fb.comment}"` : ''}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="glass-card p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-white">
            <Users className="h-4 w-4 text-cyan-400" />
            Live Session RSVPs ({rsvps.length}) · {LIVE_SESSIONS.length} Sessions
          </h2>
          {rsvps.length === 0 ? (
            <p className="text-xs text-slate-400">No RSVPs yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {rsvps.map((r, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between rounded-lg bg-[#0b1026] px-3 py-2"
                >
                  <span className="font-semibold text-white">
                    {r.studentName} (Class {r.grade})
                  </span>
                  <span className="text-slate-400">{r.sessionId}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass-card p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-white">
            <MessageSquare className="h-4 w-4 text-cyan-400" />
            General Feedback &amp; Requests ({feedback.length})
          </h2>
          {feedback.length === 0 ? (
            <p className="text-xs text-slate-400">No feedback submitted yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {feedback.map((f) => (
                <li key={f.id} className="rounded-lg bg-[#0b1026] px-3 py-2">
                  <div className="font-bold uppercase text-cyan-400">{f.category}</div>
                  <p className="mt-0.5 text-slate-200">{f.message}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
