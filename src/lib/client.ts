'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    method, cache: 'no-store', headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('auth/') && !path.startsWith('invite/')) {
      window.location.href = `/login?reason=${data.code === 'session_ended' ? 'other-device' : 'signed-out'}`;
    }
    throw new ApiError(data.error || 'Request failed.', res.status, data.code);
  }
  return data as T;
}

/** Loads data and refreshes it every `ms` milliseconds (and when the tab becomes visible again). */
export function usePoll<T = any>(path: string, ms = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const alive = useRef(true);
  const reload = useCallback(async () => {
    try { const d = await api<T>(path); if (alive.current) { setData(d); setError(''); } }
    catch (e) { if (alive.current) setError((e as Error).message); }
  }, [path]);
  useEffect(() => {
    alive.current = true;
    reload();
    const t = ms ? setInterval(() => { if (!document.hidden) reload(); }, ms) : null;
    const vis = () => { if (!document.hidden) reload(); };
    document.addEventListener('visibilitychange', vis);
    return () => { alive.current = false; if (t) clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [reload, ms]);
  return { data, error, reload };
}
