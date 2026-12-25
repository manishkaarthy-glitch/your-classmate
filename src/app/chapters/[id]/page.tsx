'use client';

import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  MessageCircle,
  Share2,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getChapterById, PYQ_QUESTIONS, STUDY_ITEMS } from '@/data/physics-data';
import { MathBlock } from '@/components/MathBlock';
import { useTutor } from '@/components/TutorContext';
import { buildWhatsAppDoubtLink, buildWhatsAppShareLink } from '@/lib/whatsapp';
import { StudyItem } from '@/types';

type TabKey = 'all' | 'numerical' | 'qa' | 'formula' | 'mcq';

export default function ChapterDetailPage() {
  const params = useParams<{ id: string }>();
  const chapter = getChapterById(params.id);
  const { openTutor } = useTutor();

  const [tab, setTab] = useState<TabKey>('all');
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [selectedMcq, setSelectedMcq] = useState<Record<string, number>>({});

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('physimate_bookmarks') || '[]');
      if (Array.isArray(saved)) setBookmarks(saved);
    } catch {
      // ignore
    }
  }, []);

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      window.localStorage.setItem('physimate_bookmarks', JSON.stringify(next));
      return next;
    });
  };

  if (!chapter) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-slate-400">Chapter not found.</p>
        <Link href="/chapters" className="mt-3 inline-block text-sm font-bold text-cyan-400">
          ← Back to Chapters
        </Link>
      </div>
    );
  }

  const chapterItems = STUDY_ITEMS.filter((item) => item.chapterId === chapter.id);
  const chapterPyqs = PYQ_QUESTIONS.filter((q) => q.chapterId === chapter.id);

  const filteredItems = chapterItems.filter((item) => {
    if (tab === 'all') return true;
    if (tab === 'numerical') return item.type === 'numerical';
    if (tab === 'qa') return item.type === 'two_mark' || item.type === 'five_mark';
    if (tab === 'formula') return item.type === 'formula';
    if (tab === 'mcq') return item.type === 'mcq';
    return true;
  });

  const renderCard = (item: StudyItem) => {
    const isSaved = bookmarks.includes(item.id);
    const chosen = selectedMcq[item.id];

    return (
      <article key={item.id} className="glass-card p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-300">
              {item.type.replace('_', ' ')}
            </span>
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300"
              >
                {tag}
              </span>
            ))}
          </div>
          <span className="text-[11px] text-slate-400">{item.sourceRef}</span>
        </div>

        <h3 className="text-base font-extrabold text-white">{item.title}</h3>
        <p className="mt-1 text-sm text-slate-300">{item.question}</p>

        {item.formulaLatex && (
          <div className="my-3 rounded-xl border border-cyan-400/30 bg-[#090d20] px-3 py-2 text-center shadow-[0_0_20px_rgba(34,211,238,0.1)]">
            <MathBlock latex={item.formulaLatex} />
            {item.siUnit && (
              <div className="mt-1 text-[11px] font-medium text-cyan-300">
                SI Unit: {item.siUnit}
              </div>
            )}
          </div>
        )}

        {item.steps && item.steps.length > 0 && (
          <div className="mt-3 space-y-2">
            {item.steps.map((step, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-indigo-500/20 bg-[#0b1026] p-3 text-xs"
              >
                <div className="font-bold text-cyan-300">
                  Step {idx + 1}: {step.label}
                </div>
                <p className="mt-0.5 text-slate-300">{step.content}</p>
                {step.latex && <MathBlock latex={step.latex} className="mt-1.5" />}
              </div>
            ))}
          </div>
        )}

        {item.finalAnswer && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-sm font-bold text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Final Answer: {item.finalAnswer}</span>
          </div>
        )}

        {/* Practice Quiz MCQ matching reference emerald-glow style */}
        {item.type === 'mcq' && item.options && (
          <div className="mt-3 space-y-2">
            {item.options.map((opt, idx) => {
              const isSelected = chosen === idx;
              const isCorrect = item.correctIndex === idx;
              let cls = 'border-indigo-500/25 bg-[#0b1026] text-slate-200 hover:border-cyan-400/50';
              if (chosen !== undefined) {
                if (isCorrect)
                  cls =
                    'border-emerald-400 bg-emerald-600/25 text-emerald-200 shadow-[0_0_18px_rgba(16,185,129,0.3)]';
                else if (isSelected) cls = 'border-rose-500 bg-rose-950/50 text-rose-200';
              }
              return (
                <button
                  key={opt}
                  onClick={() => setSelectedMcq((prev) => ({ ...prev, [item.id]: idx }))}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${cls}`}
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
            {chosen !== undefined && item.answerText && (
              <p className="rounded-xl border border-emerald-500/30 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200">
                {item.answerText}
              </p>
            )}
          </div>
        )}

        {item.type !== 'mcq' && item.answerText && (
          <p className="mt-2 rounded-xl bg-[#0b1026] p-3 text-sm leading-relaxed text-slate-200">
            {item.answerText}
          </p>
        )}

        {item.markingScheme && item.markingScheme.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {item.markingScheme.map((ms) => (
              <span
                key={ms}
                className="rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-200"
              >
                {ms}
              </span>
            ))}
          </div>
        )}

        {item.trapWarning && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-950/35 px-3 py-2 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              <strong>Exam Trap:</strong> {item.trapWarning}
            </span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-indigo-500/20 pt-3">
          <button
            onClick={() =>
              openTutor({
                question: `Explain this Class 11 Physics question from Unit ${chapter.chapterNo}: ${item.question}`,
                chapterId: chapter.id,
                autoSend: true,
              })
            }
            className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-bold text-white"
          >
            <Sparkles className="h-3.5 w-3.5" /> Ask AI
          </button>

          <a
            href={buildWhatsAppDoubtLink({
              chapterTitle: `Unit ${chapter.chapterNo}: ${chapter.title}`,
              questionTitle: item.title,
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-green-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-500"
          >
            <MessageCircle className="h-3.5 w-3.5" /> Ask on WhatsApp
          </a>

          <button
            onClick={() => toggleBookmark(item.id)}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold ${
              isSaved
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                : 'border-indigo-500/30 text-slate-300'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
            {isSaved ? 'Saved' : 'Save'}
          </button>

          <a
            href={buildWhatsAppShareLink(
              `📘 Class 11 Physics — Unit ${chapter.chapterNo}: ${item.title}\n${item.question}\nCheck Your ClassMate for full Marks-Recipe steps!`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-indigo-500/30 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/5"
          >
            <Share2 className="h-3.5 w-3.5" /> Share
          </a>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <Link href="/chapters" className="inline-flex items-center gap-1 text-xs font-bold text-cyan-400">
          <ArrowLeft className="h-3.5 w-3.5" /> All 11 Units
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-indigo-500/25 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
            Unit {chapter.chapterNo} · Vol {chapter.volume}
          </span>
          <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
            {chapter.weightageMarks} Marks Weightage
          </span>
        </div>
        <h1 className="mt-1.5 text-2xl font-black text-white">{chapter.title}</h1>
        <p className="mt-1 text-sm text-slate-400">{chapter.summary}</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ['all', 'All'],
            ['numerical', 'Numericals'],
            ['qa', '2m & 5m'],
            ['formula', 'Formulas'],
            ['mcq', 'MCQs'],
          ] as Array<[TabKey, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
              tab === key
                ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white'
                : 'border border-indigo-500/30 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {filteredItems.length > 0 ? (
          filteredItems.map(renderCard)
        ) : (
          <div className="glass-card p-8 text-center">
            <p className="text-sm font-bold text-white">Ask our 5-Agent Textbook RAG directly!</p>
            <p className="mt-1 text-xs text-slate-400">
              All pages of Unit {chapter.chapterNo} from the official Vol {chapter.volume} PDF are already indexed in our AI Tutor.
            </p>
            <button
              onClick={() =>
                openTutor({
                  question: `Explain the most important concepts and formulas from Unit ${chapter.chapterNo}: ${chapter.title}`,
                  chapterId: chapter.id,
                  autoSend: true,
                })
              }
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 px-4 py-2 text-xs font-bold text-white"
            >
              <Sparkles className="h-3.5 w-3.5" /> Ask AI About Unit {chapter.chapterNo}
            </button>
          </div>
        )}
      </div>

      {chapterPyqs.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-base font-extrabold text-white">
            Previous Year Questions from Unit {chapter.chapterNo}
          </h2>
          {chapterPyqs.map((q) => (
            <div key={q.id} className="glass-card border-violet-500/35 p-4">
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                <span className="uppercase text-violet-300">
                  {q.examType.replace('_', ' ')} {q.year} · {q.marks} Marks
                </span>
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-300">
                  Repeated {q.repeatCount}×
                </span>
              </div>
              <p className="text-sm font-semibold text-white">{q.questionText}</p>
              <button
                onClick={() =>
                  openTutor({
                    question: `Solve this ${q.examType.replace('_', ' ')} ${q.year} (${q.marks} mark) question: ${q.questionText}`,
                    chapterId: q.chapterId,
                    autoSend: true,
                  })
                }
                className="mt-3 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1.5 text-xs font-bold text-white"
              >
                <Sparkles className="h-3.5 w-3.5" /> Ask AI to Solve
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
