'use client';

import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useTutor } from './TutorContext';
import { InlineMathText, MathBlock } from './MathBlock';
import { SITE_CONFIG } from '@/config/site';
import { isSpeechRecognitionSupported, speakText, stopSpeaking } from '@/lib/speech';
import { buildWhatsAppDoubtLink } from '@/lib/whatsapp';

interface OrchestratorReply {
  traceId: string;
  conversationId: string;
  agentsInvoked: string[];
  replyText: string;
  formulaLatex?: string;
  steps: string[];
  followUpQuestion?: string;
  sourceReferences: string[];
  abstained: boolean;
  groundedScore: number;
  modelUsed: string;
  remainingToday: number;
  escalation?: {
    shouldOfferTeacher: boolean;
    consentPrompt: string;
  };
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  reply?: OrchestratorReply;
}

export function TutorDrawer() {
  const { isOpen, closeTutor, presetQuestion, presetChapterId, autoSendFlag } = useTutor();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number>(SITE_CONFIG.dailyAiLimit);
  const [ratings, setRatings] = useState<Record<string, 'positive' | 'negative'>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [feedbackSent, setFeedbackSent] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Vanakkam! Ask or speak any Class 11 Physics doubt — I search all 648 pages of Vol 1 & Vol 2 textbooks + Namma Kalvi PYQs with zero hallucination.',
    },
  ]);

  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const lastAutoSendRef = useRef(0);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const getClientKey = () => {
    if (typeof window === 'undefined') return 'guest';
    let key = window.localStorage.getItem('physimate_client_key');
    if (!key) {
      key = `stu_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem('physimate_client_key', key);
    }
    return key;
  };

  const sendQuestion = useCallback(
    async (questionText: string, chapterId?: string) => {
      const q = questionText.trim();
      if (!q || loading) return;

      setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: q }]);
      setInput('');
      setLoading(true);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: q,
            chapterId,
            clientKey: getClientKey(),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not reach tutor');

        const reply = data as OrchestratorReply;
        setRemaining(reply.remainingToday ?? remaining);
        setMessages((prev) => [
          ...prev,
          { id: `a_${Date.now()}`, role: 'assistant', text: reply.replyText, reply },
        ]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'assistant',
            text:
              err instanceof Error
                ? err.message
                : 'Something went wrong. Please post your doubt in our free WhatsApp Doubt Group!',
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [loading, remaining]
  );

  useEffect(() => {
    if (isOpen && presetQuestion) {
      setInput(presetQuestion);
      if (autoSendFlag > lastAutoSendRef.current) {
        lastAutoSendRef.current = autoSendFlag;
        void sendQuestion(presetQuestion, presetChapterId);
      }
    }
  }, [isOpen, presetQuestion, presetChapterId, autoSendFlag, sendQuestion]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input, presetChapterId);
  };

  const submitFeedback = async (traceId: string) => {
    const rating = ratings[traceId] || 'positive';
    const comment = comments[traceId] || '';
    const res = await fetch('/api/response-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ traceId, rating, comment }),
    });
    if (res.ok) {
      setFeedbackSent((prev) => ({ ...prev, [traceId]: true }));
    }
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      alert('Voice input works best in Chrome, Edge, or Android browsers.');
      return;
    }
    const Ctor =
      (window as unknown as Record<string, new () => unknown>).SpeechRecognition ||
      (window as unknown as Record<string, new () => unknown>).webkitSpeechRecognition;
    const rec = new Ctor() as {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const t = event.results?.[0]?.[0]?.transcript || '';
      if (t) setInput((prev) => (prev ? `${prev} ${t}` : t));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleReadAloud = (msg: ChatMessage) => {
    if (speakingId === msg.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    const text = msg.reply
      ? `${msg.reply.replyText}. ${msg.reply.formulaLatex ? `Formula: ${msg.reply.formulaLatex}.` : ''} ${msg.reply.followUpQuestion || ''}`
      : msg.text;
    setSpeakingId(msg.id);
    speakText(text, () => setSpeakingId(null));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-black text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950 px-4 py-3">
          <div>
            <div className="flex items-center gap-2 font-extrabold text-white">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <span>Your ClassMate 5-Agent AI Tutor</span>
            </div>
            <p className="text-[11px] text-indigo-200/80">
              {remaining} / {SITE_CONFIG.dailyAiLimit} free doubts left · 2,136 Textbook + PYQ chunks
            </p>
          </div>
          <button
            onClick={() => {
              stopSpeaking();
              setSpeakingId(null);
              closeTutor();
            }}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
            aria-label="Close AI Tutor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Minor privacy banner */}
        <div className="flex items-center gap-2 border-b border-amber-500/25 bg-amber-950/35 px-3 py-1.5 text-[11px] text-amber-200">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>Do not share phone numbers or personal details in AI chat.</span>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
          {messages.map((msg) => {
            const traceId = msg.reply?.traceId;
            return (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md'
                      : 'border border-zinc-800 bg-zinc-950 text-slate-100'
                  }`}
                >
                  <InlineMathText text={msg.text} />

                  {msg.reply?.formulaLatex && (
                    <div className="my-2.5 rounded-xl border border-cyan-400/30 bg-[#090d20] px-3 py-2 text-center shadow-[0_0_20px_rgba(34,211,238,0.12)]">
                      <MathBlock latex={msg.reply.formulaLatex} />
                    </div>
                  )}

                  {msg.reply && msg.reply.steps.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-indigo-500/20 pt-2 text-xs text-slate-300">
                      {msg.reply.steps.map((step, i) => (
                        <li key={i} className="flex gap-1.5">
                          <span className="font-bold text-cyan-400">{i + 1}.</span>
                          <InlineMathText text={step} />
                        </li>
                      ))}
                    </ul>
                  )}

                  {msg.reply && msg.reply.sourceReferences.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {msg.reply.sourceReferences.map((ref) => (
                        <span
                          key={ref}
                          className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-200"
                        >
                          <BookOpen className="h-2.5 w-2.5 text-cyan-300" />
                          {ref}
                        </span>
                      ))}
                    </div>
                  )}

                  {msg.reply?.followUpQuestion && (
                    <p className="mt-2.5 rounded-xl border border-violet-500/30 bg-violet-950/40 px-2.5 py-2 text-xs font-medium text-violet-200">
                      Check yourself: <InlineMathText text={msg.reply.followUpQuestion} />
                    </p>
                  )}

                  {msg.role === 'assistant' && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleReadAloud(msg)}
                        className="inline-flex items-center gap-1 rounded-full border border-indigo-400/30 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                      >
                        {speakingId === msg.id ? (
                          <>
                            <VolumeX className="h-3 w-3 text-rose-400" /> Stop
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3 w-3 text-cyan-400" /> Read Aloud
                          </>
                        )}
                      </button>

                      <a
                        href={buildWhatsAppDoubtLink()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-green-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-green-700"
                      >
                        <MessageCircle className="h-3 w-3" />
                        Join Doubt Group
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  )}

                  {/* Required Positive / Negative Feedback + Bottom Comment Box on EVERY AI response */}
                  {traceId && (
                    <div className="mt-3 border-t border-indigo-500/20 pt-2.5">
                      {feedbackSent[traceId] ? (
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Feedback saved! Thank you.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-400">Rate this answer:</span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setRatings((p) => ({ ...p, [traceId]: 'positive' }))
                                }
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                                  ratings[traceId] === 'positive'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-white/5 text-slate-300 hover:bg-emerald-600/30'
                                }`}
                              >
                                <ThumbsUp className="h-3 w-3" /> Positive
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRatings((p) => ({ ...p, [traceId]: 'negative' }))
                                }
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                                  ratings[traceId] === 'negative'
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-white/5 text-slate-300 hover:bg-rose-600/30'
                                }`}
                              >
                                <ThumbsDown className="h-3 w-3" /> Negative
                              </button>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={comments[traceId] || ''}
                              onChange={(e) =>
                                setComments((p) => ({ ...p, [traceId]: e.target.value }))
                              }
                              placeholder="Write how the response is..."
                              className="flex-1 rounded-lg border border-indigo-500/25 bg-[#090d20] px-2.5 py-1.5 text-[11px] text-slate-100 outline-none focus:border-cyan-400"
                            />
                            <button
                              type="button"
                              onClick={() => void submitFeedback(traceId)}
                              className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-500"
                            >
                              Send
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-cyan-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              Running Hybrid Search + Reranker + 5-Agent Orchestrator...
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick prompts */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-indigo-500/20 px-3 py-2">
          {['Derive escape speed', 'Carnot engine efficiency', 'Parallel axis theorem'].map(
            (prompt) => (
              <button
                key={prompt}
                onClick={() => void sendQuestion(prompt)}
                className="shrink-0 rounded-full border border-indigo-500/30 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-indigo-200 hover:bg-white/10"
              >
                {prompt}
              </button>
            )
          )}
        </div>

        {/* Input + Mic bar */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-indigo-500/25 bg-[#090d20] px-3 py-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? 'Listening... speak your doubt' : 'Type or tap mic...'}
            className="flex-1 rounded-xl border border-indigo-500/30 bg-[#131936] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
          />
          <button
            type="button"
            onClick={toggleMic}
            aria-label={listening ? 'Stop microphone' : 'Speak your doubt'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
              listening
                ? 'animate-pulse bg-rose-600 text-white'
                : 'bg-white/10 text-cyan-300 hover:bg-white/15'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send question"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
