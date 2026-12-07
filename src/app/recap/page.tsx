'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Download, Loader2, Share2, Sparkles } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export interface RecapData {
  period: { id: string; kind: string; label: string };
  quests_completed: number;
  towns: string[];
  towns_total: number;
  spots_posted: number;
  quizzes_passed: number;
  stamps_earned: number;
  best_streak: number;
  top_category: string | null;
  persona: string | null;
  where_next: string | null;
}

interface SlideModel {
  kicker: string;
  headline: string;
  metric: string;
  subtext: string;
  accent: string;
}

export function buildRecapSlides(recap: RecapData): SlideModel[] {
  return [
    {
      kicker: `Juander Recap · ${recap.period.label}`,
      headline: recap.persona || 'Pangasinan Explorer',
      metric: recap.period.label,
      subtext: 'Your verified trail highlights across Pangasinan.',
      accent: '#1B4332',
    },
    {
      kicker: 'Quests & Contributions',
      headline: 'Adventures Completed',
      metric: `${recap.quests_completed} Quests · ${recap.spots_posted} Spots`,
      subtext: 'Every verified checkpoint and destination you shared with fellow travelers.',
      accent: '#2D6A4F',
    },
    {
      kicker: 'Pasaporte Progress',
      headline: 'Towns Explored',
      metric: `${recap.towns.length} / ${recap.towns_total}`,
      subtext: recap.towns.length > 0 ? recap.towns.slice(0, 6).join(' · ') : 'Start your next road trip to stamp your first town.',
      accent: '#582F0E',
    },
    {
      kicker: 'Knowledge & Daily Rhythm',
      headline: 'Quizzes & Stamps',
      metric: `${recap.quizzes_passed} Quizzes · ${recap.stamps_earned} Stamps`,
      subtext: 'Cultural trivia mastered and daily passport stamps collected.',
      accent: '#1E3A5F',
    },
    {
      kicker: 'Momentum',
      headline: 'Best Streak & Signature Trail',
      metric: `${recap.best_streak}-Day Streak`,
      subtext: recap.top_category ? `Top category: ${recap.top_category.replace(/_/g, ' ')}` : 'Keep exploring to unlock your top category.',
      accent: '#7C2D12',
    },
    {
      kicker: 'Next Horizon',
      headline: recap.where_next ? `Head to ${recap.where_next}` : 'Keep Exploring',
      metric: recap.where_next || 'Pangasinan Awaits',
      subtext: 'Share this card with friends or jump straight into your next destination.',
      accent: '#1B4332',
    },
  ];
}

function renderSlideToCanvas(slide: SlideModel, explorerName: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = slide.accent;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(920, 180, 260, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFB703';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(slide.kicker.toUpperCase(), 80, 160);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillText(slide.headline, 80, 320, 920);

  ctx.fillStyle = '#FFE8A3';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText(slide.metric, 80, 620, 920);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '500 38px system-ui, sans-serif';
  ctx.fillText(slide.subtext, 80, 760, 920);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillText(`${explorerName} · juanderquest.app`, 80, 1240);

  return canvas;
}

export default function RecapPage() {
  const { user, isLoading: authLoading } = useAuth();
  const currentYear = new Date().getFullYear();
  const currentQuarter = Math.floor(new Date().getMonth() / 3) + 1;
  const [period, setPeriod] = useState<string>(`season:${currentYear}-S${currentQuarter}`);
  const [recap, setRecap] = useState<RecapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [slideIndex, setSlideIndex] = useState(0);
  const [shareNote, setShareNote] = useState('');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    api
      .get('/me/recap', { params: { period } })
      .then((res) => {
        if (!active) return;
        setRecap((res.data?.data as RecapData) ?? null);
        setSlideIndex(0);
      })
      .catch(() => {
        if (active) setError('Could not load your Juander Recap right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, period]);

  const slides = useMemo(() => (recap ? buildRecapSlides(recap) : []), [recap]);
  const activeSlide = slides[slideIndex] ?? null;

  const handleDownloadPng = () => {
    if (!activeSlide) return;
    const canvas = renderSlideToCanvas(activeSlide, user?.displayName || 'Traveler');
    const url = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `juanderquest-recap-slide-${slideIndex + 1}.png`;
    link.href = url;
    link.click();
    setShareNote('Downloaded PNG story card.');
  };

  const handleShare = async () => {
    if (!activeSlide) return;
    const text = `${activeSlide.kicker} — ${activeSlide.headline}: ${activeSlide.metric}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'My Juander Recap', text, url: window.location.href });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(text);
      setShareNote('Recap highlight copied to clipboard.');
    } catch {
      setShareNote('Use Download PNG to save and share this slide.');
    }
  };

  return (
    <Navigation>
      <div className="mx-auto max-w-2xl space-y-6 pb-12">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-[#2D6A4F] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FFB703]" />
              <span>Juander Recap</span>
            </p>
            <h1 className="text-2xl font-black text-[#2C221E]">Your Explorer Story</h1>
          </div>

          <div className="inline-flex rounded-xl border border-[#E3DFD5] bg-white p-1">
            <button
              type="button"
              onClick={() => setPeriod(`season:${currentYear}-S${currentQuarter}`)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                period.startsWith('season:') ? 'bg-[#2D6A4F] text-white' : 'text-[#582F0E]'
              }`}
            >
              This Season
            </button>
            <button
              type="button"
              onClick={() => setPeriod(`year:${currentYear}`)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                period.startsWith('year:') ? 'bg-[#2D6A4F] text-white' : 'text-[#582F0E]'
              }`}
            >
              {currentYear} Year
            </button>
          </div>
        </header>

        {authLoading || loading ? (
          <div className="rounded-3xl border border-[#E3DFD5] bg-white p-12 text-center text-xs font-bold text-[var(--color-text-muted)] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
            <span>Building your recap…</span>
          </div>
        ) : !user ? (
          <div className="rounded-3xl border border-[#E3DFD5] bg-white p-10 text-center space-y-3">
            <p className="text-sm font-bold text-[#582F0E]">Sign in to view your personalized Juander Recap.</p>
            <Link
              href="/login?redirect=/recap"
              className="inline-flex items-center justify-center rounded-xl bg-[#2D6A4F] px-5 py-2.5 text-xs font-bold text-white"
            >
              Sign In
            </Link>
          </div>
        ) : error || !activeSlide ? (
          <div className="rounded-3xl border border-red-200 bg-white p-8 text-center text-xs font-bold text-red-700">
            {error || 'No recap data available yet.'}
          </div>
        ) : (
          <div className="space-y-4">
            {/* 6-Slide Story Progress Bars */}
            <div className="grid grid-cols-6 gap-1.5" role="tablist" aria-label="Recap slides">
              {slides.map((s, idx) => (
                <button
                  key={s.kicker}
                  type="button"
                  role="tab"
                  aria-selected={idx === slideIndex}
                  aria-label={`Slide ${idx + 1}: ${s.headline}`}
                  onClick={() => setSlideIndex(idx)}
                  className={`h-2 rounded-full transition cursor-pointer ${
                    idx <= slideIndex ? 'bg-[#2D6A4F]' : 'bg-[#E3DFD5]'
                  }`}
                />
              ))}
            </div>

            {/* Active Story Slide */}
            <article
              data-testid="recap-slide-card"
              style={{ backgroundColor: activeSlide.accent }}
              className="rounded-3xl p-8 sm:p-10 text-white shadow-lg min-h-[360px] flex flex-col justify-between gap-6"
            >
              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-widest text-amber-300">
                  {activeSlide.kicker} · {slideIndex + 1}/{slides.length}
                </p>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{activeSlide.headline}</h2>
              </div>

              <p className="text-3xl sm:text-4xl font-black text-amber-200 leading-tight">
                {activeSlide.metric}
              </p>

              <p className="text-sm text-white/90 leading-relaxed">{activeSlide.subtext}</p>
            </article>

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={slideIndex === 0}
                  onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E3DFD5] bg-white px-3.5 py-2 text-xs font-bold text-[#582F0E] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={slideIndex === slides.length - 1}
                  onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#2D6A4F] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DFD5] bg-white hover:bg-[#FAF9F5] px-3.5 py-2 text-xs font-bold text-[#582F0E] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#2D6A4F]" />
                  <span>Download PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#582F0E] hover:bg-[#3F210A] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            {shareNote && (
              <p role="status" className="text-xs font-bold text-[#2D6A4F]">
                {shareNote}
              </p>
            )}
          </div>
        )}
      </div>
    </Navigation>
  );
}
