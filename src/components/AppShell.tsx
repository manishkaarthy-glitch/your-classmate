'use client';

import {
  Atom,
  BookOpen,
  CalendarDays,
  FileText,
  Flame,
  Home,
  MessageCircle,
  Mic,
  Moon,
  PlaySquare,
  Sun,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import { SITE_CONFIG } from '@/config/site';
import { buildWhatsAppDoubtLink } from '@/lib/whatsapp';
import { useTutor } from './TutorContext';
import { TutorDrawer } from './TutorDrawer';
import { FeedbackModal } from './FeedbackModal';
import { PwaInstallButton } from './PwaInstallButton';

// Strictly NO link to /admin anywhere in the student UI!
const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/chapters', label: 'Chapters', icon: BookOpen },
  { href: '/papers', label: 'PYQs', icon: FileText },
  { href: '/videos', label: 'Videos', icon: PlaySquare },
  { href: '/sessions', label: 'Live', icon: CalendarDays },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { openTutor } = useTutor();
  const [dark, setDark] = useState(true);
  const [streak, setStreak] = useState(1);

  const isAdminRoute = pathname.startsWith('/admin');

  useEffect(() => {
    const saved = window.localStorage.getItem('physimate_theme');
    const useDark = saved !== 'light';
    document.documentElement.classList.toggle('dark', useDark);
    setDark(useDark);

    const today = new Date().toISOString().slice(0, 10);
    const last = window.localStorage.getItem('physimate_last_day');
    const storedStreak = Number(window.localStorage.getItem('physimate_streak') || 0);
    if (last === today) {
      setStreak(Math.max(1, storedStreak));
    } else {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const next = last === yesterday ? storedStreak + 1 : 1;
      window.localStorage.setItem('physimate_last_day', today);
      window.localStorage.setItem('physimate_streak', String(next));
      setStreak(next);
    }
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    window.localStorage.setItem('physimate_theme', next ? 'dark' : 'light');
  };

  if (isAdminRoute) {
    return <main className="min-h-screen">{children}</main>;
  }

  return (
    <div className="min-h-screen pb-20 lg:flex lg:pb-0">
      {/* Desktop Pitch-Black Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-zinc-800/90 lg:bg-black/95 lg:p-4 lg:backdrop-blur-md">
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white shadow-[0_0_20px_rgba(99,102,241,0.55)]">
            <Atom className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-extrabold leading-none text-white">
              {SITE_CONFIG.appName}
            </div>
            <div className="mt-0.5 text-[10px] font-semibold text-cyan-300">
              11th Physics · 100% Free
            </div>
          </div>
        </Link>

        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-indigo-600/35 to-cyan-500/20 text-white ring-1 ring-indigo-400/40'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
          <Link
            href="/revision"
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
              pathname.startsWith('/revision')
                ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Zap className="h-4 w-4 text-amber-400" />
            24h Revision Pack
          </Link>
        </nav>

        <div className="space-y-2.5 border-t border-indigo-500/20 pt-4">
          <button
            onClick={() => openTutor()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 px-3 py-2.5 text-sm font-bold text-white shadow-[0_0_24px_rgba(99,102,241,0.45)] hover:brightness-110"
          >
            <Mic className="h-4 w-4" />
            Ask AI + Voice Tutor
          </button>
          <a
            href={buildWhatsAppDoubtLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-extrabold text-white shadow-[0_0_20px_rgba(16,185,129,0.4)] transition hover:bg-emerald-500"
          >
            <MessageCircle className="h-4 w-4" />
            Join WhatsApp Doubt Group
          </a>
          <PwaInstallButton fullWidth />
          <div className="flex justify-center">
            <FeedbackModal />
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-800/90 bg-black/90 px-4 py-3 backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-500 text-white">
              <Atom className="h-4 w-4" />
            </div>
            <span className="text-sm font-extrabold text-white">{SITE_CONFIG.appName}</span>
          </Link>
          <span className="hidden text-xs font-medium text-slate-400 lg:inline">
            {SITE_CONFIG.boardName} · Hybrid + Reranked Textbook RAG
          </span>

          <div className="flex items-center gap-2">
            <a
              href={buildWhatsAppDoubtLink()}
              target="_blank"
              rel="noopener noreferrer"
              title="Join WhatsApp Group for free doubt solving"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-extrabold text-white shadow-[0_0_16px_rgba(16,185,129,0.4)] transition hover:bg-emerald-500"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Join WhatsApp Doubt Group</span>
              <span className="md:hidden">Doubt Group</span>
            </a>
            <PwaInstallButton />
            <span className="hidden items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-400/30 sm:inline-flex">
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              {streak}d
            </span>
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg border border-indigo-500/30 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10"
            >
              {dark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5">{children}</main>

        <footer className="mx-auto w-full max-w-5xl border-t border-indigo-500/20 px-4 py-4 text-center text-xs text-slate-400 lg:text-left">
          <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
            <span>{SITE_CONFIG.appName} — Free AI Exam Companion for Class 11 &amp; 12 Physics</span>
            <div className="lg:hidden">
              <FeedbackModal />
            </div>
          </div>
        </footer>
      </div>

      {/* Floating 3D Ask AI + Mic Button */}
      <button
        onClick={() => openTutor()}
        className="btn-3d fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 px-4 py-3 text-sm font-extrabold text-white shadow-[0_0_32px_rgba(34,211,238,0.55)] transition hover:scale-105 lg:bottom-6 lg:right-6"
      >
        <Mic className="h-4 w-4" />
        Ask AI
      </button>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-zinc-800 bg-black/95 py-2 backdrop-blur-md lg:hidden">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-0.5 px-2 text-[10px] font-bold ${
                active ? 'text-cyan-400' : 'text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          );
        })}
      </nav>

      <TutorDrawer />
    </div>
  );
}
