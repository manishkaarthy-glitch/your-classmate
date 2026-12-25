'use client';

import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { VIDEOS } from '@/data/physics-data';
import { VideoCard } from '@/components/VideoCard';
import { VideoCategory } from '@/types';

export default function VideosPage() {
  const [filter, setFilter] = useState<'all' | VideoCategory>('all');
  const filtered = VIDEOS.filter((v) => (filter === 'all' ? true : v.category === filter));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-white">Videos &amp; Courses Hub</h1>
        <p className="mt-1 text-sm text-slate-400">
          Tap any custom thumbnail to watch directly on our YouTube channel — zero buffering, 100% free during beta.
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-200">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
        <span>
          <strong>Student Safety Guarantee:</strong> Recorded live sessions show only Sir’s board &amp; voice — student faces and names are never recorded.
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['all', 'All Videos'],
            ['intro', 'Start Here'],
            ['concept', 'Concepts'],
            ['recorded_live', 'Recorded Live'],
            ['course', 'Courses'],
          ] as Array<['all' | VideoCategory, string]>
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

      <div className="grid gap-4 sm:grid-cols-2">
        {filtered.map((video) => (
          <VideoCard key={video.id} video={video} />
        ))}
      </div>
    </div>
  );
}
