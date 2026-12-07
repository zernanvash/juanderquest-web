'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Award, Check, ExternalLink, Loader2, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { useAuth } from '@/lib/auth';
import {
  fetchMyAchievements,
  fetchMyChainBadges,
  fetchMyShowcase,
  updateFeaturedBadges,
  type AchievementDefinition,
  type ChainBadgeItem,
} from '@/lib/achievements-api';

export default function ProfileBadgesPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [catalog, setCatalog] = useState<AchievementDefinition[]>([]);
  const [earnedIds, setEarnedIds] = useState<Set<string>>(new Set());
  const [featuredIds, setFeaturedIds] = useState<string[]>([]);
  const [chainByAchievement, setChainByAchievement] = useState<Record<string, ChainBadgeItem>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.allSettled([fetchMyAchievements(), fetchMyShowcase(), fetchMyChainBadges()])
      .then(([achRes, showRes, chainRes]) => {
        if (!active) return;
        if (achRes.status === 'fulfilled') {
          setCatalog(achRes.value.catalog);
          setEarnedIds(new Set(achRes.value.earned.map((e) => e.achievement_id || e.id)));
        }
        if (showRes.status === 'fulfilled' && showRes.value) {
          setFeaturedIds((showRes.value.featured_badges ?? []).map((b) => b.id));
        }
        if (chainRes.status === 'fulfilled' && chainRes.value?.badges) {
          const map: Record<string, ChainBadgeItem> = {};
          for (const cb of chainRes.value.badges) {
            map[cb.achievementId] = cb;
          }
          setChainByAchievement(map);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleToggleFeatured = async (badgeId: string) => {
    if (!earnedIds.has(badgeId) || savingId) return;
    const isEquipped = featuredIds.includes(badgeId);
    if (!isEquipped && featuredIds.length >= 3) {
      setFeedback('You can feature up to 3 earned badges. Unpin one first.');
      return;
    }
    const next = isEquipped ? featuredIds.filter((id) => id !== badgeId) : [...featuredIds, badgeId];
    setSavingId(badgeId);
    setFeedback('');
    try {
      const saved = await updateFeaturedBadges(next);
      setFeaturedIds(saved);
      setFeedback('Featured badges saved to your profile.');
    } catch {
      setFeedback('Could not update featured badges right now.');
    } finally {
      setSavingId(null);
    }
  };

  const profileHref = user?.handle ? `/profile/${encodeURIComponent(user.handle.replace(/^@/, ''))}` : '/profile';

  return (
    <Navigation>
      <div className="mx-auto max-w-5xl space-y-6 pb-12">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={profileHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DFD5] bg-white px-3 py-2 text-xs font-bold text-[#582F0E] hover:bg-[#FAF9F5]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Profile</span>
            </Link>
            <div>
              <h1 className="text-xl font-black text-[#2C221E] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#2D6A4F]" />
                <span>Badge Case</span>
              </h1>
              <p className="text-xs text-[var(--color-text-muted)]">
                Pin up to 3 earned achievements to feature on your Traveler Passport ({featuredIds.length}/3 equipped).
              </p>
            </div>
          </div>
        </header>

        {feedback && (
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#1B4332]">
            {feedback}
          </p>
        )}

        {authLoading || loading ? (
          <div className="rounded-3xl border border-[#E3DFD5] bg-white p-12 text-center text-xs font-bold text-[var(--color-text-muted)] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
            <span>Loading your achievements…</span>
          </div>
        ) : !user ? (
          <div className="rounded-3xl border border-[#E3DFD5] bg-white p-10 text-center space-y-3">
            <p className="text-sm font-bold text-[#582F0E]">Sign in to view and manage your earned badges.</p>
            <Link href="/login?redirect=/profile/badges" className="inline-flex rounded-xl bg-[#2D6A4F] px-5 py-2.5 text-xs font-bold text-white">
              Sign In
            </Link>
          </div>
        ) : catalog.length === 0 ? (
          <div className="rounded-3xl border border-[#E3DFD5] bg-white p-10 text-center space-y-1">
            <Award className="w-8 h-8 mx-auto text-stone-300" />
            <p className="text-sm font-bold text-[#582F0E]">No achievements in catalog yet</p>
            <p className="text-xs text-[var(--color-text-muted)]">Complete quests and explore destinations to earn badges.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="badge-case-grid">
            {catalog.map((badge) => {
              const earned = earnedIds.has(badge.id);
              const featured = featuredIds.includes(badge.id);
              const chain = chainByAchievement[badge.id];
              return (
                <article
                  key={badge.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                    featured
                      ? 'border-amber-300 bg-amber-50/40 ring-1 ring-amber-300/60'
                      : earned
                        ? 'border-[#E3DFD5] bg-white'
                        : 'border-[#E3DFD5] bg-stone-50/75 opacity-80'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl border ${
                          earned ? 'bg-emerald-50 border-emerald-200' : 'bg-stone-100 border-stone-200 grayscale'
                        }`}
                      >
                        {badge.badge_icon || '🏅'}
                      </span>
                      <div className="flex flex-col items-end gap-1">
                        {earned ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-[#1B4332]">
                            <Check className="w-3 h-3" /> Earned
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-500">
                            <Lock className="w-3 h-3" /> Locked
                          </span>
                        )}
                        {chain?.state === 'on_chain' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-black text-amber-900">
                            <ShieldCheck className="w-3 h-3" /> On-Chain
                          </span>
                        )}
                      </div>
                    </div>
                    <h2 className="text-sm font-black text-[#2C221E]">{badge.title}</h2>
                    <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">{badge.description}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFECE6]">
                    {earned ? (
                      <button
                        type="button"
                        disabled={savingId === badge.id}
                        onClick={() => void handleToggleFeatured(badge.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                          featured
                            ? 'bg-amber-100 text-amber-950 border border-amber-300'
                            : 'bg-[#2D6A4F] text-white hover:bg-[#1B4332]'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{featured ? 'Featured (Unpin)' : 'Feature on Profile'}</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-stone-400">Complete requirement to unlock</span>
                    )}

                    {chain?.txUrl && (
                      <a
                        href={chain.txUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#2D6A4F] hover:underline"
                      >
                        <span>Proof</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </Navigation>
  );
}
