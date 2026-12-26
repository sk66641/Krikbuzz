'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, MessageCircle, Send } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { clock } from '@/lib/format';
import type { ChatMessage } from '@/lib/types';

const QUICK = ['🔥', '🏏', 'What a shot!', 'Need a wicket!', 'Game on!'];

export function ChatTab({
  messages,
  currentUserId,
  isLoggedIn,
  onNeedAuth,
  onSend,
}: {
  messages: ChatMessage[];
  currentUserId?: string;
  isLoggedIn: boolean;
  onNeedAuth: () => void;
  onSend: (text: string) => Promise<ChatMessage>;
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ message: string; reason?: string } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  async function submit(value: string) {
    const trimmed = value.trim();
    if (!trimmed || sending) return;
    if (!isLoggedIn) {
      onNeedAuth();
      return;
    }
    setError(null);
    setSending(true);
    try {
      await onSend(trimmed);
      setText('');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) setError({ message: 'Slow down — max 5 messages every 10 seconds.' });
        else if (err.status === 422) setError({ message: 'Message blocked by moderation.', reason: err.reason });
        else setError({ message: err.message });
      } else {
        setError({ message: 'Could not send that message. Check your connection.' });
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="glass flex h-[calc(100dvh-230px)] min-h-[420px] flex-col overflow-hidden" aria-labelledby="chat-title">
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-turf/15 text-turf">
          <MessageCircle className="h-4 w-4" />
        </span>
        <div>
          <h2 id="chat-title" className="text-sm font-bold">Fan chat</h2>
          <p className="text-xs text-muted">5 messages / 10s · AI moderated</p>
        </div>
        <span className="ml-auto flex items-center gap-1 text-[11px] font-semibold text-turf" aria-hidden="true">
          <span className="h-1.5 w-1.5 rounded-full bg-turf" /> Live
        </span>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 scrollbar-thin" aria-live="polite">
        {messages.length === 0 && (
          <p className="py-10 text-center text-sm text-muted">The stands are quiet. Start the chant.</p>
        )}
        {messages.map((message) => {
          const mine = message.userId === currentUserId;
          return (
            <div key={message.id} className={`flex gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-[11px] font-bold text-ink/80">
                {message.name.slice(0, 1).toUpperCase()}
              </span>
              <div className={`max-w-[80%] ${mine ? 'text-right' : ''}`}>
                <div className={`mb-0.5 flex items-baseline gap-2 text-[10px] text-muted ${mine ? 'justify-end' : ''}`}>
                  <span className="font-semibold text-ink/70">{mine ? 'You' : message.name}</span>
                  <span className="tnum">{clock(message.createdAt)}</span>
                </div>
                <p
                  className={`inline-block break-words rounded-2xl px-3 py-2 text-sm ${
                    mine ? 'rounded-tr-sm bg-turf/15 text-ink' : 'rounded-tl-sm bg-white/[0.05] text-ink/90'
                  }`}
                >
                  {message.text}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error && (
        <div className="mx-4 mb-2 flex items-start gap-2 rounded-xl border border-crimson/30 bg-crimson/[0.08] px-3 py-2 text-xs text-crimson">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <p className="font-semibold">{error.message}</p>
            {error.reason && <p className="opacity-90">{error.reason}</p>}
          </div>
        </div>
      )}

      <div className="border-t border-white/[0.06] p-3">
        <div className="mb-2 flex gap-1.5 overflow-x-auto scrollbar-thin">
          {QUICK.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void submit(chip)}
              disabled={sending}
              className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs transition hover:border-turf/40 hover:text-turf disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(text);
          }}
        >
          <label htmlFor="chat-input" className="sr-only">Chat message</label>
          <input
            id="chat-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={280}
            placeholder={isLoggedIn ? 'Say something to the stands…' : 'Sign in to join the chat'}
            className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-obsidian/60 px-3 text-sm outline-none placeholder:text-muted/70 focus:border-turf/50"
            aria-invalid={Boolean(error)}
          />
          <button type="submit" disabled={sending || !text.trim()} className="btn-primary h-11 w-11 shrink-0 rounded-xl p-0" aria-label="Send message">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
