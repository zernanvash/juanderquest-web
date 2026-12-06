'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Settings, Store, Users, Zap } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { useRequireAuth } from '@/lib/auth';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type DurableNotification,
} from '@/lib/notifications-api';

export default function NotificationsPage() {
  const { isReady } = useRequireAuth();
  const [items, setItems] = useState<DurableNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setError('');
      const list = await getNotifications();
      setItems(list);
    } catch {
      setError('Could not load notifications right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isReady) return;
    void load();
    const onRealtime = (e: Event) => {
      const detail = (e as CustomEvent<{ type?: string }>).detail;
      if (detail?.type === 'notification') {
        void load();
      }
    };
    window.addEventListener('jdq:realtime-event', onRealtime);
    return () => window.removeEventListener('jdq:realtime-event', onRealtime);
  }, [isReady, load]);

  const unreadCount = items.filter((item) => !item.read).length;

  const handleMarkAll = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await markAllNotificationsRead();
    } catch {
      void load();
    }
  };

  const handleItemClick = (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    void markNotificationRead(id).catch(() => {});
  };

  return (
    <Navigation>
      <div className="max-w-3xl mx-auto space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-[var(--color-brand-brown)] tracking-tight flex items-center gap-2">
              <Bell className="w-5 h-5 text-[var(--color-brand-primary)]" />
              <span>Notifications</span>
              {unreadCount > 0 && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#E76F51]/15 text-[#E76F51]">
                  {unreadCount} unread
                </span>
              )}
            </h1>
            <p className="text-xs text-[var(--color-text-muted)] mt-1">
              Real-time updates on quests, cheers, comments, followers, and rewards.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-white text-xs font-bold text-[var(--color-brand-primary)] hover:bg-[var(--color-bg-subtle)] transition-colors cursor-pointer"
              >
                <CheckCheck className="w-4 h-4" />
                <span>Mark all read</span>
              </button>
            )}
            <Link
              href="/settings/notifications"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-[var(--color-border-default)] bg-white text-xs font-bold text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] transition-colors"
            >
              <Settings className="w-4 h-4" />
              <span>Preferences</span>
            </Link>
          </div>
        </header>

        {error && (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800">
            {error}
          </div>
        )}

        <section className="theme-card divide-y divide-[var(--color-border-subtle)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--color-text-muted)]">Loading notifications…</div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Bell className="w-8 h-8 mx-auto text-stone-300" />
              <p className="text-sm font-bold text-[var(--color-brand-brown)]">All caught up</p>
              <p className="text-xs text-[var(--color-text-muted)]">
                Explore destinations, join quests, or follow fellow travelers to see live updates here.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <Link
                key={item.id}
                href={item.href || '/dashboard'}
                onClick={() => handleItemClick(item.id)}
                className={`flex items-start gap-3 p-4 transition-colors ${
                  item.read ? 'hover:bg-[var(--color-bg-subtle)]/70' : 'bg-emerald-50/45 hover:bg-emerald-50/80'
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-[var(--color-brand-primary)]/10 text-[var(--color-brand-primary)] flex items-center justify-center shrink-0 mt-0.5">
                  {item.kind === 'sponsorship' ? (
                    <Store className="w-4 h-4" />
                  ) : item.kind === 'cheer' ||
                    item.kind === 'comment' ||
                    item.kind === 'follow' ||
                    item.kind === 'overtaken' ||
                    item.kind === 'weekly_champion' ? (
                    <Users className="w-4 h-4 text-sky-700" />
                  ) : (
                    <Zap className="w-4 h-4 text-amber-600" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[var(--color-brand-brown)] truncate">{item.title}</span>
                    {!item.read && <span className="w-2.5 h-2.5 rounded-full bg-[#E76F51] shrink-0" />}
                  </div>
                  <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 leading-relaxed">{item.message}</p>
                  <span className="text-[11px] text-[var(--color-text-muted)] block mt-1">
                    {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
                      new Date(item.created_at),
                    )}
                  </span>
                </div>
              </Link>
            ))
          )}
        </section>
      </div>
    </Navigation>
  );
}
