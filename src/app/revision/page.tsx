'use client';

import { Share2, Sparkles, Zap } from 'lucide-react';
import { STUDY_ITEMS, getChapterById } from '@/data/physics-data';
import { MathBlock } from '@/components/MathBlock';
import { useTutor } from '@/components/TutorContext';
import { buildWhatsAppShareLink } from '@/lib/whatsapp';

export default function RevisionPage() {
  const { openTutor } = useTutor();

  const formulas = STUDY_ITEMS.filter((i) => i.type === 'formula');
  const mustDo = STUDY_ITEMS.filter(
    (i) => (i.type === 'five_mark' || i.type === 'numerical') && i.tags.includes('Must-Do')
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
            <Zap className="h-3.5 w-3.5" /> 24-Hour Last-Minute Pack
          </span>
          <h1 className="mt-1.5 text-2xl font-black text-white">Night-Before Exam Revision Sheet</h1>
          <p className="mt-1 text-sm text-slate-400">
            Only the highest-yield KaTeX formulas, SI units, and must-do derivations/numericals.
          </p>
        </div>
        <a
          href={buildWhatsAppShareLink(
            '⚡ Class 11 Physics 24-Hour Revision Sheet (All Formulas & Must-Do 5-Marks)! Check Your ClassMate before tomorrow’s exam.'
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2 text-xs font-bold text-white hover:bg-green-500"
        >
          <Share2 className="h-4 w-4" /> Share to Class Group
        </a>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-white">Essential Formula Sheet</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {formulas.map((f) => {
            const ch = getChapterById(f.chapterId);
            return (
              <div key={f.id} className="glass-card p-4">
                <div className="text-[11px] font-bold text-cyan-400">
                  {ch ? `Unit ${ch.chapterNo} · ${ch.title}` : f.sourceRef}
                </div>
                <h3 className="mt-0.5 text-sm font-bold text-white">{f.title}</h3>
                {f.formulaLatex && (
                  <div className="my-2 rounded-xl border border-cyan-400/25 bg-[#090d20] px-3 py-2 text-center">
                    <MathBlock latex={f.formulaLatex} />
                  </div>
                )}
                {f.siUnit && <div className="text-[11px] text-slate-400">SI Unit: {f.siUnit}</div>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-white">Must-Do Derivations &amp; Numericals</h2>
        <div className="space-y-3">
          {mustDo.map((item) => (
            <div
              key={item.id}
              className="glass-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="text-[11px] font-bold uppercase text-amber-300">
                  {item.type.replace('_', ' ')} · {item.sourceRef}
                </div>
                <h3 className="text-sm font-bold text-white">{item.title}</h3>
                <p className="mt-0.5 text-xs text-slate-400">{item.question}</p>
              </div>
              <button
                onClick={() =>
                  openTutor({
                    question: `Revise this quickly in exam-point format: ${item.question}`,
                    chapterId: item.chapterId,
                    autoSend: true,
                  })
                }
                className="inline-flex shrink-0 items-center justify-center gap-1 rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1.5 text-xs font-bold text-white"
              >
                <Sparkles className="h-3.5 w-3.5" /> Quick Explain
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
