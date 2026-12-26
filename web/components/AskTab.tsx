'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Mic, Send, Sparkles, Volume2, VolumeX } from 'lucide-react';

interface RecognitionResult {
  0: { transcript: string };
  isFinal: boolean;
  length: number;
}

interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}

interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SUGGESTIONS = [
  'Who is the top scorer?',
  'Best economy bowler?',
  'How many wickets fell in the last 5 overs?',
  'What is the current score?',
  'How many extras?',
];

interface ChatTurn {
  id: number;
  role: 'user' | 'ai';
  text: string;
}

export function AskTab({ onAsk, initialQuestion }: { onAsk: (question: string) => Promise<string>; initialQuestion?: string }) {
  const [turns, setTurns] = useState<ChatTurn[]>([
    { id: 0, role: 'ai', text: 'Ask me anything about this match. I answer only from the live match data — no guesses.' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [speak, setSpeak] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<Recognition | null>(null);
  const transcriptRef = useRef('');
  const askRef = useRef<(q: string) => Promise<void>>(async () => {});
  const askedInitial = useRef(false);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns.length, loading]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || loading) return;
    setInput('');
    setVoiceError(null);
    setTurns((prev) => [...prev, { id: nextId.current++, role: 'user', text: q }]);
    setLoading(true);
    try {
      const answer = await onAsk(q);
      setTurns((prev) => [...prev, { id: nextId.current++, role: 'ai', text: answer }]);
      if (speak && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(answer));
      }
    } catch {
      setTurns((prev) => [
        ...prev,
        { id: nextId.current++, role: 'ai', text: 'I could not reach the match service. Check your connection and try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  }
  askRef.current = ask;

  // A question passed from the home page runs once when the tab mounts.
  useEffect(() => {
    if (!initialQuestion || askedInitial.current) return;
    askedInitial.current = true;
    void askRef.current(initialQuestion);
  }, [initialQuestion]);

  function toggleMic() {
    if (!voiceSupported) {
      setVoiceError('Voice input is not supported in this browser. Type your question instead.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    transcriptRef.current = '';
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) transcript += event.results[i][0].transcript;
      transcriptRef.current = transcript;
      setInput(transcript);
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceError('Microphone access failed. Check browser permissions and try again.');
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      const finalText = transcriptRef.current.trim();
      if (finalText) void askRef.current(finalText);
    };
    recognitionRef.current = recognition;
    setVoiceError(null);
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
      setVoiceError('Could not start the microphone. Try again.');
    }
  }

  return (
    <section className="glass flex h-[calc(100dvh-230px)] min-h-[440px] flex-col overflow-hidden" aria-labelledby="ask-title">
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-turf/15 text-turf">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2 id="ask-title" className="text-sm font-bold">Ask the Match</h2>
          <p className="text-xs text-muted">Grounded in live match data · zero guesswork</p>
        </div>
        <button
          type="button"
          onClick={() => {
            const next = !speak;
            setSpeak(next);
            if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
          }}
          aria-pressed={speak}
          className={`ml-auto flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
            speak ? 'border-turf/40 bg-turf/10 text-turf' : 'border-white/10 bg-white/[0.03] text-muted hover:text-ink'
          }`}
          title="Speak answers aloud"
        >
          {speak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">Read aloud</span>
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 scrollbar-thin" aria-live="polite">
        {turns.map((turn) => (
          <div key={turn.id} className={`flex gap-2 ${turn.role === 'user' ? 'justify-end' : ''}`}>
            {turn.role === 'ai' && (
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-turf/15 text-turf">
                <Bot className="h-4 w-4" />
              </span>
            )}
            <p
              className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                turn.role === 'user' ? 'rounded-tr-sm bg-turf/15 text-ink' : 'rounded-tl-sm bg-white/[0.05] text-ink/90'
              }`}
            >
              {turn.text}
            </p>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-turf [animation-delay:-0.2s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-turf [animation-delay:-0.1s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-turf" />
            Reading the match data…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-white/[0.06] p-3">
        <div className="mb-2 flex gap-1.5 overflow-x-auto scrollbar-thin">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => void ask(suggestion)}
              disabled={loading}
              className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-ink/80 transition hover:border-turf/40 hover:text-turf disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>
        {voiceError && <p className="mb-2 text-xs text-crimson">{voiceError}</p>}
        {listening && (
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-turf">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-turf" /> Listening… speak your question
          </p>
        )}
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input);
          }}
        >
          <label htmlFor="ask-input" className="sr-only">Ask a question about the match</label>
          <input
            id="ask-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={300}
            placeholder="Ask about runs, batters, bowlers, overs…"
            className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-obsidian/60 px-3 text-sm outline-none placeholder:text-muted/70 focus:border-turf/50"
          />
          <motion.button
            type="button"
            onClick={toggleMic}
            animate={listening ? { scale: [1, 1.12, 1], boxShadow: ['0 0 0 0 rgba(0,230,118,0.5)', '0 0 0 12px rgba(0,230,118,0)'] } : { scale: 1 }}
            transition={listening ? { duration: 1.1, repeat: Infinity } : { duration: 0.2 }}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition ${
              listening ? 'border-turf bg-turf text-obsidian' : 'border-white/10 bg-white/[0.04] text-ink hover:bg-white/[0.08]'
            } ${!voiceSupported ? 'opacity-60' : ''}`}
            aria-label={listening ? 'Stop voice input' : 'Ask by voice'}
            aria-pressed={listening}
            title={voiceSupported ? 'Ask by voice' : 'Voice input is not supported in this browser'}
          >
            <Mic className="h-4 w-4" />
          </motion.button>
          <button type="submit" disabled={loading || !input.trim()} className="btn-primary h-11 w-11 shrink-0 rounded-xl p-0" aria-label="Send question">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
