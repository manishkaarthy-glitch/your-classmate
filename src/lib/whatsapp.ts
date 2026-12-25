import { SITE_CONFIG } from '@/config/site';

export function buildWhatsAppDoubtLink(_context?: {
  chapterTitle?: string;
  questionTitle?: string;
  extra?: string;
}): string {
  return SITE_CONFIG.whatsappGroupUrl;
}

export function buildWhatsAppShareLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const match = url.match(re);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function getVideoThumbnail(youtubeUrl: string, customThumbnailUrl?: string): string | null {
  if (customThumbnailUrl?.trim()) return customThumbnailUrl.trim();
  const id = extractYouTubeId(youtubeUrl);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}
