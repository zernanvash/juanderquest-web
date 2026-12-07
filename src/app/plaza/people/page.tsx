'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, Search, UserCheck, UserPlus, Users, X } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { followUser, unfollowUser } from '@/lib/plaza-api';
import { CosmeticAvatar } from '@/components/cosmetics/CosmeticAvatar';

interface PersonRow {
  id: string;
  display_name: string;
  handle?: string | null;
  avatar_url?: string | null;
  home_municipality?: string | null;
  scout_reputation?: number;
  is_following?: boolean;
  reason?: string | null;
}

type PeopleTab = 'suggestions' | 'search' | 'following' | 'followers';

function normalizePerson(raw: any): PersonRow {
  return {
    id: String(raw.id ?? raw.user_id ?? ''),
    display_name: String(raw.display_name ?? raw.displayName ?? 'Traveler'),
    handle: raw.handle ?? null,
    avatar_url: raw.avatar_url ?? raw.avatarUrl ?? null,
    home_municipality: raw.home_municipality ?? raw.home_town ?? null,
    scout_reputation: typeof raw.scout_reputation === 'number' ? raw.scout_reputation : undefined,
    is_following: Boolean(raw.is_following ?? raw.following ?? false),
    reason: raw.reason ?? raw.reason_label ?? null,
  };
}

export default function PlazaPeoplePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<PeopleTab>('suggestions');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<PersonRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [followMap, setFollowMap] = useState<Record<string, boolean>>({});
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  const seedFollowMap = useCallback((rows: PersonRow[], defaultFollowing?: boolean) => {
    setFollowMap((prev) => {
      const next = { ...prev };
      for (const r of rows) {
        if (next[r.id] === undefined) {
          next[r.id] = defaultFollowing ?? Boolean(r.is_following);
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError('');
      try {
        if (tab === 'suggestions') {
          if (!user) {
            if (active) { setItems([]); setLoading(false); }
            return;
          }
          const res = await api.get('/users/suggestions', { params: { limit: 20 }, signal: controller.signal });
          const raw = res.data?.data;
          const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
          const normalized = list.map(normalizePerson).filter((p: PersonRow) => p.id);
          if (active) {
            setItems(normalized);
            seedFollowMap(normalized);
          }
        } else if (tab === 'search') {
          const q = query.trim();
          const res = await api.get('/users', {
            params: q ? { q, limit: 20 } : { limit: 20 },
            signal: controller.signal,
          });
          const raw = res.data?.data;
          const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
          const normalized = list.map(normalizePerson).filter((p: PersonRow) => p.id && p.id !== user?.id);
          if (active) {
            setItems(normalized);
            seedFollowMap(normalized);
          }
        } else if (tab === 'following') {
          if (!user) {
            if (active) { setItems([]); setLoading(false); }
            return;
          }
          const res = await api.get(`/users/${encodeURIComponent(user.id)}/following`, {
            params: { limit: 50 },
            signal: controller.signal,
          });
          const raw = res.data?.data;
          const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
          const normalized = list.map(normalizePerson).filter((p: PersonRow) => p.id);
          if (active) {
            setItems(normalized);
            seedFollowMap(normalized, true);
          }
        } else if (tab === 'followers') {
          if (!user) {
            if (active) { setItems([]); setLoading(false); }
            return;
          }
          const res = await api.get(`/users/${encodeURIComponent(user.id)}/followers`, {
            params: { limit: 50 },
            signal: controller.signal,
          });
          const raw = res.data?.data;
          const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
          const normalized = list.map(normalizePerson).filter((p: PersonRow) => p.id);
          if (active) {
            setItems(normalized);
            seedFollowMap(normalized);
          }
        }
      } catch {
        if (active && !controller.signal.aborted) {
          setError('Could not load explorers right now.');
          setItems([]);
        }
      } finally {
        if (active && !controller.signal.aborted) setLoading(false);
      }
    }

    const timer = tab === 'search' ? window.setTimeout(() => void load(), 200) : window.setTimeout(() => void load(), 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [tab, query, user, seedFollowMap]);

  const handleToggleFollow = async (targetId: string) => {
    if (!user || busyIds[targetId]) return;
    const currentlyFollowing = Boolean(followMap[targetId]);
    const nextFollowing = !currentlyFollowing;
    setFollowMap((prev) => ({ ...prev, [targetId]: nextFollowing }));
    setBusyIds((prev) => ({ ...prev, [targetId]: true }));
    try {
      if (nextFollowing) await followUser(targetId);
      else await unfollowUser(targetId);
    } catch {
      setFollowMap((prev) => ({ ...prev, [targetId]: currentlyFollowing }));
    } finally {
      setBusyIds((prev) => ({ ...prev, [targetId]: false }));
    }
  };

  const handleDismiss = async (targetId: string) => {
    if (!user) return;
    setItems((prev) => prev.filter((p) => p.id !== targetId));
    try {
      await api.post(`/users/suggestions/${encodeURIComponent(targetId)}/dismiss`, {});
    } catch {
      // Keep dismissed locally even if network hiccups
    }
  };

  return (
    <Navigation>
      <div className="mx-auto max-w-4xl space-y-5 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/plaza"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DFD5] bg-white px-3 py-2 text-xs font-bold text-[#582F0E] hover:bg-[#FAF9F5]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Plaza</span>
            </Link>
            <div>
              <h1 className="text-xl font-black text-[#2C221E] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#2D6A4F]" />
                <span>People Discovery</span>
              </h1>
              <p className="text-xs text-[var(--color-text-muted)]">
                Find fellow Pangasinan scouts, manage follows, and grow your trail circle.
              </p>
            </div>
          </div>
        </div>

        {/* 4 Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#E3DFD5] bg-white p-1.5" role="tablist">
          {(
            [
              { id: 'suggestions', label: 'Suggestions' },
              { id: 'search', label: 'Search' },
              { id: 'following', label: 'Following' },
              { id: 'followers', label: 'Followers' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                tab === t.id
                  ? 'bg-[#2D6A4F] text-white'
                  : 'text-[#582F0E] hover:bg-[#FAF9F5]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'search' && (
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search explorers by name or @handle…"
              aria-label="Search explorers"
              className="w-full rounded-2xl border border-[#E3DFD5] bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[#2D6A4F]"
            />
          </div>
        )}

        {!user && tab !== 'search' ? (
          <div className="rounded-3xl border border-[#E3DFD5] bg-white p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#582F0E]">Sign in to see personalized suggestions and your follow lists.</p>
            <Link
              href="/login?redirect=/plaza/people"
              className="inline-flex rounded-xl bg-[#2D6A4F] px-5 py-2.5 text-xs font-bold text-white"
            >
              Sign In
            </Link>
          </div>
        ) : loading ? (
          <div className="rounded-3xl border border-[#E3DFD5] bg-white p-10 text-center text-xs font-bold text-[var(--color-text-muted)] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
            <span>Loading explorers…</span>
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-red-200 bg-white p-8 text-center text-xs font-bold text-red-700">
            {error}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-[#E3DFD5] bg-white p-10 text-center space-y-1">
            <p className="text-sm font-bold text-[#582F0E]">No explorers found here yet</p>
            <p className="text-xs text-[var(--color-text-muted)]">
              {tab === 'search' ? 'Try another name or @handle.' : 'Explore quests and Plaza to meet other travelers.'}
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5" aria-label="Explorers list">
            {items.map((person) => {
              const isFollowing = Boolean(followMap[person.id]);
              const profileHref = person.handle
                ? `/profile/${encodeURIComponent(person.handle.replace(/^@/, ''))}`
                : `/users/${encodeURIComponent(person.id)}`;
              return (
                <li
                  key={person.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3DFD5] bg-white p-4 shadow-2xs"
                >
                  <Link href={profileHref} className="flex items-center gap-3 min-w-0 flex-1 group">
                    <CosmeticAvatar src={person.avatar_url} name={person.display_name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-black text-[#2C221E] group-hover:text-[#2D6A4F] truncate">
                        {person.display_name}
                      </p>
                      <p className="text-xs text-[var(--color-text-muted)] truncate">
                        {[
                          person.handle ? `@${person.handle.replace(/^@/, '')}` : null,
                          person.home_municipality,
                          person.reason,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Traveler'}
                      </p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 shrink-0">
                    {user && person.id !== user.id && (
                      <button
                        type="button"
                        disabled={Boolean(busyIds[person.id])}
                        onClick={() => void handleToggleFollow(person.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                          isFollowing
                            ? 'border border-[#E3DFD5] bg-[#FAF9F5] text-[#582F0E] hover:bg-red-50 hover:text-red-700'
                            : 'bg-[#2D6A4F] text-white hover:bg-[#1B4332]'
                        }`}
                      >
                        {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                        <span>{isFollowing ? 'Following' : 'Follow'}</span>
                      </button>
                    )}
                    {tab === 'suggestions' && user && (
                      <button
                        type="button"
                        onClick={() => void handleDismiss(person.id)}
                        aria-label={`Dismiss ${person.display_name}`}
                        className="p-2 rounded-xl border border-[#E3DFD5] text-stone-400 hover:text-stone-700 hover:bg-[#FAF9F5] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Navigation>
  );
}
