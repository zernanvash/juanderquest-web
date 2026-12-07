'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Medal, Smartphone, Trophy } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { api } from '@/lib/api';

export const LARO_GAMES = [
  { id: 'tumbang_preso', label: 'Tumbang Preso', unit: 'pts', lowerIsBetter: false },
  { id: 'shooting_hoop', label: 'Shooting Hoop', unit: 'pts', lowerIsBetter: false },
  { id: 'pana', label: 'Pana', unit: 'pts', lowerIsBetter: false },
  { id: 'pabitin_palayok', label: 'Pabitin Palayok', unit: 'ms', lowerIsBetter: true },
  { id: 'sipa', label: 'Sipa', unit: 'pts', lowerIsBetter: false },
] as const;

export type LaroGameId = (typeof LARO_GAMES)[number]['id'];

interface LaroEntry {
  rank: number;
  user_id: string;
  display_name: string;
  handle?: string | null;
  score: number;
  is_self?: boolean;
}

interface LaroBoard {
  entries: LaroEntry[];
  me?: LaroEntry | null;
  lower_is_better?: boolean;
}

export default function LaroLeaderboardsPage() {
  const [game, setGame] = useState<LaroGameId>('tumbang_preso');
  const [board, setBoard] = useState<LaroBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get('/ar-games/leaderboard', { params: { scope: 'week', game, limit: 20 } })
      .then((res) => {
        if (!active) return;
        const data = res.data?.data ?? {};
        setBoard({
          entries: Array.isArray(data.entries) ? data.entries : [],
          me: data.me ?? null,
          lower_is_better: Boolean(data.lower_is_better),
        });
      })
      .catch(() => {
        if (active) {
          setError('Could not load this week’s Laro leaderboard.');
          setBoard(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [game]);

  const activeMeta = LARO_GAMES.find((g) => g.id === game)!;
  const formatScore = (score: number) =>
    activeMeta.lowerIsBetter || board?.lower_is_better
      ? `${(score / 1000).toFixed(2)}s`
      : `${score.toLocaleString()} ${activeMeta.unit}`;

  return (
    <Navigation>
      <div className="mx-auto max-w-4xl space-y-6 pb-12">
        <header className="rounded-3xl border border-[#E3DFD5] bg-gradient-to-r from-[#582F0E] via-[#7C3F13] to-[#2D6A4F] p-6 text-white shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                <span>Laro ng Lahi · Weekly Boards</span>
              </p>
              <h1 className="text-2xl font-black tracking-tight">AR Mini-Game Standings</h1>
              <p className="text-xs text-amber-100/90">
                Top weekly scores from verified AR quest mini-games across the Philippines.
              </p>
            </div>
            <Link
              href="/download"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2.5 text-xs font-black text-[#1B4332] transition self-start sm:self-auto"
            >
              <Smartphone className="w-4 h-4" />
              <span>Play in AR on Android</span>
            </Link>
          </div>
        </header>

        {/* 5-Game Selector */}
        <div
          className="flex flex-nowrap overflow-x-auto scrollbar-none md:flex-wrap gap-1.5"
          role="tablist"
          aria-label="Laro ng Lahi games"
        >
          {LARO_GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={game === g.id}
              onClick={() => setGame(g.id)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition cursor-pointer ${
                game === g.id
                  ? 'bg-[#2D6A4F] text-white border-[#2D6A4F]'
                  : 'bg-white text-[#582F0E] border-[#E3DFD5] hover:bg-[#FAF9F5]'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        {board?.me && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Medal className="w-5 h-5 text-[#2D6A4F]" />
              <div>
                <p className="text-xs font-black text-[#1B4332]">Your Weekly Rank: #{board.me.rank}</p>
                <p className="text-xs text-[#2D6A4F]">{activeMeta.label}</p>
              </div>
            </div>
            <span className="text-sm font-black font-mono text-[#1B4332]">{formatScore(board.me.score)}</span>
          </div>
        )}

        {loading ? (
          <div className="rounded-3xl border border-[#E3DFD5] bg-white p-10 text-center text-xs font-bold text-[var(--color-text-muted)] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
            <span>Loading {activeMeta.label} board…</span>
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-red-200 bg-white p-8 text-center text-xs font-bold text-red-700">
            {error}
          </div>
        ) : !board || board.entries.length === 0 ? (
          <div className="rounded-3xl border border-[#E3DFD5] bg-white p-10 text-center space-y-2">
            <Trophy className="w-8 h-8 mx-auto text-stone-300" />
            <p className="text-sm font-bold text-[#582F0E]">No scores recorded for {activeMeta.label} this week yet</p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Complete an AR mini-game checkpoint on mobile to claim #1 on this week’s board.
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-[#EFECE6] rounded-3xl border border-[#E3DFD5] bg-white overflow-hidden shadow-2xs">
            {board.entries.map((entry) => {
              const profileHref = entry.handle
                ? `/profile/${encodeURIComponent(entry.handle.replace(/^@/, ''))}`
                : `/users/${encodeURIComponent(entry.user_id)}`;
              return (
                <li
                  key={`${entry.user_id}-${entry.rank}`}
                  className={`flex items-center justify-between gap-3 px-5 py-3.5 ${
                    entry.is_self ? 'bg-emerald-50/50' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                        entry.rank === 1
                          ? 'bg-amber-400 text-[#582F0E]'
                          : entry.rank === 2
                            ? 'bg-stone-200 text-stone-800'
                            : entry.rank === 3
                              ? 'bg-amber-700/20 text-[#582F0E]'
                              : 'bg-[#FAF9F5] text-[var(--color-text-muted)]'
                      }`}
                    >
                      {entry.rank}
                    </span>
                    <Link href={profileHref} className="min-w-0 hover:underline">
                      <p className="text-sm font-bold text-[#2C221E] truncate">{entry.display_name}</p>
                      {entry.handle && (
                        <p className="text-xs text-[var(--color-text-muted)] font-mono truncate">
                          @{entry.handle.replace(/^@/, '')}
                        </p>
                      )}
                    </Link>
                  </div>
                  <span className="text-sm font-black font-mono text-[#2D6A4F] shrink-0">
                    {formatScore(entry.score)}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Navigation>
  );
}
