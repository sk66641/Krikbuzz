'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'fan' | 'admin';
}

interface AuthResponse {
  token: string;
  user: AuthUser;
}

const TOKEN_KEY = 'kb:token';
const USER_KEY = 'kb:user';
export const AUTH_EVENT = 'kb:auth-change';

function readUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function useAuth() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY);
    const savedUser = readUser();
    if (savedUser) setUser(savedUser);
    if (!savedToken) {
      setReady(true);
      return;
    }
    setToken(savedToken);
    api<{ user: AuthUser }>('/api/auth/me', {}, savedToken)
      .then((res) => persist(res.user, savedToken))
      .catch(() => logout())
      .finally(() => setReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep every useAuth() instance in sync (shell header, pages, modals).
  useEffect(() => {
    const sync = () => {
      const nextToken = localStorage.getItem(TOKEN_KEY);
      setToken(nextToken);
      setUser(readUser());
    };
    window.addEventListener(AUTH_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(AUTH_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  function persist(nextUser: AuthUser, nextToken: string) {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    window.dispatchEvent(new Event(AUTH_EVENT));
  }

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    persist(res.user, res.token);
    return res.user;
  }, []);

  const signup = useCallback(async (email: string, password: string, name: string) => {
    const res = await api<AuthResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    });
    persist(res.user, res.token);
    return res.user;
  }, []);

  /** Google Identity Services credential -> same { token, user } JWT contract. */
  const googleLogin = useCallback(async (credential: string) => {
    const res = await api<AuthResponse>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    });
    persist(res.user, res.token);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    window.dispatchEvent(new Event(AUTH_EVENT));
  }, []);

  return { token, user, ready, login, signup, googleLogin, logout };
}
