'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Circle,
  Edit3,
  ExternalLink,
  HandCoins,
  Loader2,
  PauseCircle,
  PlayCircle,
  Plus,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { Navigation } from '@/components/Navigation';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { categoryLabel } from '@/lib/category-label';
import { formatPoints } from '@/lib/copy';

export interface AuthoredQuestItem {
  id: string;
  title: string;
  status: 'draft' | 'published' | 'paused' | 'archived';
  category: string;
  reward_points: number;
  step_count: number;
  updated_at: string;
  spot: { id: string; slug: string; name: string } | null;
}

type StatusTab = 'draft' | 'published' | 'paused';

function publishChecklistFor(quest: AuthoredQuestItem) {
  return [
    { key: 'title', label: 'Quest title set', met: quest.title.trim().length >= 3 },
    { key: 'steps', label: 'At least 1 quest step added', met: quest.step_count >= 1 },
    { key: 'spot', label: 'Linked to a destination spot', met: Boolean(quest.spot) },
  ];
}

export default function MyQuestsPage() {
  const { isReady } = useRequireAuth();
  const [quests, setQuests] = useState<AuthoredQuestItem[]>([]);
  const [activeTab, setActiveTab] = useState<StatusTab>('draft');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadQuests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data?: { quests?: AuthoredQuestItem[] } }>('/me/quests');
      const list = res.data?.data?.quests ?? [];
      setQuests(list);
      // If user has no drafts but has published quests, default to published on first load
      if (list.length > 0 && !list.some((q) => q.status === 'draft') && list.some((q) => q.status === 'published')) {
        setActiveTab((prev) => (prev === 'draft' ? 'published' : prev));
      }
    } catch {
      setError('Could not load your authored quests. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isReady) void loadQuests();
  }, [isReady, loadQuests]);

  const counts = useMemo(
    () => ({
      draft: quests.filter((q) => q.status === 'draft').length,
      published: quests.filter((q) => q.status === 'published').length,
      paused: quests.filter((q) => q.status === 'paused').length,
    }),
    [quests]
  );

  const visible = useMemo(() => quests.filter((q) => q.status === activeTab), [quests, activeTab]);

  const handleStatusChange = async (quest: AuthoredQuestItem, nextStatus: 'published' | 'paused') => {
    setBusyId(quest.id);
    setError(null);
    setNotice(null);
    try {
      await api.patch(`/quests/${encodeURIComponent(quest.id)}/status`, { status: nextStatus });
      setNotice(
        nextStatus === 'published'
          ? `"${quest.title}" is now published.`
          : `"${quest.title}" has been paused.`
      );
      await loadQuests();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { code?: string; message?: string } } } };
      const code = apiErr?.response?.data?.error?.code;
      const msg = apiErr?.response?.data?.error?.message;
      if (code === 'FUNDING_PLAN_REQUIRED') {
        setError('Fund this Eco-Quest before publishing it. Open the Funding button on the quest card.');
      } else {
        setError(msg || 'Could not update quest status.');
      }
    } finally {
      setBusyId(null);
    }
  };

  if (!isReady) return null;

  return (
    <Navigation>
      <ErrorBoundary fallbackTitle="Unable to display My Quests">
        <div className="mx-auto w-full max-w-5xl space-y-6">
          <header className="flex flex-col gap-4 rounded-2xl border border-[var(--color-border-default)] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7 shadow-xs">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-brand-primary)]/10 px-3 py-1 text-xs font-bold text-[var(--color-brand-primary)]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Quest Studio</span>
              </div>
              <h1 className="text-2xl font-black text-[var(--color-brand-brown)] sm:text-3xl">My Quests</h1>
              <p className="text-xs text-[var(--color-text-secondary)] sm:text-sm">
                Manage your draft, published, and paused quests, check publish readiness, and print venue QR placards.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-brand-primary)] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[var(--color-brand-primary-hover)] transition"
              >
                <Plus className="h-4 w-4" />
                <span>Create from a Spot</span>
              </Link>
              <Link
                href="/quests"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border-default)] bg-white px-4 py-2.5 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-stone-50 transition"
              >
                <span>Browse All Quests</span>
              </Link>
            </div>
          </header>

          <div className="flex flex-wrap gap-2 border-b border-[var(--color-border-default)] pb-2" role="tablist" aria-label="Authored quest status tabs">
            {(
              [
                { id: 'draft', label: 'Drafts', count: counts.draft },
                { id: 'published', label: 'Published', count: counts.published },
                { id: 'paused', label: 'Paused', count: counts.paused },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[var(--color-brand-primary)] text-white shadow-xs'
                    : 'bg-white border border-[var(--color-border-default)] text-[var(--color-brand-brown)] hover:bg-stone-50'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                    activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
              {notice}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--color-text-muted)]" aria-busy="true">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading your quests…</span>
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--color-border-default)] bg-white p-10 text-center space-y-3">
              <p className="text-sm font-bold text-[var(--color-brand-brown)]">
                No {activeTab} quests yet.
              </p>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Open any destination spot you authored to build a new multi-step quest.
              </p>
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-brand-primary)] px-4 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Explore Spots</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {visible.map((quest) => {
                const checklist = publishChecklistFor(quest);
                const readyToPublish = checklist.every((item) => item.met);
                const isBusy = busyId === quest.id;

                return (
                  <article
                    key={quest.id}
                    className="rounded-2xl border border-[var(--color-border-default)] bg-white p-5 shadow-xs space-y-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-700">
                            {quest.status}
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                            {categoryLabel(quest.category)}
                          </span>
                          <span className="text-[11px] font-bold text-[var(--color-brand-accent-dark)]">
                            {formatPoints(quest.reward_points)}
                          </span>
                          <span className="text-[11px] text-[var(--color-text-muted)]">
                            {quest.step_count} {quest.step_count === 1 ? 'step' : 'steps'}
                          </span>
                        </div>
                        <h2 className="text-base font-black text-[var(--color-brand-brown)]">{quest.title}</h2>
                        {quest.spot && (
                          <p className="text-xs text-[var(--color-text-secondary)]">
                            Destination:{' '}
                            <Link href={`/spots/${quest.spot.slug}`} className="font-bold text-[var(--color-brand-primary)] hover:underline">
                              {quest.spot.name}
                            </Link>
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/quests/${encodeURIComponent(quest.id)}/edit`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border-default)] bg-white px-3 py-2 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-stone-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </Link>
                        <Link
                          href={`/quests/${encodeURIComponent(quest.id)}/qr-sheet`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border-default)] bg-white px-3 py-2 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-stone-50"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          <span>QR Sheet</span>
                        </Link>
                        <Link
                          href={`/funding?quest_id=${encodeURIComponent(quest.id)}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border-default)] bg-white px-3 py-2 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-stone-50"
                        >
                          <HandCoins className="h-3.5 w-3.5" />
                          <span>Funding</span>
                        </Link>
                        <Link
                          href={`/quests/${encodeURIComponent(quest.id)}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border-default)] bg-white px-3 py-2 text-xs font-bold text-[var(--color-brand-primary)] hover:bg-emerald-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>View</span>
                        </Link>

                        {quest.status === 'draft' && (
                          <button
                            type="button"
                            disabled={isBusy || !readyToPublish}
                            onClick={() => void handleStatusChange(quest, 'published')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[var(--color-brand-primary-hover)] disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlayCircle className="h-3.5 w-3.5" />}
                            <span>Publish</span>
                          </button>
                        )}
                        {quest.status === 'published' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(quest, 'paused')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-extrabold text-amber-900 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PauseCircle className="h-3.5 w-3.5" />}
                            <span>Pause</span>
                          </button>
                        )}
                        {quest.status === 'paused' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(quest, 'published')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[var(--color-brand-primary-hover)] disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlayCircle className="h-3.5 w-3.5" />}
                            <span>Resume</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {quest.status === 'draft' && (
                      <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-3.5">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-600 mb-2">
                          Publish Readiness Checklist
                        </p>
                        <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {checklist.map((item) => (
                            <li key={item.key} className="flex items-center gap-1.5 text-xs text-stone-700">
                              {item.met ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                              ) : (
                                <Circle className="h-4 w-4 text-stone-400 shrink-0" />
                              )}
                              <span>{item.label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </ErrorBoundary>
    </Navigation>
  );
}
