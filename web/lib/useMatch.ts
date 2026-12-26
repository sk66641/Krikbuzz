'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MATCH_ID, api, wsUrl } from './api';
import { reportConnection } from './connection';
import type {
  BallEvent,
  ChatMessage,
  ConnectionStatus,
  LeaderboardRow,
  Prediction,
  RealtimeMessage,
  ScorecardResponse,
} from './types';

const CACHE_KEY = 'kb:cache:demo:v2';
const NOTIFY_KEY = 'kb:notify:wickets';

interface CacheShape {
  balls: BallEvent[];
  scorecard: ScorecardResponse | null;
  chat: ChatMessage[];
  lastSeq: number;
  savedAt: string;
}

export interface Celebration {
  kind: 'four' | 'six' | 'wicket';
  ball: BallEvent;
  at: number;
}

export function useMatch(token: string | null) {
  const [scorecard, setScorecard] = useState<ScorecardResponse | null>(null);
  const [balls, setBalls] = useState<BallEvent[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [myPredictions, setMyPredictions] = useState<Prediction[]>([]);
  const [connection, setConnection] = useState<ConnectionStatus>('connecting');
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [predictionLock, setPredictionLock] = useState<{ innings: number; over: number; lockAt: string } | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [liveRegion, setLiveRegion] = useState('');
  const [catchingUp, setCatchingUp] = useState(true);

  const wsRef = useRef<WebSocket | null>(null);
  const lastSeqRef = useRef(0);
  const seenRef = useRef<Set<number>>(new Set());
  const notifyRef = useRef(false);
  const mountedRef = useRef(false);
  const retryRef = useRef(0);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const celebrationRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cacheRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const writeCache = useCallback((patch: Partial<CacheShape> = {}) => {
    if (typeof window === 'undefined') return;
    if (cacheRef.current) clearTimeout(cacheRef.current);
    cacheRef.current = setTimeout(() => {
      try {
        const previous = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as CacheShape | null;
        const payload: CacheShape = {
          balls: patch.balls ?? previous?.balls ?? [],
          scorecard: patch.scorecard ?? previous?.scorecard ?? null,
          chat: patch.chat ?? previous?.chat ?? [],
          lastSeq: patch.lastSeq ?? previous?.lastSeq ?? 0,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
      } catch {
        /* storage may be full */
      }
    }, 350);
  }, []);

  const refreshScorecard = useCallback(async () => {
    try {
      const data = await api<ScorecardResponse>(`/api/matches/${MATCH_ID}/scorecard`);
      if (!mountedRef.current) return;
      setScorecard(data);
      writeCache({ scorecard: data });
    } catch {
      if (mountedRef.current) setConnection((prev) => (prev === 'live' ? prev : 'offline'));
    }
  }, [writeCache]);

  const scheduleRefresh = useCallback(() => {
    if (refreshRef.current) clearTimeout(refreshRef.current);
    refreshRef.current = setTimeout(() => void refreshScorecard(), 800);
  }, [refreshScorecard]);

  const loadLeaderboard = useCallback(async () => {
    try {
      const res = await api<{ leaderboard: LeaderboardRow[] }>(`/api/matches/${MATCH_ID}/leaderboard`);
      if (mountedRef.current) setLeaderboard(res.leaderboard);
    } catch {
      /* offline: keep cached */
    }
  }, []);

  const loadPredictions = useCallback(async () => {
    if (!token) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await api<{ predictions: Prediction[] }>(`/api/matches/${MATCH_ID}/predictions`, {}, token);
      if (mountedRef.current) setMyPredictions(res.predictions);
    } catch {
      /* ignore */
    }
  }, [token]);

  const celebrate = useCallback((ball: BallEvent) => {
    const kind = ball.isWicket ? 'wicket' : ball.runs >= 6 ? 'six' : ball.runs >= 4 ? 'four' : null;
    if (!kind) return;
    setCelebration({ kind, ball, at: Date.now() });
    if (celebrationRef.current) clearTimeout(celebrationRef.current);
    celebrationRef.current = setTimeout(() => setCelebration(null), 3600);
    if (kind === 'wicket') {
      setLiveRegion(`Wicket! ${ball.batsman} is out ${ball.wicketType ?? ''}. ${ball.scoreboard.runs} for ${ball.scoreboard.wickets}.`);
      if (notifyRef.current && typeof window !== 'undefined' && 'Notification' in window) {
        const title = `WICKET! ${ball.batsman}`;
        const body = `${ball.wicketType ?? 'Out'} — ${ball.bowler} to ${ball.batsman}. ${ball.scoreboard.runs}/${ball.scoreboard.wickets} (${ball.scoreboard.overs})`;
        const show = (registration?: ServiceWorkerRegistration) => {
          if (registration) void registration.showNotification(title, { body, icon: '/icon.svg', tag: 'kb-wicket' });
          else new Notification(title, { body, icon: '/icon.svg' });
        };
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready.then((reg) => show(reg)).catch(() => show());
        } else {
          show();
        }
      }
    } else {
      setLiveRegion(`${ball.runs} runs! ${ball.batsman} off ${ball.bowler}. ${ball.scoreboard.runs} for ${ball.scoreboard.wickets}.`);
    }
  }, []);

  const handleBall = useCallback(
    (ball: BallEvent) => {
      if (seenRef.current.has(ball.seq)) return;
      seenRef.current.add(ball.seq);
      lastSeqRef.current = Math.max(lastSeqRef.current, ball.seq);
      setBalls((prev) => [...prev, ball].slice(-250));
      setScorecard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          match: {
            ...prev.match,
            lastSeq: Math.max(prev.match.lastSeq, ball.seq),
            runs: ball.scoreboard.runs,
            wickets: ball.scoreboard.wickets,
            overs: ball.scoreboard.overs,
            runRate: ball.scoreboard.runRate,
            score: `${ball.scoreboard.runs}/${ball.scoreboard.wickets}`,
            innings: ball.innings,
          },
        };
      });
      celebrate(ball);
      scheduleRefresh();
      setLiveRegion(
        ball.isWicket
          ? `Wicket! ${ball.batsman} out.`
          : `${ball.runs} run${ball.runs === 1 ? '' : 's'} to ${ball.batsman}.`,
      );
    },
    [celebrate, scheduleRefresh],
  );

  const connect = useCallback(() => {
    if (typeof window === 'undefined' || !mountedRef.current) return;
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
    }
    const since = seenRef.current.size > 0 ? lastSeqRef.current : 0;
    setCatchingUp(true);
    setConnection(navigator.onLine ? (since > 0 ? 'reconnecting' : 'connecting') : 'offline');
    const socket = new WebSocket(wsUrl(since));
    wsRef.current = socket;

    socket.onmessage = (event) => {
      let msg: RealtimeMessage;
      try {
        msg = JSON.parse(event.data as string) as RealtimeMessage;
      } catch {
        return;
      }
      switch (msg.type) {
        case 'ball':
          handleBall(msg as unknown as BallEvent);
          break;
        case 'commentary_update':
          setBalls((prev) =>
            prev.map((b) => (b.seq === msg.seq ? { ...b, commentary: String(msg.commentary ?? '') } : b)),
          );
          break;
        case 'chat':
          if (msg.message) setChat((prev) => (prev.some((c) => c.id === msg.message!.id) ? prev : [...prev, msg.message!].slice(-120)));
          break;
        case 'leaderboard_update':
          if (Array.isArray(msg.leaderboard)) setLeaderboard(msg.leaderboard);
          break;
        case 'innings_summary':
          void refreshScorecard();
          void loadLeaderboard();
          break;
        case 'prediction_locked':
          if (typeof msg.over === 'number' && typeof msg.innings === 'number' && msg.lockAt) {
            setPredictionLock({ innings: msg.innings, over: msg.over, lockAt: String(msg.lockAt) });
          }
          break;
        case 'replay_complete':
          lastSeqRef.current = Math.max(lastSeqRef.current, Number(msg.lastSeq ?? 0));
          setConnection('live');
          setCatchingUp(false);
          retryRef.current = 0;
          void refreshScorecard();
          break;
        case 'sim_state':
          void refreshScorecard();
          break;
        case 'match_reset':
          setBalls([]);
          seenRef.current.clear();
          void refreshScorecard();
          break;
        default:
          break;
      }
    };

    socket.onopen = () => {
      retryRef.current = 0;
    };

    socket.onerror = () => {
      socket.close();
    };

    socket.onclose = () => {
      if (!mountedRef.current) return;
      if (wsRef.current !== socket) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setConnection('offline');
        setCatchingUp(false);
        return;
      }
      setConnection('reconnecting');
      setCatchingUp(true);
      retryRef.current = Math.min(retryRef.current + 1, 5);
      const delay = Math.min(1000 * 2 ** (retryRef.current - 1), 8000);
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      reconnectRef.current = setTimeout(() => connect(), delay);
    };
  }, [handleBall, loadLeaderboard, refreshScorecard]);

  useEffect(() => {
    reportConnection(connection);
  }, [connection]);

  useEffect(() => {
    mountedRef.current = true;
    const readNotify = () => {
      notifyRef.current = localStorage.getItem(NOTIFY_KEY) === '1' && typeof Notification !== 'undefined' && Notification.permission === 'granted';
      setNotificationsEnabled(notifyRef.current);
    };
    readNotify();
    window.addEventListener('kb:notify-change', readNotify);

    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as CacheShape | null;
      if (cached) {
        if (Array.isArray(cached.balls)) {
          const recent = cached.balls.slice(-250);
          setBalls(recent);
          seenRef.current = new Set(recent.map((b) => b.seq));
          lastSeqRef.current = cached.lastSeq ?? (recent.at(-1)?.seq ?? 0);
        }
        if (cached.scorecard) setScorecard(cached.scorecard);
        if (cached.chat) setChat(cached.chat);
      }
    } catch {
      /* corrupt cache */
    }

    Promise.all([
      api<ScorecardResponse>(`/api/matches/${MATCH_ID}/scorecard`),
      api<{ messages: ChatMessage[] }>(`/api/matches/${MATCH_ID}/chat`),
      api<{ leaderboard: LeaderboardRow[] }>(`/api/matches/${MATCH_ID}/leaderboard`),
    ])
      .then(([sc, chatRes, board]) => {
        if (!mountedRef.current) return;
        setScorecard(sc);
        setChat(chatRes.messages);
        setLeaderboard(board.leaderboard);
        writeCache({ scorecard: sc, chat: chatRes.messages, balls: sc.match.lastSeq > 0 ? undefined : [] });
      })
      .catch(() => {
        if (mountedRef.current && !navigator.onLine) setConnection('offline');
      })
      .finally(() => {
        if (mountedRef.current) connect();
      });

    const onOnline = () => {
      void refreshScorecard();
      connect();
    };
    const onOffline = () => setConnection('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') void loadLeaderboard();
    }, 10000);

    return () => {
      mountedRef.current = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('kb:notify-change', readNotify);
      clearInterval(poll);
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      if (refreshRef.current) clearTimeout(refreshRef.current);
      if (celebrationRef.current) clearTimeout(celebrationRef.current);
      if (cacheRef.current) clearTimeout(cacheRef.current);
      const socket = wsRef.current;
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (token) void loadPredictions();
    else setMyPredictions([]);
  }, [token, loadPredictions]);

  useEffect(() => {
    writeCache({ balls, lastSeq: lastSeqRef.current, chat });
  }, [balls, chat, writeCache]);

  const toggleNotifications = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    if (Notification.permission === 'granted') {
      const next = !notifyRef.current;
      notifyRef.current = next;
      localStorage.setItem(NOTIFY_KEY, next ? '1' : '0');
      setNotificationsEnabled(next);
      return next;
    }
    const permission = await Notification.requestPermission();
    const granted = permission === 'granted';
    notifyRef.current = granted;
    localStorage.setItem(NOTIFY_KEY, granted ? '1' : '0');
    setNotificationsEnabled(granted);
    return granted;
  }, []);

  const sendChat = useCallback(
    async (text: string) => {
      if (!token) throw new Error('Sign in to join the chat');
      const res = await api<{ message: ChatMessage }>(
        `/api/matches/${MATCH_ID}/chat`,
        { method: 'POST', body: JSON.stringify({ text }) },
        token,
      );
      setChat((prev) => (prev.some((c) => c.id === res.message.id) ? prev : [...prev, res.message]));
      return res.message;
    },
    [token],
  );

  const predict = useCallback(
    async (bucket: string, innings: number, over: number) => {
      if (!token) throw new Error('Sign in to predict');
      const res = await api<{ prediction: Prediction }>(
        `/api/matches/${MATCH_ID}/predictions`,
        { method: 'POST', body: JSON.stringify({ innings, over, bucket }) },
        token,
      );
      await loadPredictions();
      return res.prediction;
    },
    [token, loadPredictions],
  );

  const ask = useCallback(async (question: string) => {
    const res = await api<{ answer: string }>(`/api/matches/${MATCH_ID}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    });
    return res.answer;
  }, []);

  const admin = useCallback(
    async (payload: Record<string, unknown>) => {
      if (!token) throw new Error('Admin token missing');
      await api(`/api/matches/${MATCH_ID}/simulate`, { method: 'POST', body: JSON.stringify(payload) }, token);
      await refreshScorecard();
      void loadLeaderboard();
    },
    [token, refreshScorecard, loadLeaderboard],
  );

  return {
    matchId: MATCH_ID,
    scorecard,
    balls,
    chat,
    leaderboard,
    myPredictions,
    connection,
    catchingUp,
    celebration,
    predictionLock,
    notificationsEnabled,
    liveRegion,
    toggleNotifications,
    sendChat,
    predict,
    ask,
    admin,
    refresh: refreshScorecard,
    loadLeaderboard,
    loadPredictions,
  };
}
