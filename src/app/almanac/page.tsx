'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, Sparkles } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { api } from '@/lib/api';
import { manilaDateString, type FestivalApiRow } from '@/components/DashboardCalendar';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function addDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export default function AlmanacPage() {
  const today = manilaDateString();
  const [year, setYear] = useState(() => Number(today.slice(0, 4)));
  const [month, setMonth] = useState(() => Number(today.slice(5, 7)) - 1);
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [weekAnchor, setWeekAnchor] = useState(today);
  const [festivals, setFestivals] = useState<FestivalApiRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [municipality, setMunicipality] = useState('ALL');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get('/calendar/festivals', { params: { year } })
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res.data?.data) ? (res.data.data as FestivalApiRow[]) : [];
        setFestivals(rows);
      })
      .catch(() => {
        if (active) setFestivals([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year]);

  const municipalities = useMemo(
    () => Array.from(new Set(festivals.map((f) => f.municipality).filter(Boolean))).sort(),
    [festivals],
  );

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekAnchor, i)), [weekAnchor]);

  const visibleFestivals = useMemo(() => {
    return festivals.filter((f) => {
      if (municipality !== 'ALL' && f.municipality !== municipality) return false;
      if (viewMode === 'month') {
        const monthStart = `${monthPrefix}-01`;
        const monthEnd = `${monthPrefix}-31`;
        return f.starts_on <= monthEnd && f.ends_on >= monthStart;
      }
      const weekStart = weekDays[0];
      const weekEnd = weekDays[6];
      return f.starts_on <= weekEnd && f.ends_on >= weekStart;
    });
  }, [festivals, municipality, viewMode, monthPrefix, weekDays]);

  const handlePrev = () => {
    if (viewMode === 'week') {
      const next = addDays(weekAnchor, -7);
      setWeekAnchor(next);
      setYear(Number(next.slice(0, 4)));
    } else if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNext = () => {
    if (viewMode === 'week') {
      const next = addDays(weekAnchor, 7);
      setWeekAnchor(next);
      setYear(Number(next.slice(0, 4)));
    } else if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  return (
    <Navigation>
      <div className="mx-auto max-w-5xl space-y-6 pb-12">
        <header className="rounded-3xl border border-[#E3DFD5] bg-gradient-to-r from-[#173F31] via-[#1B4332] to-[#2D6A4F] p-6 text-white shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4" />
                <span>Festival Almanac</span>
              </p>
              <h1 className="text-2xl font-black tracking-tight">Provincial &amp; Town Fiestas</h1>
              <p className="text-xs text-emerald-100/85">
                Live festival schedule with JuanChoice spotlight boost indicators.
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-white/10 p-1 border border-white/15 self-start sm:self-auto">
              {(['month', 'week'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize transition cursor-pointer ${
                    viewMode === mode ? 'bg-amber-400 text-[#1B4332]' : 'text-white hover:bg-white/10'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3DFD5] bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={viewMode === 'month' ? 'Previous month' : 'Previous week'}
              className="p-2 rounded-xl border border-[#E3DFD5] hover:bg-[#FAF9F5] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 text-[#582F0E]" />
            </button>
            <span className="text-sm font-black text-[#2C221E] min-w-[150px] text-center">
              {viewMode === 'month'
                ? `${MONTH_NAMES[month]} ${year}`
                : `${weekDays[0]} – ${weekDays[6]}`}
            </span>
            <button
              type="button"
              onClick={handleNext}
              aria-label={viewMode === 'month' ? 'Next month' : 'Next week'}
              className="p-2 rounded-xl border border-[#E3DFD5] hover:bg-[#FAF9F5] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 text-[#582F0E]" />
            </button>
          </div>

          <select
            aria-label="Filter festivals by municipality"
            value={municipality}
            onChange={(e) => setMunicipality(e.target.value)}
            className="h-9 rounded-xl border border-[#E3DFD5] bg-[#FAF9F5] px-3 text-xs font-bold text-[#2C221E]"
          >
            <option value="ALL">All municipalities</option>
            {municipalities.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E3DFD5] bg-white p-10 text-center text-xs font-bold text-[var(--color-text-muted)]">
            Loading festival calendar…
          </div>
        ) : visibleFestivals.length === 0 ? (
          <div className="rounded-2xl border border-[#E3DFD5] bg-white p-10 text-center space-y-2">
            <CalendarDays className="w-8 h-8 mx-auto text-stone-300" />
            <p className="text-sm font-bold text-[#582F0E]">No festivals scheduled for this {viewMode}</p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Try switching months or clearing the municipality filter.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="Festivals list">
            {visibleFestivals.map((fest) => (
              <li
                key={fest.id}
                className="rounded-2xl border border-[#E3DFD5] bg-white p-5 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-[#582F0E]">
                      <CalendarDays className="w-3 h-3 text-[#D97706]" />
                      {fest.starts_on === fest.ends_on ? fest.starts_on : `${fest.starts_on} – ${fest.ends_on}`}
                    </span>
                    {fest.boosts_voting && (
                      <span
                        data-testid="festival-boost-badge"
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-black text-[#1B4332]"
                      >
                        <Sparkles className="w-3 h-3 text-[#FFB703]" />
                        JuanChoice {fest.boost_multiplier ?? 2}× Boost
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-black text-[#2C221E]">{fest.name}</h2>
                  <p className="text-xs font-semibold text-[var(--color-text-muted)] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#2D6A4F]" />
                    <span>{fest.municipality}</span>
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#EFECE6] text-xs">
                  <Link
                    href={`/map?area=${encodeURIComponent(fest.municipality)}`}
                    className="font-bold text-[#2D6A4F] hover:underline"
                  >
                    Explore {fest.municipality} on Map →
                  </Link>
                  <Link href="/choice" className="font-bold text-[#582F0E] hover:underline">
                    JuanChoice
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Navigation>
  );
}
