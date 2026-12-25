'use client';

import { CheckCircle2, MessageSquarePlus, X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { usePathname } from 'next/navigation';

export function FeedbackModal() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<'chapter_request' | 'wrong_answer' | 'bug' | 'idea'>(
    'chapter_request'
  );
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, message, pagePath: pathname }),
      });
      if (res.ok) {
        setSent(true);
        setMessage('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        onClick={() => {
          setSent(false);
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-white/5 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-white/10"
      >
        <MessageSquarePlus className="h-3.5 w-3.5 text-cyan-400" />
        Request Chapter / Report Issue
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040610]/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-indigo-500/30 bg-[#111630] p-5 text-slate-100 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold">Send Feedback</h3>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            {sent ? (
              <div className="py-4 text-center">
                <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-400" />
                <p className="text-sm font-semibold">Thanks! Received by Sir.</p>
                <button
                  onClick={() => setOpen(false)}
                  className="mt-4 w-full rounded-xl bg-indigo-600 py-2 text-sm font-bold text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as typeof category)}
                  className="w-full rounded-xl border border-indigo-500/30 bg-[#0a0e21] px-3 py-2 text-sm"
                >
                  <option value="chapter_request">Request a Chapter / Numerical</option>
                  <option value="wrong_answer">Report a Wrong Answer</option>
                  <option value="bug">App Bug / Issue</option>
                  <option value="idea">Feature Idea</option>
                </select>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us what you need..."
                  className="w-full rounded-xl border border-indigo-500/30 bg-[#0a0e21] px-3 py-2 text-sm outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-sm font-bold text-white"
                >
                  {submitting ? 'Sending...' : 'Submit Feedback'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
