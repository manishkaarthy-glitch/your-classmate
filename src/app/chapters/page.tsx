import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { CHAPTERS, STUDY_ITEMS } from '@/data/physics-data';
import { Tilt3DCard } from '@/components/Tilt3DCard';

export default function ChaptersPage() {
  const vol1 = CHAPTERS.filter((c) => c.volume === 1);
  const vol2 = CHAPTERS.filter((c) => c.volume === 2);

  const renderGroup = (title: string, items: typeof CHAPTERS) => (
    <section className="space-y-3">
      <h2 className="text-base font-extrabold text-white">{title}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((ch) => {
          const count = STUDY_ITEMS.filter((i) => i.chapterId === ch.id).length;
          return (
            <Tilt3DCard key={ch.id} intensity={8} className="glass-card p-4 hover:border-cyan-400/50">
              <Link href={`/chapters/${ch.id}`} className="group block h-full">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-cyan-400">Unit {ch.chapterNo}</span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-white/10 px-2 py-0.5 font-semibold text-slate-200">
                    {ch.weightageMarks} Marks
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-bold ${
                      ch.difficulty === 'Hard'
                        ? 'bg-rose-500/20 text-rose-300'
                        : ch.difficulty === 'Medium'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {ch.difficulty}
                  </span>
                </div>
              </div>
              <div className="mt-2 flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-white group-hover:text-cyan-300">
                  {ch.title}
                </h3>
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-cyan-400" />
              </div>
              <p className="mt-1 text-xs text-slate-400">{ch.summary}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {ch.keyTopics.slice(0, 3).map((t) => (
                  <span
                    key={t}
                    className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-300"
                  >
                    {t}
                  </span>
                ))}
                {count > 0 && (
                  <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                    {count} cards
                  </span>
                )}
              </div>
              </Link>
            </Tilt3DCard>
          );
        })}
      </div>
    </section>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-white">Class 11 Physics — All 11 Units</h1>
        <p className="mt-1 text-sm text-slate-400">
          Samacheer Kalvi Vol 1 &amp; Vol 2 · Marks-Recipe numericals, 2m/5m, formula sheets &amp; interactive MCQs.
        </p>
      </div>
      {renderGroup('Volume 1 (Units 1 – 5)', vol1)}
      {renderGroup('Volume 2 (Units 6 – 11)', vol2)}
    </div>
  );
}
