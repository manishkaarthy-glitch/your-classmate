'use client';

import Link from 'next/link';
import { Tilt3DCard } from './Tilt3DCard';

const TOPIC_BARS = [
  { id: 'unit-1', short: 'U1 Meas.', pct: 86, color: 'from-cyan-400 to-blue-600' },
  { id: 'unit-2', short: 'U2 Kinem.', pct: 74, color: 'from-violet-400 to-indigo-600' },
  { id: 'unit-3', short: 'U3 Laws', pct: 68, color: 'from-amber-400 to-orange-600' },
  { id: 'unit-4', short: 'U4 Work', pct: 78, color: 'from-emerald-400 to-teal-600' },
  { id: 'unit-6', short: 'U6 Grav.', pct: 82, color: 'from-pink-400 to-rose-600' },
  { id: 'unit-8', short: 'U8 Thermo', pct: 64, color: 'from-sky-400 to-cyan-600' },
];

export function TopicChart() {
  return (
    <Tilt3DCard intensity={5} className="glass-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-extrabold text-white">
            Board-Exam Weightage &amp; Focus Map
          </h3>
          <p className="text-[11px] text-zinc-400">
            Tap any 3D unit pillar to jump into Marks-Recipe numericals
          </p>
        </div>
        <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-[10px] font-bold text-cyan-300">
          2,136 RAG Chunks
        </span>
      </div>

      <div className="grid grid-cols-6 items-end gap-2.5 pt-3">
        {TOPIC_BARS.map((bar) => (
          <Link
            key={bar.id}
            href={`/chapters/${bar.id}`}
            className="group flex flex-col items-center gap-1.5"
          >
            <div className="flex h-28 w-full items-end justify-center rounded-xl border border-zinc-800/80 bg-black p-1.5 shadow-inner">
              <div
                style={{ height: `${bar.pct}%` }}
                className={`bar-3d w-full rounded-lg bg-gradient-to-t ${bar.color} transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105`}
              />
            </div>
            <span className="text-[10px] font-bold text-zinc-400 group-hover:text-white">
              {bar.short}
            </span>
          </Link>
        ))}
      </div>
    </Tilt3DCard>
  );
}
