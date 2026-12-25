'use client';

import { ExternalLink, Play, ShieldCheck } from 'lucide-react';
import { getVideoThumbnail } from '@/lib/whatsapp';
import { VideoItem } from '@/types';
import { Tilt3DCard } from './Tilt3DCard';

export function VideoCard({ video, compact = false }: { video: VideoItem; compact?: boolean }) {
  const thumb = getVideoThumbnail(video.youtubeUrl, video.customThumbnailUrl);

  return (
    <Tilt3DCard intensity={7} className="glass-card overflow-hidden">
      <a
        href={video.youtubeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group block h-full"
      >
        <div
          className={`relative w-full overflow-hidden bg-gradient-to-br from-zinc-950 via-zinc-900 to-black ${
            compact ? 'aspect-video max-h-48' : 'aspect-video'
          }`}
        >
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumb}
              alt={video.title}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center text-white">
              <span className="mb-2 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {video.courseLabel || (video.category === 'intro' ? 'Start Here · Intro' : 'Video Lesson')}
              </span>
              <p className="line-clamp-2 text-sm font-extrabold sm:text-base">{video.title}</p>
            </div>
          )}

          <div className="absolute inset-0 flex items-center justify-center bg-black/30 transition group-hover:bg-black/45">
            <div className="btn-3d flex h-12 w-12 items-center justify-center rounded-full bg-red-600 text-white shadow-[0_0_26px_rgba(220,38,38,0.7)] transition group-hover:scale-110">
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </div>
          </div>

          <span className="absolute bottom-2 right-2 rounded-md bg-black/90 px-2 py-0.5 text-[11px] font-semibold text-white">
            {video.durationLabel}
          </span>

          <span className="absolute left-2 top-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
            {video.isFree ? 'FREE' : 'PAID'}
          </span>
        </div>

        <div className="p-3.5">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
              <ShieldCheck className="h-3 w-3" />
              Teacher-only safe recording
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400">
              YouTube <ExternalLink className="h-3 w-3" />
            </span>
          </div>
          <h3 className="line-clamp-2 text-sm font-bold text-white">{video.title}</h3>
          <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{video.description}</p>
        </div>
      </a>
    </Tilt3DCard>
  );
}
