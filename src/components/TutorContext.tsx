'use client';

import { createContext, ReactNode, useCallback, useContext, useState } from 'react';

interface OpenTutorOptions {
  question?: string;
  chapterId?: string;
  autoSend?: boolean;
}

interface TutorContextValue {
  isOpen: boolean;
  presetQuestion: string;
  presetChapterId?: string;
  autoSendFlag: number;
  openTutor: (opts?: OpenTutorOptions) => void;
  closeTutor: () => void;
}

const TutorContext = createContext<TutorContextValue | null>(null);

export function TutorProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [presetQuestion, setPresetQuestion] = useState('');
  const [presetChapterId, setPresetChapterId] = useState<string | undefined>();
  const [autoSendFlag, setAutoSendFlag] = useState(0);

  const openTutor = useCallback((opts?: OpenTutorOptions) => {
    setPresetQuestion(opts?.question ?? '');
    setPresetChapterId(opts?.chapterId);
    if (opts?.autoSend && opts?.question) {
      setAutoSendFlag((n) => n + 1);
    }
    setIsOpen(true);
  }, []);

  const closeTutor = useCallback(() => setIsOpen(false), []);

  return (
    <TutorContext.Provider
      value={{
        isOpen,
        presetQuestion,
        presetChapterId,
        autoSendFlag,
        openTutor,
        closeTutor,
      }}
    >
      {children}
    </TutorContext.Provider>
  );
}

export function useTutor() {
  const ctx = useContext(TutorContext);
  if (!ctx) throw new Error('useTutor must be used inside TutorProvider');
  return ctx;
}
