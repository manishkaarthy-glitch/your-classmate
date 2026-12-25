'use client';

import { ExternalLink, FileText, MessageCircle, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { PYQ_PAPERS, PYQ_QUESTIONS, getChapterById } from '@/data/physics-data';
import { MathBlock } from '@/components/MathBlock';
import { useTutor } from '@/components/TutorContext';
import { buildWhatsAppDoubtLink } from '@/lib/whatsapp';
import { ExamType } from '@/types';

export default function PapersPage() {
  const { openTutor } = useTutor();
  const [filter, setFilter] = useState<'all' | ExamType>('all');

  const papers = PYQ_PAPERS.filter((p) => (filter === 'all' ? true : p.examType === filter));
  const questions = PYQ_QUESTIONS.filter((q) => (filter === 'all' ? true : q.examType === filter));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-white">6-Year PYQ Vault (2018 – 2025)</h1>
        <p className="mt-1 text-sm text-slate-400">
          Quarterly, Half-Yearly, Public &amp; Namma Kalvi Model Papers — indexed directly into our{' '}
          <strong className="text-cyan-300">5-Agent AI + Voice Tutor</strong>.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['all', 'All Exams'],
            ['public', 'Public Exam'],
            ['half_yearly', 'Half-Yearly'],
            ['quarterly', 'Quarterly'],
          ] as Array<['all' | ExamType, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              filter === key
                ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white'
                : 'border border-indigo-500/30 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-white">Question Paper Archive</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {papers.map((paper) => (
            <div key={paper.id} className="glass-card p-4">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span className="rounded-full bg-violet-500/20 px-2.5 py-0.5 uppercase text-violet-300">
                  {paper.examType.replace('_', ' ')} · {paper.year}
                </span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-300">
                  {paper.medium}
                </span>
              </div>
              <h3 className="mt-2 flex items-start gap-2 text-sm font-bold text-white">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                {paper.title}
              </h3>
              {paper.note && <p className="mt-1 text-xs text-slate-400">{paper.note}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {paper.paperUrl && (
                  <a
                    href={paper.paperUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-indigo-500/30 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Open Paper <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <button
                  onClick={() =>
                    openTutor({
                      question: `Give me the most repeated important questions from ${paper.examType.replace('_', ' ')} ${paper.year}`,
                      autoSend: true,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1 text-xs font-bold text-white"
                >
                  <Sparkles className="h-3 w-3" /> Ask AI
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-white">
          Most-Repeated Questions (Tap “Ask AI to Solve”)
        </h2>
        <div className="space-y-3">
          {questions.map((q) => {
            const ch = getChapterById(q.chapterId);
            return (
              <div key={q.id} className="glass-card p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-violet-500/20 px-2.5 py-0.5 uppercase text-violet-300">
                      {q.examType.replace('_', ' ')} {q.year}
                    </span>
                    <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-cyan-300">
                      {q.marks} Marks
                    </span>
                    {ch && <span className="text-slate-400">Unit {ch.chapterNo}</span>}
                  </div>
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-300">
                    Repeated {q.repeatCount}×
                  </span>
                </div>
                <p className="text-sm font-bold text-white">{q.questionText}</p>
                {q.formulaLatex && (
                  <div className="my-2 rounded-xl border border-cyan-400/25 bg-[#090d20] px-3 py-1.5">
                    <MathBlock latex={q.formulaLatex} />
                  </div>
                )}
                <p className="mt-1 text-xs text-slate-400">
                  <strong className="text-slate-200">Hint:</strong> {q.solutionHint}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      openTutor({
                        question: `Solve this ${q.examType.replace('_', ' ')} ${q.year} (${q.marks} marks) question step by step: ${q.questionText}`,
                        chapterId: q.chapterId,
                        autoSend: true,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Ask AI to Solve
                  </button>
                  <a
                    href={buildWhatsAppDoubtLink({
                      chapterTitle: ch ? `Unit ${ch.chapterNo}: ${ch.title}` : undefined,
                      questionTitle: `${q.examType.replace('_', ' ')} ${q.year} (${q.marks}m): ${q.questionText}`,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-green-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-500"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Join Doubt Group
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
