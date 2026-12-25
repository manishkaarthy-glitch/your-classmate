'use client';

import { Check, Download, Share, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaInstallButton({ fullWidth = false }: { fullWidth?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Register Service Worker for true PWA installability & offline shell
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('[PWA] SW registration failed:', err);
      });
    }

    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent;
    setIsIos(/iPad|iPhone|iPod/i.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setJustInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled && !justInstalled) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setJustInstalled(true);
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowHelpModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Download Your ClassMate app to your phone or desktop"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 font-bold text-cyan-200 transition hover:bg-cyan-500/25 ${
          fullWidth ? 'w-full px-3 py-2 text-xs' : 'px-2.5 py-1.5 text-xs'
        }`}
      >
        {justInstalled ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            <span>Installed</span>
          </>
        ) : (
          <>
            <Download className="h-3.5 w-3.5 text-cyan-300" />
            <span className={fullWidth ? '' : 'hidden sm:inline'}>Install App</span>
            {!fullWidth && <span className="sm:hidden">App</span>}
          </>
        )}
      </button>

      {showHelpModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-cyan-500/40 bg-zinc-950 p-5 text-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/icon-192.png"
                  alt="Your ClassMate"
                  className="h-9 w-9 rounded-xl shadow-[0_0_16px_rgba(99,102,241,0.5)]"
                />
                <div>
                  <h3 className="text-sm font-extrabold text-white">Install Your ClassMate</h3>
                  <p className="text-[11px] text-cyan-300">100% Free · Works like a native app</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-2 text-xs text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-cyan-400">1.</span>
                  <span>
                    Tap the <Share className="mx-0.5 inline h-3.5 w-3.5 text-cyan-300" />{' '}
                    <strong className="text-white">Share</strong> button at the bottom of Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-cyan-400">2.</span>
                  <span>
                    Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-cyan-400">3.</span>
                  <span>
                    Tap <strong className="text-white">Add</strong> — Your ClassMate will open full-screen!
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2 text-xs text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-cyan-400">1.</span>
                  <span>
                    Open the browser menu (<strong className="text-white">⋮</strong>) or click the{' '}
                    <strong className="text-white">Install</strong> icon in the address bar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-cyan-400">2.</span>
                  <span>
                    Select <strong className="text-white">Install app</strong> /{' '}
                    <strong className="text-white">Add to Home screen</strong>.
                  </span>
                </li>
              </ol>
            )}
          </div>
        </div>
      )}
    </>
  );
}
