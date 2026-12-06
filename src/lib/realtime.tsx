'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { api, API_BASE_URL } from './api';
import { useAuth } from './auth';

export interface RealtimeBusEvent {
  type: string;
  id?: string;
  kind?: string;
  title?: string;
  href?: string;
  balance?: number;
  delta?: number;
  [key: string]: unknown;
}

interface RealtimeContextValue {
  connected: boolean;
}

const RealtimeContext = createContext<RealtimeContextValue>({ connected: false });

declare global {
  interface Window {
    __jdqWsConnected?: boolean;
  }
}

function resolveRealtimeWsUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const explicit = process.env.NEXT_PUBLIC_WS_URL?.trim();
  if (explicit) return explicit;
  if (/^https?:\/\//i.test(API_BASE_URL)) {
    const parsed = new URL(API_BASE_URL);
    const proto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    const basePath = parsed.pathname.replace(/\/$/, '');
    return `${proto}//${parsed.host}${basePath}/realtime`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/api/v1/realtime`;
}

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuth();
  const [connected, setConnected] = useState(false);
  const userId = user?.id ?? null;
  const retryDelayRef = useRef(2_000);

  useEffect(() => {
    if (!userId || !token || typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      if (typeof window !== 'undefined') window.__jdqWsConnected = false;
      return;
    }

    let closedByEffect = false;
    let socket: WebSocket | null = null;
    let pingTimer: number | null = null;
    let reconnectTimer: number | null = null;

    const cleanupTimers = () => {
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const scheduleReconnect = () => {
      if (closedByEffect) return;
      const delay = retryDelayRef.current;
      retryDelayRef.current = Math.min(delay * 2, 30_000);
      reconnectTimer = window.setTimeout(() => {
        if (!closedByEffect && document.visibilityState === 'visible') {
          void connect();
        }
      }, delay);
    };

    const connect = async () => {
      if (closedByEffect) return;
      const wsUrl = resolveRealtimeWsUrl();
      if (!wsUrl) return;

      let ticket: string;
      try {
        const res = await api.post<{ success?: boolean; data?: { ticket?: string } }>('/auth/ws-ticket');
        if (!res.data?.success || !res.data.data?.ticket) {
          scheduleReconnect();
          return;
        }
        ticket = res.data.data.ticket;
      } catch {
        scheduleReconnect();
        return;
      }

      if (closedByEffect) return;

      try {
        socket = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        if (closedByEffect || !socket) return;
        socket.send(JSON.stringify({ type: 'auth', ticket }));
      };

      socket.onmessage = (event) => {
        if (closedByEffect) return;
        let payload: RealtimeBusEvent;
        try {
          payload = JSON.parse(String(event.data)) as RealtimeBusEvent;
        } catch {
          return;
        }
        if (payload.type === 'ready') {
          retryDelayRef.current = 2_000;
          window.__jdqWsConnected = true;
          setConnected(true);
          cleanupTimers();
          pingTimer = window.setInterval(() => {
            if (socket?.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'ping' }));
            }
          }, 25_000);
          return;
        }
        if (payload.type === 'pong') return;
        window.dispatchEvent(new CustomEvent<RealtimeBusEvent>('jdq:realtime-event', { detail: payload }));
      };

      socket.onclose = () => {
        cleanupTimers();
        window.__jdqWsConnected = false;
        setConnected(false);
        if (!closedByEffect) scheduleReconnect();
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        !closedByEffect &&
        (!socket || socket.readyState === WebSocket.CLOSED)
      ) {
        retryDelayRef.current = 2_000;
        void connect();
      }
    };

    void connect();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      closedByEffect = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      cleanupTimers();
      window.__jdqWsConnected = false;
      setConnected(false);
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close();
      }
    };
  }, [userId, token]);

  return <RealtimeContext.Provider value={{ connected }}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeContextValue {
  return useContext(RealtimeContext);
}
